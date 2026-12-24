import { useEffect, useRef } from 'react';
import { IconArrow } from './icons';
import { LAYER_NAMES, SCENES, darkAt, drawStory, textAt, type StoryImages } from '../lib/story';

const STEPS: { side: 'left' | 'right'; name?: string; title: string[]; text: string; cta?: boolean }[] = [
  { side: 'left', title: ['Learn', 'your skin,', 'layer by layer'], text: 'Scroll, and look closer.', cta: true },
  {
    side: 'left',
    name: 'Surface',
    title: ['Start at', 'the surface.'],
    text: 'What you call texture is dead cells, pores and fine folds, each catching light differently.',
  },
  {
    side: 'left',
    name: 'Stratum corneum',
    title: ['First,', 'a wall.'],
    text: 'The stratum corneum is fifteen to twenty rows of dead cells. Every cleanser and moisturizer you own works right here.',
  },
  {
    side: 'right',
    name: 'Epidermis',
    title: ['Then,', 'a factory.'],
    text: 'The epidermis grows new cells at its base and pushes them up over about 28 days.',
  },
  {
    side: 'left',
    name: 'Dermis',
    title: ['Below it,', 'the frame.'],
    text: 'The dermis holds the collagen and elastin that keep skin firm. Sun breaks the collagen, and sunscreen protects it.',
  },
  {
    side: 'right',
    name: 'Hypodermis',
    title: ['Last,', 'a cushion.'],
    text: 'The hypodermis is fat and blood vessels. No skincare ingredient reaches it.',
  },
  {
    side: 'left',
    title: ['Now scan', 'your own.'],
    text: 'One photo gives you a skin type, five scores, and a guide to each zone of your face.',
    cta: true,
  },
];

/** Scroll position drives one canvas and the text over it. State lives in refs
 * so a scroll frame never re-renders React. */
export default function ScrollStory({ onGoScan }: { onGoScan(): void }) {
  const story = useRef<HTMLElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const texts = useRef<(HTMLDivElement | null)[]>([]);
  const marks = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const el = story.current;
    const cv = canvas.current;
    const g = cv?.getContext('2d');
    if (!el || !cv || !g) return;

    const images: StoryImages = {};
    let dirty = true;
    let alive = true;
    for (const name of LAYER_NAMES) {
      const im = new Image();
      im.src = `/story/${name}.webp`;
      im.decode().then(
        () => {
          images[name] = im;
          dirty = true;
        },
        () => undefined, // a missing layer is simply not drawn
      );
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = -1;
    let before = 0;
    let raf = 0;

    const size = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(cv.clientWidth * d);
      const h = Math.round(cv.clientHeight * d);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      dirty = true;
    };

    const tick = (now: number) => {
      if (!alive) return;
      const range = el.offsetHeight - cv.clientHeight;
      const target = (Math.min(1, Math.max(0, -el.getBoundingClientRect().top / range)) || 0) * (SCENES - 1);
      const dt = Math.min(100, now - before);
      before = now;
      const next =
        current < 0 || still.matches || Math.abs(target - current) < 0.0008
          ? target
          : current + (target - current) * (1 - Math.exp(-dt / 110));
      if (dirty || next !== current) {
        dirty = false;
        current = next;
        drawStory(g, cv.width, cv.height, current, images);
        const dark = darkAt(current, cv.height > cv.width) > 0.5;
        el.classList.toggle('dark', dark);
        document.body.classList.toggle('story-dark', dark);
        texts.current.forEach((t, i) => {
          if (!t) return;
          const { opacity, y } = textAt(current, i);
          t.style.opacity = String(opacity);
          t.style.visibility = opacity > 0.02 ? 'visible' : 'hidden';
          t.style.transform = still.matches ? '' : `translateY(${y}px)`;
        });
        marks.current.forEach((m, i) => {
          if (!m) return;
          const here = Math.round(current) === i;
          m.style.setProperty('--fill', String(Math.min(1, Math.max(0, current - i + 0.5))));
          if (here) m.setAttribute('aria-current', 'step');
          else m.removeAttribute('aria-current');
        });
      }
      raf = requestAnimationFrame(tick);
    };

    size();
    window.addEventListener('resize', size);
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      document.body.classList.remove('story-dark');
    };
  }, []);

  const goTo = (i: number) => {
    const el = story.current;
    if (!el) return;
    const range = el.offsetHeight - window.innerHeight;
    const top = el.getBoundingClientRect().top + window.scrollY + (range * i) / (SCENES - 1);
    window.scrollTo({ top, behavior: 'smooth' });
  };

  return (
    <section className="story" ref={story} aria-label="The layers of your skin">
      <div className="story-stage">
        <canvas ref={canvas} role="img" aria-label="A magnifying glass moves over a face and down through the layers of the skin" />
        {STEPS.map((s, i) => {
          const Title = i === 0 ? 'h1' : 'h2';
          return (
            <div
              key={s.title.join()}
              className={`story-text ${s.side}`}
              ref={(n) => {
                texts.current[i] = n;
              }}
            >
              <Title>
                {s.title.map((line) => (
                  <span key={line}>{line} </span>
                ))}
              </Title>
              <p>{s.text}</p>
              {s.cta && (
                <button className="primary-btn" onClick={onGoScan}>
                  Start a scan <IconArrow size={16} />
                </button>
              )}
            </div>
          );
        })}
        <nav className="story-rail" aria-label="Skin layers">
          {STEPS.map(
            (s, i) =>
              s.name && (
                <button
                  key={s.name}
                  onClick={() => goTo(i)}
                  ref={(n) => {
                    marks.current[i] = n;
                  }}
                >
                  <i />
                  <span>{s.name}</span>
                </button>
              ),
          )}
        </nav>
      </div>
    </section>
  );
}
