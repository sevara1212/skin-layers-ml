import { useEffect, useRef, useState, type ReactNode } from 'react';
import ScannerCanvas from '../components/ScannerCanvas';
import FullFaceReport from '../components/FullFaceReport';
import PaperArt from '../components/PaperArt';
import { REGIONS, REGION_MAP, type RegionId, type ShapeMap } from '../lib/regions';
import { TERM_RE, lookupTerm } from '../lib/glossary';
import type { ZoneStats } from '../lib/personalization';
import { ATTRIBUTES, ZONE_INTERPRETATIONS, scanExplanation, type FullFaceResult } from '../lib/fullFace';
import { IconChevron, IconChat } from '../components/icons';

export type ScanStage = 'idle' | 'analyzing' | 'error' | 'results';

interface Props {
  stage: ScanStage;
  image: HTMLImageElement | null;
  shapes: ShapeMap | null;
  landmarks: { x: number; y: number }[];
  zoneStats: ZoneStats | null;
  seed: number;
  variants: Record<string, number>;
  selected: RegionId | null;
  revealAt: number;
  error: string;
  fullFace: FullFaceResult | null;
  fullFacePending: boolean;
  fullFaceError: string;
  onFile(file: File): void;
  onSample(): void;
  onReset(): void;
  onSelect(id: RegionId | null): void;
  onRegenerate(): void;
  onAskFollowUp(q: string): void;
  onTermLookup(t: string): void;
  onGoLearn(): void;
}

/** Streams text in like an answer being typed. */
function Typed({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState('');
  const done = shown.length >= text.length;

  useEffect(() => {
    setShown('');
    let i = 0;
    const timer = setInterval(() => {
      i += 3;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(timer);
    }, 12);
    return () => clearInterval(timer);
  }, [text]);

  return (
    <p className={className}>
      {shown}
      <span className={`caret ${done ? 'caret-off' : ''}`} aria-hidden />
    </p>
  );
}

/** A cut-paper mirror with the photo tips written around it. Tapping it picks a photo. */
function Mirror({ onClick }: { onClick(): void }) {
  return (
    <button className="mirror" onClick={onClick} aria-label="Choose a photo">
      <svg viewBox="0 0 800 820" aria-hidden>
        <clipPath id="mirror-glass">
          <path d="M402 62C574 58 676 208 672 412S568 764 398 762 130 612 132 408 238 64 402 62Z" />
        </clipPath>
        <path className="mirror-back" d="M400 26C596 20 712 190 708 412S592 800 396 798 92 634 96 408 212 32 400 26Z" />
        <path fill="var(--yellow)" d="M402 62C574 58 676 208 672 412S568 764 398 762 130 612 132 408 238 64 402 62Z" />
        <g clipPath="url(#mirror-glass)">
          <image href="/story/face.webp" x="-291" y="62" width="1386" height="780" />
          <path fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="13" strokeLinecap="round" d="M178 300C192 236 218 190 254 152M174 352V338" />
        </g>
        <g className="mirror-notes">
          <text x="84" y="76" transform="rotate(-6 84 76)">window light</text>
          <text x="96" y="114" transform="rotate(-6 96 114)">is best</text>
          <text x="722" y="92" transform="rotate(5 722 92)">hair off</text>
          <text x="716" y="130" transform="rotate(5 716 130)">your face</text>
          <text x="94" y="746" transform="rotate(-4 94 746)">look straight</text>
          <text x="86" y="784" transform="rotate(-4 86 784)">ahead</text>
          {['M108 134C116 176 140 206 188 216M188 216l-18-14M188 216l-21 10', 'M700 150C690 192 650 216 594 218M594 218l19-15M594 218l22 10', 'M150 716C158 668 178 622 232 588M232 588l-24 1M232 588l-9 22'].map((d) => (
            <g key={d}>
              <path className="halo" d={d} />
              <path d={d} />
            </g>
          ))}
        </g>
      </svg>
    </button>
  );
}

export default function ScanView(p: Props) {
  const [drag, setDrag] = useState(false);
  const [asking, setAsking] = useState<number | null>(null);
  const [term, setTerm] = useState<string | null>(null);
  const [readMore, setReadMore] = useState<RegionId | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setAsking(null);
    setTerm(null);
    setReadMore(null);
  }, [p.selected, p.variants[p.selected ?? '']]);

  // selecting a zone on the photo scrolls its report card into view
  useEffect(() => {
    if (p.selected) rowRefs.current[p.selected]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [p.selected]);

  const withTerms = (text: string): ReactNode => {
    const parts: ReactNode[] = [];
    const re = new RegExp(TERM_RE.source, 'gi');
    let last = 0;
    let m: RegExpExecArray | null;
    let key = 0;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parts.push(text.slice(last, m.index));
      const hit = m[0];
      parts.push(
        <button
          key={`t${key++}`}
          className="term"
          onClick={(e) => {
            e.stopPropagation();
            setTerm(hit);
            p.onTermLookup(hit);
          }}
        >
          {hit}
        </button>,
      );
      last = m.index + hit.length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  };

  if (p.stage === 'idle') {
    return (
      <div
        className={`view scan-idle ${drag ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f && f.type.startsWith('image/')) p.onFile(f);
        }}
      >
        <div className="scan-top">
          <div className="scan-words">
            <h1>{drag ? 'Drop it here' : 'Let’s see your skin'}</h1>
            <p>Pick a photo of your face, or drop one anywhere on this page.</p>
            <div className="scan-actions">
              <button className="primary-btn" onClick={() => inputRef.current?.click()}>
                Choose a photo
              </button>
              <button className="sample-btn" onClick={p.onSample}>
                or try it on a sample portrait
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) p.onFile(f);
              }}
            />
          </div>
          <Mirror onClick={() => inputRef.current?.click()} />
        </div>

        <div className="scan-gets">
          <h2>What you’ll get</h2>
          <ul>
            <li>
              <PaperArt kind="types" className="get-art" />
              <h3>Your skin type</h3>
              <p>Normal, dry, oily or combination, and how sure we are about it.</p>
            </li>
            <li>
              <PaperArt kind="scores" className="get-art" />
              <h3>Five scores</h3>
              <p>Breakouts, oiliness, redness, dark circles and dehydration, each from 0 to 5.</p>
            </li>
            <li>
              <PaperArt kind="zones" className="get-art" />
              <h3>A guide to your face</h3>
              <p>What’s normal for your forehead, nose, cheeks and chin, and how to look after them.</p>
            </li>
          </ul>
        </div>
      </div>
    );
  }

  if (p.stage === 'analyzing' && p.image) {
    return (
      <div className="view scan-analyzing">
        <div className="scan-frame">
          <img src={p.image.src} alt="Uploaded face being scanned" />
          <div className="scanline" />
        </div>
        <div className="scan-status">
          <span className="spinner" />
          Finding your face…
        </div>
      </div>
    );
  }

  if (p.stage === 'error') {
    return (
      <div className="view scan-error">
        <p>{p.error}</p>
        <button className="primary-btn" onClick={p.onReset}>
          Try another photo
        </button>
      </div>
    );
  }

  if (p.stage !== 'results' || !p.image || !p.shapes) return null;

  const explanation = p.fullFace
    ? scanExplanation(p.fullFace.attributes)
    : 'Tap a number on your photo to read about that part of your face.';

  return (
    <div className="view scan-results">
      {/* The photo stays beside the reading, so tapping a zone and seeing its
          guide open happen in one view */}
      <div className="sr-scan">
        <ScannerCanvas
          image={p.image}
          shapes={p.shapes}
          landmarks={p.landmarks}
          selected={p.selected}
          onSelect={p.onSelect}
          revealAt={p.revealAt}
        />
        <button className="text-btn" onClick={p.onReset}>
          Scan a different photo
        </button>
      </div>

      <div className="sr-reading">
        <section className="sr-verdict">
          <span className="sr-kicker">From your photo</span>
          <h1 className="sr-title">
            {p.fullFace ? `You have ${p.fullFace.skinType} skin` : 'Here’s your face map'}
          </h1>
          <p className="sr-explain">{explanation}</p>

          {p.fullFacePending && (
            <p className="sr-pending">
              <span className="spinner" /> Working out your scores…
            </p>
          )}
          {p.fullFaceError && !p.fullFacePending && <p className="sr-error">{p.fullFaceError}</p>}

          <button
            className="primary-btn"
            onClick={() => document.getElementById('zone-report')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Go to each part of your face
          </button>
        </section>

        {/* Skin metrics: the full-face reading as calm horizontal bars */}
        <FullFaceReport result={p.fullFace} pending={p.fullFacePending} />

        {/* Zone guide: interpretation layer over the whole-face predictions */}
        <section className="zone-report" id="zone-report">
          <div className="zone-report-head">
            <h2>Around your face</h2>
            <button className="text-btn" onClick={p.onGoLearn}>
              Read the articles
            </button>
          </div>
          <p className="zone-intro">Your scores are for your whole face. We’ve put each one next to the spot where people usually notice it first.</p>

          <div className="zone-grid">
            {REGIONS.map((r, i) => {
              const def = REGION_MAP[r.id];
              const interp = ZONE_INTERPRETATIONS[r.id];
              const attr = interp ? ATTRIBUTES.find((a) => a.key === interp.attribute) : null;
              const score = interp && p.fullFace ? p.fullFace.attributes[interp.attribute] ?? 0 : null;
              const isOpen = p.selected === r.id;
              const expanded = isOpen && readMore === r.id;
              return (
                <div key={r.id} ref={(el) => { rowRefs.current[r.id] = el; }} className={`zr-card ${isOpen ? 'open' : ''}`}>
                  <button className="zr-head" aria-expanded={isOpen} onClick={() => p.onSelect(isOpen ? null : r.id)}>
                    <span className="zr-num">
                      {i + 1}
                    </span>
                    <b>{def.name}</b>
                    {attr && (
                      <span className="zr-attr">
                        {attr.label}
                        {score !== null && (
                          <>
                            {' '}
                            <b>{score.toFixed(2)}</b> / 5
                          </>
                        )}
                      </span>
                    )}
                    <IconChevron size={14} className={`chev ${isOpen ? 'up' : ''}`} />
                  </button>
                  {interp && <p className="zr-finding">{interp.text}</p>}
                  {isOpen && (
                    <div className="zr-body">
                      <div className="zr-block">
                        <span>About this spot</span>
                        <p className="zr-text">{def.about}</p>
                      </div>

                      <button className="zr-readmore" onClick={() => setReadMore(expanded ? null : r.id)}>
                        {expanded ? 'Show less' : 'Read more'}
                        <IconChevron size={12} className={`chev ${expanded ? 'up' : ''}`} />
                      </button>

                      {expanded && (
                        <div className="zr-more">
                          <div className="zr-block">
                            <span>Looking after it</span>
                            <p className="zr-text">{withTerms(def.education)}</p>
                          </div>

                          <button className="zr-ask-toggle" onClick={() => setAsking(asking === null ? -1 : null)}>
                            <IconChat size={13} /> Common questions
                            <IconChevron size={12} className={`chev ${asking !== null ? 'up' : ''}`} />
                          </button>

                          {asking !== null && (
                            <div className="zr-ask">
                              <div className="followup-chips">
                                {def.followUps.map((f, j) => (
                                  <button
                                    key={j}
                                    className={`fu-chip ${asking === j ? 'active' : ''}`}
                                    onClick={() => {
                                      if (asking !== j) p.onAskFollowUp(f.q);
                                      setAsking(asking === j ? -1 : j);
                                    }}
                                  >
                                    {f.q}
                                  </button>
                                ))}
                              </div>
                              {asking >= 0 && def.followUps[asking] && (
                                <div className="fu-answer" key={`${r.id}:${asking}`}>
                                  <div className="fu-myth">
                                    <b>Myth</b> {def.followUps[asking].myth}
                                  </div>
                                  <Typed text={def.followUps[asking].a} className="zr-text" />
                                </div>
                              )}
                            </div>
                          )}
                          <p className="zr-basis">This is general information and can’t diagnose anything.</p>
                        </div>
                      )}

                      {term && lookupTerm(term) && (
                        <div className="glossary-pop">
                          <b>{term}</b>
                          <p>{lookupTerm(term)}</p>
                          <button className="glossary-close" onClick={() => setTerm(null)} aria-label="Close definition">
                            ×
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* How the pipeline actually works */}
      <section className="how-works">
        <h2>How we get your results</h2>
        <div className="how-grid">
          <div className="how-step">
            <span>Skin type</span>
            <p>A model trained on photos of faces sorts yours into normal, dry, oily or combination.</p>
          </div>
          <div className="how-step">
            <span>Scores</span>
            <p>A second model rates breakouts, oiliness, redness, dark circles and dehydration from 0 to 5.</p>
          </div>
          <div className="how-step">
            <span>Keep in mind</span>
            <p>Lighting and makeup can change your scores, and a photo can’t replace a dermatologist.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
