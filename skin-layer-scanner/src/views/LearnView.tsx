import { useEffect, useState } from 'react';
import { ARTICLES, type Article } from '../lib/articles';
import ArticleThumb from '../components/ArticleThumb';
import { IconArrow } from '../components/icons';

interface Props {
  onRead(id: string): void;
}

export default function LearnView({ onRead }: Props) {
  const [open, setOpen] = useState<Article | null>(null);

  useEffect(() => {
    if (open) onRead(open.id);
    // log once per open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.id]);

  if (open) {
    return (
      <div className="view article-view">
        <article className="article">
          <button className="text-btn back-btn" onClick={() => setOpen(null)}>
            <IconArrow size={13} className="flip-x" /> All articles
          </button>
          <span className="article-meta">
            {open.category} · {open.minutes} min read
          </span>
          <h1>{open.title}</h1>
          {open.paragraphs.map((para, i) => (
            <p key={i} className={i === 0 ? 'article-lead' : undefined}>
              {para}
            </p>
          ))}
          <p className="article-basis">General skincare education, not medical advice.</p>
        </article>
      </div>
    );
  }

  return (
    <div className="view learn-view">
      <div className="learn-head">
        <h2>Learn</h2>
        <p>Short, plain-language reads on the science behind your zones.</p>
      </div>
      <div className="article-grid">
        {ARTICLES.map((a) => (
          <button key={a.id} className="article-card" onClick={() => setOpen(a)}>
            <ArticleThumb kind={a.thumb} />
            <div className="article-card-body">
              <span className="article-card-cat">{a.category}</span>
              <h3>{a.title}</h3>
              <p>{a.teaser}</p>
              <span className="article-card-time">{a.minutes} min</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
