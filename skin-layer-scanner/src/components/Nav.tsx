export type Tab = 'home' | 'scan' | 'learn' | 'report';

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'scan', label: 'Scan' },
  { id: 'learn', label: 'Learn' },
  { id: 'report', label: 'Report' },
];

export default function Nav({ tab, onTab }: { tab: Tab; onTab(t: Tab): void }) {
  return (
    <header className="topbar">
      <button className="wordmark" onClick={() => onTab('home')}>
        <svg width="26" height="26" viewBox="0 0 40 40" fill="none" aria-hidden>
          <path d="M20 6c8 0 13 6.5 13 14.5S26 34 20 34 7 28.5 7 20.5 12 6 20 6z" stroke="#7c9a72" strokeWidth="2.4" />
          <path d="M11 24c3-4 6-5.5 9-5.5s6 1.5 9 5.5" stroke="#c99a94" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <span>Skin Layers</span>
      </button>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => onTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
