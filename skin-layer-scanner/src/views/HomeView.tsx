import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import { IconArrow } from '../components/icons';

/** Frames 3 to 10 of the scan sequence. Each caption: layer title plus two
 * plain paragraphs, key words marked with ** for bold. */
const FRAMES = [
  {
    src: '/hero/frame-3.jpg',
    title: 'Your skin',
    paras: [
      'Skin is your **largest organ**, about **two square meters** of it, and it renews itself from the inside out.',
      'Every facial zone has its own thickness and oil supply: the **forehead and nose run oily** while the **cheeks run dry**, which is why one product rarely fits the whole face.',
    ],
  },
  {
    src: '/hero/frame-4.jpg',
    title: 'The surface',
    paras: [
      'What you call texture is the topography of dead cells, pores, and fine folds, each catching light differently.',
      'Roughness usually means cells are **not shedding evenly**, which a **gentle leave-on exfoliant** corrects over weeks. Your skin sheds about **500 million cells a day**.',
    ],
  },
  {
    src: '/hero/frame-5.jpg',
    title: 'Stratum corneum',
    paras: [
      '**Fifteen to twenty rows** of dead cells lie stacked like roof tiles, glued together by **cholesterol, fatty acids, and ceramides**.',
      'That seal keeps your body\'s water from evaporating out. **Tight skin after washing** means the glue has been stripped, not that you are clean.',
    ],
  },
  {
    src: '/hero/frame-6.jpg',
    title: 'Stratum corneum',
    paras: [
      'Pores are simply **openings of oil ducts**; they do not open and close, and they look bigger when oil collects at the rim.',
      '**Ceramide and glycerin** creams work in this layer and nowhere deeper. Every cleanser, toner, and moisturizer you own **stops here**.',
    ],
  },
  {
    src: '/hero/frame-7.jpg',
    title: 'Epidermis',
    paras: [
      'A factory floor: **basal cells divide** at the bottom, then migrate upward and flatten as they die.',
      '**Melanocytes** live here too, making the pigment that **sunscreen** exists to protect.',
    ],
  },
  {
    src: '/hero/frame-8.jpg',
    title: 'Epidermis',
    paras: [
      'The climb from base to surface takes about **28 days**, and it **slows with age**, which is why dullness builds.',
      '**Retinoids** speed the conveyor by telling basal cells to divide faster, so give them **six to twelve weeks** before judging results.',
    ],
  },
  {
    src: '/hero/frame-9.jpg',
    title: 'Dermis',
    paras: [
      'The dermis is about **twenty times thicker** than the epidermis and holds the **collagen and elastin** that keep skin firm.',
      '**UV breaks collagen** faster than the body rebuilds it, so sunscreen protects structure in a way no cream restores. Oil glands root here, which is why **acne forms this deep**.',
    ],
  },
  {
    src: '/hero/frame-10.jpg',
    title: 'Hypodermis',
    paras: [
      'The deepest layer is **fat and blood vessels**, cushioning the face and feeding everything above.',
      '**No skincare ingredient reaches it.** The layers you can treat depend on it, and **sleep, food, and circulation** feed it better than any bottle.',
    ],
  },
];

const N = FRAMES.length;

const CARDS = [
  {
    name: 'Stratum corneum',
    sub: 'the surface shield',
    line: 'Fifteen to twenty rows of dead cells glued together by lipids, thinner than a sheet of paper. Every cleanser and moisturizer you own works right here.',
    src: '/hero/frame-7.jpg',
  },
  {
    name: 'Epidermis',
    sub: 'the living factory',
    line: 'Grows new cells at its base and pushes them up over about 28 days. Melanocytes here set your pigment, and retinoids speed the conveyor.',
    src: '/hero/frame-8.jpg',
  },
  {
    name: 'Dermis',
    sub: 'the structural floor',
    line: 'Collagen, elastin, oil glands, and follicles, about twenty times thicker than the epidermis. Sun breaks the collagen here, which sunscreen prevents and no cream repairs.',
    src: '/hero/frame-9.jpg',
  },
  {
    name: 'Hypodermis',
    sub: 'the cushion',
    line: 'Fat and vessels that cushion the face and feed every layer above. No bottle reaches it; sleep, food, and circulation do.',
    src: '/hero/frame-10.jpg',
  },
];

const smoothstep = (x: number) => x * x * (3 - 2 * x);

/** One frame of the scrubbed sequence: soft crossfade against neighbours plus
 * a continuous zoom and upward drift, so scrolling reads as one camera move. */
function SeqFrame({
  t,
  i,
  src,
  alt,
  onRef,
  onLoad,
}: {
  t: MotionValue<number>;
  i: number;
  src: string;
  alt: string;
  onRef(el: HTMLImageElement | null): void;
  onLoad(): void;
}) {
  const opacity = useTransform(t, (v) => {
    // reaches zero exactly at the neighbour's anchor (no ghost at rest), but
    // the ramp rises early so each blend is long and gentle, never a snap
    const x = Math.min(1, Math.max(0, (1 - Math.abs(v * (N - 1) - i)) * 1.6));
    return smoothstep(x);
  });
  const zoom = useTransform(t, (v) => {
    // identity at the frame's own anchor, so a standing frame renders
    // pixel-sharp; the zoom only breathes while transitions are blending
    const d = Math.abs(v * (N - 1) - i);
    return 1 + 0.09 * Math.min(1, d / 1.4);
  });
  const drift = useTransform(t, (v) => {
    // zero offset at the anchor; rises through the transition for flow
    const d = Math.max(-1, Math.min(1, v * (N - 1) - i));
    return `${-d * 2.5}%`;
  });
  return (
    <motion.img src={src} alt={alt} draggable={false} ref={onRef} onLoad={onLoad} style={{ opacity, scale: zoom, y: drift }} />
  );
}

/** Intro shares the captions' slot on the first screen and hands over to
 * them: it is gone before the first caption reaches full strength. */
function SeqIntro({ t, onGoScan }: { t: MotionValue<number>; onGoScan(): void }) {
  const opacity = useTransform(t, (v) => 1 - Math.min(1, (v * (N - 1)) / 0.25));
  const y = useTransform(t, (v) => -Math.min(1, (v * (N - 1)) / 0.25) * 24);
  // once faded, the button must not stay clickable or focusable
  const visibility = useTransform(opacity, (o) => (o < 0.05 ? 'hidden' : 'visible'));
  return (
    <div className="seq-slot">
      <motion.div className="seq-intro" style={{ opacity, y, visibility }}>
        <h1>
          Learn your skin,
          <br />
          layer by layer
        </h1>
        <button className="primary-btn light" onClick={onGoScan}>
          Start a scan <IconArrow size={15} />
        </button>
      </motion.div>
    </div>
  );
}

/** First-screen scroll cue: fades away as soon as scrolling begins. */
function SeqCue({ t }: { t: MotionValue<number> }) {
  const opacity = useTransform(t, (v) => Math.max(0, 1 - (v * (N - 1)) / 0.35));
  return (
    <motion.div className="seq-cue" style={{ opacity }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M12 4v14m0 0l-6-6m6 6l6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>Scroll to go deeper</span>
    </motion.div>
  );
}

/** Renders "text with **bold** spans" into React nodes. */
function rich(text: string) {
  return text.split('**').map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));
}

/** Caption is plain educational text on the left: layer title plus two
 * paragraphs with key words bolded. Opacity and slide are scrubbed by the
 * same scroll value as the imagery. */
function SeqCaption({
  t,
  i,
  frame,
  active,
}: {
  t: MotionValue<number>;
  i: number;
  frame: (typeof FRAMES)[number];
  active: boolean;
}) {
  const opacity = useTransform(t, (v) => {
    // the first caption waits for the intro headline to clear the same slot
    const pos = v * (N - 1);
    const d = i === 0 ? Math.abs(pos - 0.42) * 3 : Math.abs(pos - i) * 1.5;
    return smoothstep(Math.max(0, 1 - Math.min(1, d)));
  });
  const y = useTransform(t, (v) => Math.min(1, Math.abs(v * (N - 1) - i) * 1.2) * 18);
  return (
    <div className="seq-slot">
      <motion.div className="seq-caption" style={{ opacity, y }} aria-hidden={!active}>
        <h2 className="seq-title">{frame.title}</h2>
        {frame.paras.map((p, idx) => (
          <p key={idx} className="seq-para">
            {rich(p)}
          </p>
        ))}
      </motion.div>
    </div>
  );
}

export default function HomeView({ onGoScan }: { onGoScan(): void }) {
  const heroRef = useRef<HTMLElement | null>(null);
  const imgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const [loaded, setLoaded] = useState<boolean[]>(() => FRAMES.map(() => false));
  const [stage, setStage] = useState(0);
  const [open, setOpen] = useState(0);

  const { scrollYProgress: raw } = useScroll({ target: heroRef, offset: ['start start', 'end end'] });

  // Soft, slow spring: scrolling glides the sequence instead of snapping it
  const smooth = useSpring(raw, { stiffness: 48, damping: 19, mass: 1.15, restDelta: 0.0005 });

  // Effective progress, clamped so an unloaded frame never flashes: freeze at the last contiguous loaded frame.
  const pe = useMotionValue(0);
  const applyClamp = useCallback(
    (v: number) => {
      let contig = 0;
      while (contig < N && loaded[contig]) contig++;
      pe.set(Math.min(v, contig === 0 ? 0 : (contig - 1) / (N - 1)));
    },
    [loaded, pe],
  );
  useMotionValueEvent(smooth, 'change', applyClamp);
  useEffect(() => {
    applyClamp(raw.get());
  }, [applyClamp]);

  // Caption follows the nearest frame
  useMotionValueEvent(pe, 'change', (v) => {
    const s = Math.min(N - 1, Math.max(0, Math.round(v * (N - 1))));
    setStage((prev) => (prev === s ? prev : s));
  });

  // Images restored from cache can be complete before onLoad attaches
  useEffect(() => {
    imgRefs.current.forEach((img, i) => {
      if (img?.complete) setLoaded((l) => (l[i] ? l : l.map((v, j) => (j === i ? true : v))));
    });
  }, []);

  // Scroll restoration and cached images can settle after mount without firing
  // the events useScroll listens to. Recompute from window.scrollY directly for
  // the first few seconds and whenever the page is restored from history.
  useEffect(() => {
    const measure = () => {
      const el = heroRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const range = el.offsetHeight - window.innerHeight;
      const v = range > 0 ? Math.min(1, Math.max(0, (window.scrollY - top) / range)) : 0;
      applyClamp(v);
    };
    const id = window.setInterval(measure, 250);
    const stop = window.setTimeout(() => window.clearInterval(id), 4000);
    window.addEventListener('pageshow', measure);
    window.addEventListener('load', measure);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(stop);
      window.removeEventListener('pageshow', measure);
      window.removeEventListener('load', measure);
    };
  }, [applyClamp]);

  const mark = (i: number) => setLoaded((l) => (l[i] ? l : l.map((v, j) => (j === i ? true : v))));

  return (
    <>
      <section className="seq-hero" ref={heroRef}>
        <div className="seq-stage">
          <div className="seq-frame">
            {FRAMES.map((f, i) => (
              <SeqFrame
                key={f.src}
                t={pe}
                i={i}
                src={f.src}
                alt={f.title}
                onRef={(el) => {
                  imgRefs.current[i] = el;
                }}
                onLoad={() => mark(i)}
              />
            ))}
          </div>

          <div className="seq-scrim" />

          <SeqIntro t={pe} onGoScan={onGoScan} />

          <SeqCue t={pe} />

          <div className="seq-caption-wrap">
            {FRAMES.map((f, i) => (
              <SeqCaption key={f.src} t={pe} i={i} frame={f} active={i === stage} />
            ))}
          </div>
        </div>
      </section>

      <div className="view home-rest">
        <section className="layers">
          <h2>Four layers, four very different jobs</h2>
          <div className="layers-body">
            <div className="layer-list">
              {CARDS.map((l, i) => (
                <div key={l.name} className={`layer-row ${open === i ? 'open' : ''}`}>
                  <button className="layer-row-head" aria-expanded={open === i} onClick={() => setOpen(i)}>
                    <b>{l.name}</b>
                    <span>{l.sub}</span>
                  </button>
                  {open === i && <p>{l.line}</p>}
                </div>
              ))}
            </div>
            <div className="layer-photo">
              {CARDS.map((l, i) => (
                <img key={l.name} src={l.src} alt={open === i ? `${l.name} under a magnifying glass` : ''} className={open === i ? 'on' : ''} />
              ))}
            </div>
          </div>
        </section>

        <section className="scan-band">
          <div>
            <h2>Now see your own</h2>
            <p>One photo gives you a skin type, five scores, and a guide to each zone of your face.</p>
          </div>
          <button className="primary-btn" onClick={onGoScan}>
            Start a scan <IconArrow size={15} />
          </button>
        </section>
      </div>
    </>
  );
}
