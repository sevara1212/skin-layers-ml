import { useState } from 'react';
import { ATTRIBUTES, tierFor, type AttributeKey, type Tier } from '../lib/fullFace';
import { REGIONS, type RegionId } from '../lib/regions';
import type { ScanRecord } from '../lib/personalization';

/** One hue, light to dark: a deeper red always means more. */
const STEPS = ['var(--red-1)', 'var(--red-2)', 'var(--red-3)', 'var(--red-4)'];
const TIERS: { id: Tier; from: number; to: number }[] = [
  { id: 'low', from: 0, to: 1.5 },
  { id: 'mild', from: 1.5, to: 2.5 },
  { id: 'elevated', from: 2.5, to: 3.5 },
  { id: 'high', from: 3.5, to: 5 },
];
const MAX = 5;

/* ---------- dial: one score against the four tiers ---------- */

const START = -120;
const SWEEP = 240;
const point = (v: number, r: number): [number, number] => {
  const a = ((START + (v / MAX) * SWEEP - 90) * Math.PI) / 180;
  return [130 + r * Math.cos(a), 130 + r * Math.sin(a)];
};
const arc = (from: number, to: number, r: number) => {
  const [x0, y0] = point(from, r);
  const [x1, y1] = point(to, r);
  return `M${x0} ${y0}A${r} ${r} 0 ${((to - from) / MAX) * SWEEP > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

export function ScoreDial({ label, score }: { label: string; score: number }) {
  const tier = tierFor(score);
  const [x, y] = point(Math.min(MAX, score), 108);
  const gap = 0.03; // the surface showing between tiers
  return (
    <figure className="dial">
      <svg viewBox="0 0 260 206" role="img" aria-label={`${label}: ${score.toFixed(2)} out of 5, ${tier}`}>
        {TIERS.map((t, i) => (
          <path
            key={t.id}
            d={arc(t.from + (i ? gap : 0), t.to - (i < 3 ? gap : 0), 108)}
            fill="none"
            stroke={STEPS[i]}
            strokeWidth="16"
            opacity={t.id === tier ? 1 : 0.32}
          />
        ))}
        <circle cx={x} cy={y} r="13" fill="var(--ink)" stroke="var(--surface)" strokeWidth="4" />
        <text x="130" y="138" textAnchor="middle" className="dial-value">
          {score.toFixed(2)}
        </text>
        <text x="130" y="164" textAnchor="middle" className="dial-note">
          out of 5
        </text>
        {/* scale ends */}
        <text x={point(0, 108)[0]} y={204} textAnchor="middle" className="dial-note">
          0
        </text>
        <text x={point(MAX, 108)[0]} y={204} textAnchor="middle" className="dial-note">
          5
        </text>
      </svg>
      <figcaption>
        {label} <span>{tier}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- score rows: every attribute on one shared, tiered scale ---------- */

export function ScoreRows({
  scores,
  selected,
  onSelect,
}: {
  scores: { key: AttributeKey; label: string; score: number }[];
  selected: AttributeKey;
  onSelect(k: AttributeKey): void;
}) {
  return (
    <div className="score-rows">
      <div className="score-scale" aria-hidden>
        {TIERS.map((t) => (
          <span key={t.id} style={{ width: `${((t.to - t.from) / MAX) * 100}%` }}>
            {t.id}
          </span>
        ))}
      </div>
      {scores.map((s) => (
        <button key={s.key} className="score-row" aria-pressed={selected === s.key} onClick={() => onSelect(s.key)}>
          <span className="score-name">{s.label}</span>
          <span className="score-track">
            {TIERS.slice(1).map((t) => (
              <i key={t.id} className="score-line" style={{ left: `${(t.from / MAX) * 100}%` }} />
            ))}
            <i className="score-bar" style={{ width: `${(s.score / MAX) * 100}%` }} />
          </span>
          <b>{s.score.toFixed(2)}</b>
        </button>
      ))}
    </div>
  );
}

/* ---------- paper scores: the report's five bars, cut from paper ---------- */

const PAPER: Record<AttributeKey, string> = {
  acne_severity: '#f4a48f',
  excessive_oil: '#f3c94b',
  redness: '#e8793a',
  dark_circles: '#c9bcec',
  dehydration: '#fff8ec',
};

/** The pale column behind each bar is the full 5 points. */
export function PaperScores({ attributes }: { attributes: Partial<Record<AttributeKey, number>> }) {
  const rows = ATTRIBUTES.map((a) => ({ ...a, score: attributes[a.key] ?? 0 })).sort((a, b) => b.score - a.score);
  return (
    <ul className="paper-scores">
      {rows.map((a) => (
        <li key={a.key}>
          <div className="paper-col">
            <i style={{ height: `${(a.score / MAX) * 100}%`, background: PAPER[a.key] }} />
          </div>
          <div>
            <b>{a.score.toFixed(2)}</b>
            <h3>
              {a.label} <span>{tierFor(a.score)}</span>
            </h3>
            <p>{a.narratives[tierFor(a.score)]}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---------- skin type: how the model split its vote ---------- */

export function TypeBars({ probabilities, picked }: { probabilities: Record<string, number>; picked: string }) {
  const rows = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
  return (
    <ul className="type-bars">
      {rows.map(([name, p]) => (
        <li key={name} className={name === picked ? 'on' : ''}>
          <span>{name}</span>
          <span className="type-track">
            <i style={{ width: `${p * 100}%` }} />
          </span>
          <b>{Math.round(p * 100)}%</b>
        </li>
      ))}
    </ul>
  );
}

/* ---------- face map: zone sizes drawn where they are ---------- */

/** Drawn over the hero portrait, in that photo's own pixels. */
const ZONE_PATHS: Record<RegionId, string> = {
  forehead: 'M742 292C748 190 800 118 880 104c70-12 160-12 226 2 80 18 128 92 134 180-46-18-116-14-190 18-30 10-68 10-96 0-76-28-152-34-212-12Z',
  underEyes:
    'M768 446c40 26 104 30 152 8 6 22-20 52-70 54-48 2-80-28-82-62ZM1226 446c-40 26-104 30-152 8-6 22 20 52 70 54 48 2 80-28 82-62Z',
  nose: 'M962 380c20-8 54-8 74 0l10 140c22 22 30 62 14 88-16 22-42 28-62 28s-46-6-62-28c-16-26-8-66 14-88Z',
  leftCheek: 'M712 500c30 22 110 34 190 24-10 40-14 80 2 116-20 34-30 50-32 78-10 24-24 46-44 56-70-68-108-160-116-274Z',
  rightCheek: 'M1284 500c-30 22-110 34-190 24 10 40 14 80-2 116 20 34 30 50 32 78 10 24 24 46 44 56 70-68 108-160 116-274Z',
  chin: 'M890 792c60 22 154 22 214 0 6 22 0 44-20 58-52 36-122 36-174 0-20-14-26-36-20-58Z',
};

export function FaceMap({ share }: { share: Record<RegionId, number> }) {
  const [hot, setHot] = useState<RegionId | null>(null);
  const max = Math.max(...Object.values(share));
  const step = (v: number) => STEPS[Math.min(3, Math.floor((v / max) * 3.999))];
  const rows = [...REGIONS].sort((a, b) => share[b.id] - share[a.id]);
  const on = (id: RegionId) => ({ onPointerEnter: () => setHot(id), onPointerLeave: () => setHot(null) });
  return (
    <div className={`face-map ${hot ? 'has-hot' : ''}`}>
      <figure>
        <svg viewBox="560 0 870 960" aria-hidden>
          <image href="/story/face.webp" width="1920" height="1080" />
          <g transform="translate(26.6 0) scale(.986)">
            {REGIONS.map((r) => (
              <path key={r.id} d={ZONE_PATHS[r.id]} fill={step(share[r.id])} className="face-zone" data-hot={hot === r.id} {...on(r.id)} />
            ))}
          </g>
        </svg>
        <figcaption>That’s not you, but the numbers are yours.</figcaption>
      </figure>
      <ul>
        {rows.map((r) => (
          <li key={r.id} className={hot === r.id ? 'hot' : ''} {...on(r.id)}>
            <span>{r.name}</span>
            <span className="type-track">
              <i style={{ width: `${(share[r.id] / max) * 100}%`, background: step(share[r.id]) }} />
            </span>
            <b>{share[r.id]}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- trends: one small chart per score, all on the same 0 to 5 scale ---------- */

const TW = 220;
const TH = 140;

export function ScoreTrends({ scans }: { scans: ScanRecord[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = scans.filter((s) => s.attributes);
  if (!rows.length) return null;
  const x = (i: number) => (rows.length === 1 ? TW / 2 : 10 + (i / (rows.length - 1)) * (TW - 20));
  const y = (v: number) => 8 + (1 - v / MAX) * (TH - 16);
  const at = hover ?? rows.length - 1;
  const when = new Date(rows[at].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <>
      <p className="trend-when">
        {hover === null ? 'Latest scan' : `Scan ${at + 1} of ${rows.length}`}, {when}
        . Each chart runs from 0 to 5.
        {rows.length === 1 && ' Scan again another day to see if anything changes.'}
      </p>
      <div className="trends">
        {ATTRIBUTES.map((a) => {
          const values = rows.map((s) => s.attributes![a.key]);
          return (
            <div key={a.key} className="trend">
              <span>{a.label}</span>
              <b>{values[at].toFixed(2)}</b>
              <svg
                viewBox={`0 0 ${TW} ${TH}`}
                role="img"
                tabIndex={0}
                aria-label={`${a.label} by scan: ${values.map((v) => v.toFixed(2)).join(', ')}`}
                onPointerMove={(e) => {
                  const b = e.currentTarget.getBoundingClientRect();
                  const f = ((e.clientX - b.left) / b.width) * TW;
                  setHover(Math.min(rows.length - 1, Math.max(0, Math.round(((f - 10) / (TW - 20)) * (rows.length - 1)))));
                }}
                onPointerLeave={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                  e.preventDefault();
                  setHover(Math.min(rows.length - 1, Math.max(0, at + (e.key === 'ArrowLeft' ? -1 : 1))));
                }}
                onBlur={() => setHover(null)}
              >
                {[0, 2.5, 5].map((v) => (
                  <line key={v} x1="0" x2={TW} y1={y(v)} y2={y(v)} className="trend-grid" />
                ))}
                {hover !== null && <line x1={x(at)} x2={x(at)} y1="4" y2={TH - 4} className="trend-cross" />}
                {rows.length > 1 && (
                  <polygon
                    points={`${x(0)},${y(0)} ${values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} ${x(rows.length - 1)},${y(0)}`}
                    className="trend-area"
                  />
                )}
                <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} className="trend-line" />
                <circle cx={x(at)} cy={y(values[at])} r="6" className="trend-dot" />
              </svg>
            </div>
          );
        })}
      </div>
    </>
  );
}
