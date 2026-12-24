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
  // text; elsewhere it borrows the colour of whatever is under it.
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const check = () => {
      const story = document.querySelector('.story');
      const over = !!story && story.getBoundingClientRect().bottom > el.offsetHeight;
      el.classList.toggle('over-hero', over);
      if (over) return;
      const under = colorUnder(el);
      el.style.setProperty('--under', under);
      const [r = 255, g = 255, b = 255] = (under.match(/[\d.]+/g) ?? []).map(Number);
      el.classList.toggle('on-dark', r * 0.3 + g * 0.59 + b * 0.11 < 110);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    // opening a layer or an article moves the page without a scroll
    const grown = new ResizeObserver(check);
    grown.observe(document.body);
    return () => {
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
        <span>Skin Layers</span>
      </button>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
