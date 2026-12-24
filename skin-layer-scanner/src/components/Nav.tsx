import { useEffect, useRef } from 'react';

export type Tab = 'home' | 'scan' | 'learn' | 'research' | 'report';

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'scan', label: 'Scan' },
  { id: 'learn', label: 'Learn' },
  { id: 'research', label: 'Research' },
  { id: 'report', label: 'Report' },
];

const CLEAR = 'rgba(0, 0, 0, 0)';

const lightness = ([r, g, b]: Iterable<number>) => r * 0.3 + g * 0.59 + b * 0.11;

/** The strip of story picture behind the bar, shrunk to one pixel row so that
 * stray hairs average out, and read back in one go. */
const STEP = 6;
const probe = document.createElement('canvas');
function stripBehind(bar: HTMLElement, picture: HTMLCanvasElement): number[] | null {
  const box = bar.getBoundingClientRect();
  const on = picture.getBoundingClientRect();
  if (!on.width) return null;
  const n = Math.ceil(box.width / STEP);
  if (probe.width !== n) probe.width = n;
  probe.height = 1;
  const pen = probe.getContext('2d', { willReadFrequently: true });
  if (!pen) return null;
  const d = picture.width / on.width;
  pen.drawImage(picture, 0, (box.height / 2 - 11 - on.top) * d, picture.width, 22 * d, 0, 0, n, 1);
  const { data } = pen.getImageData(0, 0, n, 1);
  return Array.from({ length: n }, (_, k) => lightness(data.subarray(k * 4, k * 4 + 3)));
}

/** Each letter on its own, so a word can cross from the wall into dark hair. */
const Letters = ({ text }: { text: string }) => [...text].map((c, i) => <i key={i}>{c}</i>);

/** Background colour at the left edge of the page, just under the bar's text. */
function colorUnder(bar: HTMLElement): string {
  for (const el of document.elementsFromPoint(4, bar.offsetHeight * 0.7)) {
    if (bar.contains(el)) continue;
    for (const part of ['::before', null]) {
      const style = getComputedStyle(el, part);
      if (part && style.content === 'none') continue;
      if (style.backgroundColor !== CLEAR) return style.backgroundColor;
    }
  }
  return 'rgb(255, 255, 255)';
}

export default function Nav({ tab, onTab }: { tab: Tab; onTab(t: Tab): void }) {
  const bar = useRef<HTMLElement | null>(null);

  // The bar has no background of its own. Over the scroll story it is only
  // text, each letter light or dark to suit the picture behind it; elsewhere it
  // borrows the colour of whatever is under it, and only once scrolled.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const items = [...el.querySelectorAll('i, .tab, .wordmark svg')];
    const check = () => {
      el.classList.toggle('at-top', window.scrollY < 4);
      const story = document.querySelector('.story');
      const over = !!story && story.getBoundingClientRect().bottom > el.offsetHeight;
      el.classList.toggle('over-hero', over);
      if (over) return;
      const under = colorUnder(el);
      el.style.setProperty('--under', under);
      el.classList.toggle('on-dark', lightness((under.match(/[\d.]+/g) ?? [255, 255, 255]).map(Number)) < 110);
    };
    // the picture keeps gliding after the scroll stops, so it is read on a timer
    const read = () => {
      const picture = document.querySelector<HTMLCanvasElement>('.story canvas');
      const over = el.classList.contains('over-hero');
      const strip = over && picture ? stripBehind(el, picture) : null;
      for (const item of items) {
        const { left, right } = item.getBoundingClientRect();
        const under = strip?.slice(Math.floor(left / STEP), Math.ceil(right / STEP));
        const mean = under?.length ? under.reduce((a, b) => a + b, 0) / under.length : 255;
        item.classList.toggle('light', mean < 118);
      }
    };
    const timer = tab === 'home' ? window.setInterval(read, 120) : 0;
    read();
    check();
    window.addEventListener('scroll', check, { passive: true });
    // opening a layer or an article moves the page without a scroll
    const grown = new ResizeObserver(check);
    grown.observe(document.body);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('scroll', check);
      grown.disconnect();
    };
  }, [tab]);

  return (
    <header className="topbar" ref={bar}>
      <button className="wordmark" onClick={() => onTab('home')} aria-label="Skin Layers, home">
        <svg width="26" height="26" viewBox="0 0 40 40" fill="none" aria-hidden>
          <path d="M20 6c8 0 13 6.5 13 14.5S26 34 20 34 7 28.5 7 20.5 12 6 20 6z" stroke="currentColor" strokeWidth="2.4" />
          <path d="M11 24c3-4 6-5.5 9-5.5s6 1.5 9 5.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <span>
          <Letters text="Skin Layers" />
        </span>
      </button>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} aria-label={t.label} className={`tab ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}>
            <Letters text={t.label} />
          </button>
        ))}
      </nav>
    </header>
  );
}
