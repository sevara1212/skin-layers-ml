import { useState } from 'react';
import { REGION_MAP, type RegionId } from '../lib/regions';
import { computeBadges, type History } from '../lib/personalization';
import { ATTRIBUTES, scanExplanation, tierFor } from '../lib/fullFace';
import { FaceMap, ScoreTrends } from '../components/charts';
import { IconShare, IconCheck } from '../components/icons';

interface Props {
  history: History;
  onGoScan(): void;
}

const dateLabel = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const timeLabel = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

const RING = 2 * Math.PI * 20;

export default function ReportView({ history, onGoScan }: Props) {
  const [copied, setCopied] = useState(false);

  const latest = history.scans[history.scans.length - 1] ?? null;
  const result = [...history.scans].reverse().find((s) => s.attributes);
  const mythTotal = Object.keys(history.asked).length;
  const askedTotal = Object.values(history.asked).reduce((a, b) => a + b, 0);
  const termTotal = Object.keys(history.terms).length;
  const articlesRead = Object.keys(history.reads).length;
  const zonesBySize = (share: Record<RegionId, number>) =>
    (Object.entries(share) as [RegionId, number][]).sort((a, b) => b[1] - a[1]);

  const share = async () => {
    if (!latest) return;
    const text = [
      'My skin report, Skin Layers (educational demo)',
      ...(result?.attributes
        ? [
            `Skin type: ${result.skinType}`,
            `Scores out of 5: ${ATTRIBUTES.map((a) => `${a.label} ${result.attributes![a.key].toFixed(2)}`).join(' · ')}`,
          ]
        : [`Profile: ${latest.profile.join(' + ')}`]),
      `Biggest zones: ${zonesBySize(latest.share)
        .slice(0, 3)
        .map(([id, pct]) => `${REGION_MAP[id].name} ${pct}%`)
        .join(' · ')}`,
      `Learning: ${mythTotal} myths tested · ${termTotal} terms defined · ${articlesRead} articles read`,
      'Educational only, not medical advice.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const stats: [number, string][] = [
    [history.scans.length, 'scans'],
    [history.zonesTotal, 'zone visits'],
    [articlesRead, 'articles'],
    [termTotal, 'terms'],
    [askedTotal, 'questions'],
    [mythTotal, 'myths tested'],
  ];

  return (
    <div className="view report-view">
      <div className="page-head report-top">
        <div>
          <h1>Your report</h1>
          <p>Everything from your scans so far, stored only in this browser.</p>
        </div>
        {latest && (
          <button className="primary-btn" onClick={share}>
            {copied ? <IconCheck size={16} /> : <IconShare size={16} />} {copied ? 'Copied' : 'Share'}
          </button>
        )}
      </div>

      {!latest ? (
        <div className="report-empty">
          <p>Nothing here yet, your first scan will start your history.</p>
          <button className="primary-btn" onClick={onGoScan}>
            Start a scan
          </button>
        </div>
      ) : (
        <div className="report-grid">
          <section className="my-results wide">
            {result?.attributes ? (
              <>
                <div>
                  <h2>Your skin reads as {result.skinType}</h2>
                  <p>{scanExplanation(result.attributes)}</p>
                  <small>
                    From your scan on {dateLabel(result.date)}. These are estimates from a photo, not medical advice.
                  </small>
                </div>
                <dl>
                  {ATTRIBUTES.map((a) => ({ ...a, score: result.attributes![a.key] ?? 0 }))
                    .sort((a, b) => b.score - a.score)
                    .map((a) => (
                      <div key={a.key}>
                        <dt>{a.label}</dt>
                        <dd className="result-score">
                          {a.score.toFixed(2)} <span>{tierFor(a.score)}</span>
                        </dd>
                        <dd>{a.narratives[tierFor(a.score)]}</dd>
                      </div>
                    ))}
                </dl>
              </>
            ) : (
              <div>
                <h2>No scores yet</h2>
                <p>Your skin type and five scores will show up here after a scan that reaches the skin model.</p>
                <button className="primary-btn" onClick={onGoScan}>
                  Scan again
                </button>
              </div>
            )}
          </section>

          {result && (
            <section className="chart-card wide">
              <h2>Your scores over time</h2>
              <ScoreTrends scans={history.scans} />
            </section>
          )}

          <section className="chart-card">
            <h2>Your face, by zone</h2>
            <p className="chart-lead">How much of the mapped area each zone covers.</p>
            <FaceMap share={latest.share} />
          </section>

          <section className="chart-card">
            <h2>Scan history</h2>
            <ul className="scan-history">
              {history.scans
                .slice(-5)
                .reverse()
                .map((s, i) => (
                  <li key={`${s.id}-${s.date}-${i}`}>
                    <b>{dateLabel(s.date)}</b>
                    <span>{s.skinType ? `${s.skinType} skin` : s.profile[0]}</span>
                    <small>{timeLabel(s.date)}, largest zone: {REGION_MAP[zonesBySize(s.share)[0][0]].name}</small>
                  </li>
                ))}
            </ul>
            {/* illustrative tags, only while there is no real reading to show */}
            {!result && (
              <div className="profile-chips">
                {latest.profile.map((p) => (
                  <span key={p}>{p}</span>
                ))}
              </div>
            )}
          </section>

          <section className="chart-card wide">
            <h2>Learning progress</h2>
            <div className="report-stats">
              {stats.map(([n, label]) => (
                <div key={label}>
                  <b>{n}</b>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <div className="badges">
              {computeBadges(history).map((b) => {
                const done = b.have >= b.need;
                const part = Math.min(1, b.have / b.need);
                return (
                  <div key={b.id} className={`badge ${done ? 'earned' : ''}`}>
                    <svg viewBox="0 0 48 48" role="img" aria-label={`${Math.min(b.have, b.need)} of ${b.need}`}>
                      <circle cx="24" cy="24" r="20" className="ring-track" />
                      {part > 0 && (
                        <circle cx="24" cy="24" r="20" className="ring-fill" strokeDasharray={`${RING * part} ${RING}`} />
                      )}
                      {done ? (
                        <path d="M16 24.5l5.5 5.5L32.5 19" className="ring-check" />
                      ) : (
                        <text x="24" y="28.5" textAnchor="middle">
                          {b.have}/{b.need}
                        </text>
                      )}
                    </svg>
                    <div>
                      <b>{b.label}</b>
                      <span>{b.hint}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
