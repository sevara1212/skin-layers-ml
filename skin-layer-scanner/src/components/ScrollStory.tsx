import { useEffect, useRef } from 'react';
import { LAYER_NAMES, SCENES, drawStory, roomAt, textAt, type Headline, type StoryImages } from '../lib/story';

const STEPS: { side: 'left' | 'right'; name?: string; title: string[]; text: string; cta?: boolean }[] = [
  { side: 'left', title: ['Learn', 'your skin,', 'layer by layer'], text: 'Keep scrolling. We go all the way down.', cta: true },
  {
    side: 'left',
    name: 'Surface',
    title: ['This is the', 'bit you touch'],
    text: 'Pores, tiny hairs, fine folds. When people talk about skin texture, they mean light landing on all of that.',
  },
  {
    side: 'left',
    name: 'Stratum corneum',
    title: ['The top is', 'already dead'],
    text: 'It’s called the stratum corneum: fifteen to twenty rows of dead cells, and the place your cleanser and moisturizer do their work.',
  },
  {
    side: 'right',
    name: 'Epidermis',
    title: ['New skin', 'grows here'],
    text: 'Fresh cells form at the bottom of the epidermis and take about 28 days to reach the top.',
  },
  {
    side: 'left',
    name: 'Dermis',
    title: ['This keeps', 'you firm'],
    text: 'The dermis is full of collagen. Sun breaks it down, which is why everyone nags you about sunscreen.',
  },
  {
    side: 'right',
    name: 'Hypodermis',
    title: ['Then there’s', 'the fat'],
    text: 'The hypodermis cushions your face and feeds everything above it. No cream gets this far.',
  },
  {
    side: 'left',
    title: ['Want to', 'see yours?'],
    text: 'Add one photo and you’ll get your skin type, five scores and a guide to each part of your face.',
    cta: true,
  },
];

/** Scenes whose headline is painted on the wall, behind the head. */
const BEHIND = [0, SCENES - 1];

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
      // a bitmap is ready to paint, so its first frame does not stutter
      im.decode().then(
        async () => {
          images[name] = await createImageBitmap(im).catch(() => im);
          dirty = true;
        },
        () => undefined, // a missing layer is simply not drawn
      );
    }

    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = -1;
    let speed = 0;
    let painted: { i: number; lines: Headline[] }[] = [];
    let before = 0;
    let raf = 0;

    const size = () => {
      // sharp, but never more pixels than a laptop can repaint every frame
      const area = cv.clientWidth * cv.clientHeight;
      const d = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(3.6e6 / area)));
      const w = Math.round(cv.clientWidth * d);
      const h = Math.round(cv.clientHeight * d);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      // Wide screens: the canvas paints these headlines so the face can stand in
      // front of them. The real text keeps its place, unseen, for everyone else.
      painted = [];
      const wide = cv.clientWidth >= cv.clientHeight;
      for (const i of BEHIND) {
        const box = texts.current[i];
        const title = box?.querySelector<HTMLElement>('h1, h2');
        if (!box || !title) continue;
        title.classList.toggle('painted', wide);
        if (!wide) continue;
        const px = parseFloat(getComputedStyle(title).fontSize);
        painted.push({
          i,
          lines: [...title.children].map((c) => {
            const line = c as HTMLElement;
            return {
              text: (line.textContent ?? '').trim(),
              x: (box.offsetLeft + line.offsetLeft) * d,
              y: (box.offsetTop + line.offsetTop + line.offsetHeight / 2 + px * 0.34) * d,
              size: px * d,
            };
          }),
        });
      }
      dirty = true;
    };

    const tick = (now: number) => {
      if (!alive) return;
      const range = el.offsetHeight - cv.clientHeight;
      const target = (Math.min(1, Math.max(0, -el.getBoundingClientRect().top / range)) || 0) * (SCENES - 1);
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      let next = target;
      if (current >= 0 && !still.matches && (Math.abs(target - current) > 0.0004 || Math.abs(speed) > 0.002)) {
        // A critically damped spring: it gathers speed and settles with no
        // overshoot, so single wheel clicks blend into one movement.
        const pull = 8.5;
        const gap = current - target;
        const push = (speed + pull * gap) * dt;
        const fade = Math.exp(-pull * dt);
        speed = (speed - pull * push) * fade;
        next = Math.min(SCENES - 1, Math.max(0, target + (gap + push) * fade));
      } else {
        speed = 0;
      }
      if (dirty || next !== current) {
        dirty = false;
        current = next;
        const d = cv.width / cv.clientWidth;
        drawStory(
          g,
          cv.width,
          cv.height,
          current,
          images,
          painted.map(({ i, lines }) => {
            const { opacity, y } = textAt(current, i);
            return { lines, opacity, y: still.matches ? 0 : y * d };
          }),
        );
        const { light = false, color } = roomAt(current);
        document.body.style.setProperty('--wall', color);
        el.classList.toggle('dark', light);
        document.body.classList.toggle('story-dark', light);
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
    // canvas text needs its fonts loaded by name
    Promise.all(['40px "Young Serif"', '40px "Reenie Beanie"'].map((f) => document.fonts.load(f))).then(
      () => alive && size(),
      () => undefined,
    );
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      document.body.classList.remove('story-dark');
      document.body.style.removeProperty('--wall');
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
                  Start a scan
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
