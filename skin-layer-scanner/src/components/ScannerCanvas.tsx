import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  REGIONS,
  REGION_MAP,
  expandPoints,
  hitTest,
  regionCenter,
  rgba,
  traceSmoothPath,
  type Pt,
  type RegionId,
  type ShapeMap,
} from '../lib/regions';

const DEBUG =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).has('debug');

interface Props {
  image: HTMLImageElement;
  shapes: ShapeMap;
  landmarks: Pt[];
  selected: RegionId | null;
  onSelect(id: RegionId | null): void;
  revealAt: number;
}

interface LoopState {
  image: HTMLImageElement;
  shapes: ShapeMap;
  landmarks: Pt[];
  selected: RegionId | null;
  hover: RegionId | null;
  revealAt: number;
  alphas: Record<string, number>;
  selectAt: number;
  prevSel: RegionId | null;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export default function ScannerCanvas({ image, shapes, landmarks, selected, onSelect, revealAt }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hover, setHover] = useState<RegionId | null>(null);
  const stateRef = useRef<LoopState>({
    image,
    shapes,
    landmarks,
    selected,
    hover,
    revealAt,
    alphas: {},
    selectAt: performance.now(),
    prevSel: selected,
  });

  Object.assign(stateRef.current, { image, shapes, landmarks, selected, hover, revealAt });
  if (stateRef.current.prevSel !== selected) {
    stateRef.current.prevSel = selected;
    stateRef.current.selectAt = performance.now();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;

    const drawRegion = (id: RegionId, now: number) => {
      const st = stateRef.current;
      const def = REGION_MAP[id];
      const isSelected = st.selected === id;
      const isHover = st.hover === id;
      const anySelected = st.selected !== null;

      const revealIndex = REGIONS.findIndex((r) => r.id === id);
      const revealT = Math.min(1, Math.max(0, (now - st.revealAt - revealIndex * 130) / 460));
      if (revealT <= 0) return;

      const base = isSelected ? 1 : isHover ? 0.92 : anySelected ? 0.34 : 0.72;
      const target = base * easeOutCubic(revealT);
      const a = (st.alphas[id] ?? 0) + (target - (st.alphas[id] ?? 0)) * 0.14;
      st.alphas[id] = a;
      if (a < 0.01) return;

      // "Layer lift": the selected polygon pops out from its centroid, then breathes.
      let k = isHover ? 1.015 : 1;
      if (isSelected) {
        const t = Math.min(1, (now - st.selectAt) / 480);
        k = 0.94 + 0.1 * easeOutCubic(t) + 0.012 * Math.sin(now / 430);
      }

      const pulse = 0.5 + 0.5 * Math.sin(now / 300);
      const fillA = (isSelected ? 0.3 + 0.07 * pulse : isHover ? 0.3 : anySelected ? 0.09 : 0.18) * revealT;
      const strokeA = (isSelected ? 0.95 : isHover ? 0.85 : anySelected ? 0.3 : 0.6) * revealT;

      ctx.save();
      for (const shape of st.shapes[id]) {
        const pts = expandPoints(shape.pts, shape.centroid, k);
        ctx.beginPath();
        traceSmoothPath(ctx, pts);
        if (isSelected) {
          ctx.shadowColor = rgba(def.rgb, 0.55);
          ctx.shadowBlur = 22 + 16 * pulse;
        }
        ctx.fillStyle = rgba(def.rgb, fillA);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.lineWidth = isSelected ? 2 : isHover ? 2 : 1.5;
        if (isSelected) {
          ctx.setLineDash([7, 8]);
          ctx.lineDashOffset = -(now / 28) % 15;
        }
        ctx.strokeStyle = rgba(def.rgb, strokeA);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    };

    const draw = (now: number) => {
      const st = stateRef.current;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(st.image, 0, 0, canvas.width, canvas.height);

      if (DEBUG && st.landmarks.length) {
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        for (const p of st.landmarks) ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
        ctx.font = 'bold 16px monospace';
        for (let i = 0; i < st.landmarks.length; i += 10) {
          const p = st.landmarks[i];
          ctx.fillStyle = 'rgba(0,0,0,.75)';
          ctx.fillText(String(i), p.x + 3, p.y - 3);
          ctx.fillStyle = '#ffe066';
          ctx.fillText(String(i), p.x + 2, p.y - 4);
        }
      }

      for (const region of REGIONS) {
        if (region.id !== st.selected) drawRegion(region.id, now);
      }
      if (st.selected) drawRegion(st.selected, now);

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toImagePoint = (e: React.MouseEvent<HTMLCanvasElement>): Pt => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  return (
    <div className="stage">
      <canvas
        ref={canvasRef}
        width={image.width}
        height={image.height}
        style={{ cursor: hover ? 'pointer' : 'default' }}
        onMouseMove={(e) => setHover(hitTest(shapes, toImagePoint(e)))}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const hit = hitTest(shapes, toImagePoint(e));
          onSelect(hit === selected ? null : hit);
        }}
      />
      <div className="chips">
        {REGIONS.map((def, i) => {
          const c = regionCenter(shapes[def.id]);
          const top = c.y + def.chipOffsetY * image.height;
          const left = c.x + def.chipOffsetX * image.width;
          const active = selected === def.id || hover === def.id;
          return (
            <button
              key={def.id}
              className={`chip ${active ? 'active' : ''} ${selected && selected !== def.id ? 'dimmed' : ''}`}
              style={
                {
                  left: `${(left / image.width) * 100}%`,
                  top: `${(top / image.height) * 100}%`,
                  '--c': def.color,
                  animationDelay: `${0.3 + i * 0.13}s`,
                } as CSSProperties
              }
              onMouseEnter={() => setHover(def.id)}
              onMouseLeave={() => setHover(null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(selected === def.id ? null : def.id);
              }}
              aria-label={def.name}
            >
              <span className="chip-num">{i + 1}</span>
              <span className="chip-name">{def.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
