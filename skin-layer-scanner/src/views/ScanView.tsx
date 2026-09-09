import { useEffect, useRef, useState, type ReactNode } from 'react';
import ScannerCanvas from '../components/ScannerCanvas';
import FullFaceReport from '../components/FullFaceReport';
import { REGIONS, REGION_MAP, type RegionId, type ShapeMap } from '../lib/regions';
import { TERM_RE, lookupTerm } from '../lib/glossary';
import type { ZoneStats } from '../lib/personalization';
import { ATTRIBUTES, ZONE_INTERPRETATIONS, scanExplanation, type FullFaceResult } from '../lib/fullFace';
import { IconChevron, IconChat, IconScan, IconArrow } from '../components/icons';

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
      <div className="view scan-idle">
        <div
          className={`dropzone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith('image/')) p.onFile(f);
          }}
          onClick={() => inputRef.current?.click()}
        >
          <IconScan size={30} className="drop-icon" />
          <h2>Drop a face photo</h2>
          <p>front-facing works best · processed on your own machine</p>
          <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
          }} />
        </div>
        <button className="text-btn" onClick={p.onSample}>
          or try the sample portrait
        </button>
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
          Mapping 478 facial landmarks, on-device…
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

  const topMetric = p.fullFace
    ? ATTRIBUTES.map((a) => ({ label: a.label, score: p.fullFace!.attributes[a.key] ?? 0 }))
        .sort((x, y) => y.score - x.score)[0]
    : null;
  const explanation = p.fullFace
    ? scanExplanation(p.fullFace)
    : 'Tap any numbered zone to open its guide.';

  return (
    <div className="view scan-results">
      {/* Hero: the scan card and the verdict it produced */}
      <section className="sr-hero">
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
            scan a different photo
          </button>
        </div>

        <div className="sr-verdict">
          <span className="sr-kicker">Based on your facial scan</span>
          <h1 className="sr-title">
            {p.fullFace ? `Your skin reads as ${p.fullFace.skinType}.` : 'Your skin, mapped.'}
          </h1>
          <p className="sr-explain">{explanation}</p>

          {p.fullFace && topMetric && (
            <div className="sr-summary">
              <span>
                {topMetric.label} · model estimate
              </span>
              <b>{topMetric.score.toFixed(2)}</b>
            </div>
          )}
          {p.fullFacePending && (
            <p className="sr-pending">
              <span className="spinner" /> reading your skin…
            </p>
          )}
          {p.fullFaceError && !p.fullFacePending && <p className="sr-error">{p.fullFaceError}</p>}

          <button
            className="primary-btn"
            onClick={() => document.getElementById('zone-report')?.scrollIntoView({ behavior: 'smooth' })}
          >
            View your routine <IconArrow size={15} />
          </button>
        </div>
      </section>

      {/* Skin metrics: the full-face reading as calm horizontal bars */}
      <FullFaceReport result={p.fullFace} pending={p.fullFacePending} />

      {/* How the pipeline actually works */}
      <section className="how-works">
        <h2>How your scan works</h2>
        <div className="how-grid">
          <div className="how-step">
            <span>01 · Skin type</span>
            <p>Your photo is classified as normal, dry, oily, or combination using a fine-tuned image classification model.</p>
          </div>
          <div className="how-step">
            <span>02 · Skin attributes</span>
            <p>A separate model estimates acne, oiliness, redness, dark circles and dehydration on a 0-5 scale.</p>
          </div>
          <div className="how-step">
            <span>03 · Your results</span>
            <p>These estimates are translated into easy-to-understand skin insights.</p>
          </div>
        </div>
      </section>

      {/* Zone guide: interpretation layer over the whole-face predictions */}
      <section className="zone-report" id="zone-report">
        <div className="zone-report-head">
          <h2>Your skin, zone by zone</h2>
          <button className="text-btn" onClick={p.onGoLearn}>
            read the science
          </button>
        </div>
        <p className="zone-intro">The model reads your whole face, not zones separately. Each area below connects that overall reading to where it usually shows up first.</p>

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
                <button className="zr-head" onClick={() => p.onSelect(isOpen ? null : r.id)}>
                  <span className="zr-num" style={{ color: def.color }}>
                    {i + 1}
                  </span>
                  <b>{def.name}</b>
                  {attr && <span className="zr-attr">{attr.label}</span>}
                  <IconChevron size={14} className={`chev ${isOpen ? 'up' : ''}`} />
                </button>
                {interp && <p className="zr-finding">{interp.text}</p>}
                {score !== null && (
                  <p className="zr-score">
                    model estimate <b>{score.toFixed(2)}</b> / 5
                  </p>
                )}

                {isOpen && (
                  <div className="zr-body">
                    <div className="zr-block">
                      <span>About this area</span>
                      <p className="zr-text">{def.about}</p>
                    </div>

                    <button className="zr-readmore" onClick={() => setReadMore(expanded ? null : r.id)}>
                      {expanded ? 'Show less' : 'Read more'}
                      <IconChevron size={12} className={`chev ${expanded ? 'up' : ''}`} />
                    </button>

                    {expanded && (
                      <div className="zr-more">
                        <div className="zr-block">
                          <span>Why it matters</span>
                          <p className="zr-text">{withTerms(def.education)}</p>
                        </div>

                        <button className="zr-ask-toggle" onClick={() => setAsking(asking === null ? -1 : null)}>
                          <IconChat size={13} /> Ask more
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
                                  <b>myth</b>“{def.followUps[asking].myth}”, answered below.
                                </div>
                                <Typed text={def.followUps[asking].a} className="zr-text" />
                              </div>
                            )}
                          </div>
                        )}
                        <p className="zr-basis">General dermatological education, not a diagnosis.</p>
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
  );
}
