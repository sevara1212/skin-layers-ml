import { useState } from 'react';
import { REGION_MAP, type RegionId } from '../lib/regions';
import { computeBadges, type History } from '../lib/personalization';
import { ATTRIBUTES, scanExplanation } from '../lib/fullFace';
import { FaceMap, PaperScores, ScoreTrends } from '../components/charts';
import Field from '../components/Field';
import PaperArt from '../components/PaperArt';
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
      'My Skin Layers report',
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
      'Estimates from a photo. Not medical advice.',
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
    [history.zonesTotal, 'face guides opened'],
    [articlesRead, 'articles read'],
    [termTotal, 'words looked up'],
    [askedTotal, 'questions asked'],
    [mythTotal, 'myths checked'],
  ];

  if (!latest) {
    return (
      <div className="view report-none">
        <div>
          <h1>Your report</h1>
          <p>There’s nothing here yet. Do a scan and your skin type and scores will be waiting for you.</p>
          <button className="primary-btn" onClick={onGoScan}>
            Start a scan
          </button>
        </div>
        <PaperArt kind="scores" className="report-none-art" />
      </div>
    );
  }

  return (
    <div className="view report-view">
      <div className="page-head report-top">
        {result?.attributes ? (
          <div>
            <h1>You have {result.skinType} skin</h1>
            <p>{scanExplanation(result.attributes)}</p>
          </div>
        ) : (
          <div>
            <h1>No scores yet</h1>
            <p>Your last scan didn’t come back with scores. When one does, your skin type and results will be here.</p>
          </div>
        )}
        <div className="report-actions">
          <button className="primary-btn" onClick={share}>
            {copied ? <IconCheck size={16} /> : <IconShare size={16} />} {copied ? 'Copied' : 'Share'}
          </button>
          <button className="sample-btn" onClick={onGoScan}>
            Scan again
          </button>
        </div>
      </div>

      {result?.attributes && (
        <>
          <Field color="var(--green)" light>
            <h2>Your five scores</h2>
            <PaperScores attributes={result.attributes} />
            <p className="field-small">
              From your scan on {dateLabel(result.date)}, on a scale from 0 to 5. These are estimates from a photo. They
              aren’t medical advice.
            </p>
          </Field>
          <Field color="var(--lilac)" flip>
            <h2>How they’ve changed</h2>
            <ScoreTrends scans={history.scans} />
          </Field>
        </>
      )}

      <Field color="#ffffff">
        <div className="field-split even">
          <div>
            <h2>Your face map</h2>
            <p>How big each part of your face is, compared with the rest.</p>
            <FaceMap share={latest.share} />
          </div>
          <div>
            <h2>Past scans</h2>
            <ul className="scan-history">
              {history.scans
                .slice(-5)
                .reverse()
                .map((s, i) => (
                  <li key={`${s.id}-${s.date}-${i}`}>
                    <b>{dateLabel(s.date)}</b>
                    <span>
                      {s.skinType ? `${s.skinType} skin` : 'No scores'}, {timeLabel(s.date)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </Field>

      <Field color="var(--yellow)" flip>
        <h2>What you’ve explored</h2>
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
      </Field>
    </div>
  );
}
