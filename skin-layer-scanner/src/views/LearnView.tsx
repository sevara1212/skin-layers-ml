import { useEffect, useState } from 'react';
import { ARTICLES, type Article } from '../lib/articles';
import ArticleThumb from '../components/ArticleThumb';
import { IconArrow } from '../components/icons';

const CATEGORIES = [...new Set(ARTICLES.map((a) => a.category))];

interface Props {
  onRead(id: string): void;
}

export default function LearnView({ onRead }: Props) {
  const [open, setOpen] = useState<Article | null>(null);
  const [category, setCategory] = useState<string | null>(null);

  useEffect(() => {
    if (open) onRead(open.id);
    // log once per open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.id]);

  // an article opens at its headline, not wherever the grid was scrolled to
  const show = (a: Article | null) => {
    setOpen(a);
    window.scrollTo(0, 0);
  };

  if (open) {
    return (
      <div className="view article-view">
        <button className="text-btn back-btn" onClick={() => show(null)}>
          <IconArrow size={13} className="flip-x" /> All articles
        </button>
        <ArticleThumb kind={open.thumb} className="article-photo" />
        <article className="article">
          <span className="article-meta">
            {open.category} · {open.minutes} min read
          </span>
          <h1>{open.title}</h1>
          {open.paragraphs.map((para, i) => (
            <p key={i} className={i === 0 ? 'article-lead' : undefined}>
              {para}
            </p>
          ))}
          <p className="article-basis">This is general information. For anything that worries you, see a dermatologist.</p>
        </article>
      </div>
    );
  }

  // the first article leads the unfiltered page; a filtered page is grid only
  const [lead, ...rest] = ARTICLES;
  const list = category ? ARTICLES.filter((a) => a.category === category) : rest;

  return (
    <div className="view learn-view">
      <div className="page-head">
        <h1>Learn</h1>
        <p>Short articles about how skin works and what’s worth putting on it.</p>
      </div>

      <div className="filters" role="group" aria-label="Filter articles by topic">
        {[null, ...CATEGORIES].map((c) => (
          <button key={c ?? 'all'} className="filter" aria-pressed={category === c} onClick={() => setCategory(c)}>
            {c ?? 'All'}
          </button>
        ))}
      </div>

      {!category && (
        <button className="article-lead-card" onClick={() => show(lead)}>
          <ArticleThumb kind={lead.thumb} />
          <div>
            <span className="article-meta">
              {lead.category} · {lead.minutes} min read
            </span>
            <h2>{lead.title}</h2>
            <p>{lead.teaser}</p>
          </div>
        </button>
      )}

      <div className="article-grid">
        {list.map((a) => (
          <button key={a.id} className="article-card" onClick={() => show(a)}>
            <ArticleThumb kind={a.thumb} />
            <span className="article-meta">
              {a.category} · {a.minutes} min read
            </span>
            <h3>{a.title}</h3>
            <p>{a.teaser}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
