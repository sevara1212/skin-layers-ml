import { useMemo, useState } from 'react';
import { REGIONS, REGION_MAP, hashSeed, type RegionId } from '../lib/regions';
import { computeBadges, skinProfile, type History, type ZoneStats } from '../lib/personalization';
import { IconShare, IconCheck } from '../components/icons';

interface Props {
  history: History;
  zoneStats: ZoneStats | null;
  variants: Record<string, number>;
  seed: number;
  scanActive: boolean;
  onGoScan(): void;
}

export default function ReportView({ history, zoneStats, variants, seed, scanActive, onGoScan }: Props) {
  const [copied, setCopied] = useState(false);

  const latest = scanActive && zoneStats ? {
    id: (hashSeed(String(seed)) % 0xffff).toString(16).toUpperCase().padStart(4, '0'),
    date: Date.now(),
    share: zoneStats.share,
    profile: skinProfile(REGIONS.map((r) => REGION_MAP[r.id].variants[(variants[r.id] ?? 0) % REGION_MAP[r.id].variants.length].topic)),
  } : history.scans[history.scans.length - 1] ?? null;

  const mythTotal = Object.keys(history.asked).length;
  const askedTotal = Object.values(history.asked).reduce((a, b) => a + b, 0);
  const termTotal = Object.keys(history.terms).length;
  const articlesRead = Object.keys(history.reads).length;
  const badges = useMemo(() => computeBadges(history, history.zonesTotal >= 6 ? 6 : 0), [history]);

  const share = async () => {
    const top = latest
      ? Object.entries(latest.share)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([id, pct]) => `${REGION_MAP[id as RegionId].name} ${pct}%`)
          .join(' · ')
      : '';
    const text = [
      'My skin zone report, Skin Layers (educational demo)',
      latest ? `Profile: ${latest.profile.join(' + ')}` : 'Profile: not scanned yet',
      latest ? `Biggest zones: ${top}` : '',
      `Learning: ${mythTotal} myths tested · ${termTotal} terms defined · ${articlesRead} articles read`,
      'Educational only, not medical advice.',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const dateLabel = (t: number) =>
    new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  const maxShare = latest ? Math.max(...Object.values(latest.share)) : 1;

  return (
    <div className="view report-view">
      <div className="report-top">
        <div className="page-head">
          <h1>Your report</h1>
          <p>Scan history, zone chart, and learning progress, stored only in this browser.</p>
        </div>
        {latest && <button className="primary-btn" onClick={share}>
          {copied ? (
            <>
              <IconCheck size={14} /> Copied
            </>
          ) : (
            <>
              <IconShare size={14} /> Share
            </>
          )}
        </button>}
      </div>

      {!latest ? (
        <div className="report-empty">
          <p>Nothing here yet, your first scan will start your history.</p>
          <button className="primary-btn" onClick={onGoScan}>
            Start a scan
          </button>
        </div>
      ) : (
        <>
          <section className="report-card">
            <div className="report-card-head">
              <h2>Latest zone chart</h2>
              <span>
                scan {latest.id} · {dateLabel(latest.date)}
              </span>
            </div>
            <div className="zone-bars">
              {[...REGIONS]
                .sort((a, b) => latest.share[b.id] - latest.share[a.id])
                .map((r) => (
                  <div className="zone-bar" key={r.id}>
                    <span className="zone-bar-name">{r.name}</span>
                    <span className="zone-bar-track">
                      <i style={{ width: `${Math.max(4, (latest.share[r.id] / maxShare) * 100)}%`, background: r.color }} />
                    </span>
                    <span className="zone-bar-val">{latest.share[r.id]}%</span>
                  </div>
                ))}
            </div>
            <div className="profile-chips">
              {latest.profile.map((p2) => (
                <span key={p2}>{p2}</span>
              ))}
            </div>
          </section>

          <div className="report-grid">
            <section className="report-card">
              <h2>Scan history</h2>
              <ul className="scan-history">
                {[...(scanActive && zoneStats ? [] : history.scans), ...(scanActive && zoneStats ? [latest] : [])]
                  .slice(-5)
                  .reverse()
                  .map((s, i) => (
                    <li key={`${s.id}-${i}`}>
                      <span className="scan-history-date">{dateLabel(s.date)}</span>
                      <span className="scan-history-profile">{s.profile[0] ?? '·'}</span>
                      <span className="scan-history-share">
                        top: {REGION_MAP[Object.entries(s.share).sort((a, b) => b[1] - a[1])[0][0] as RegionId].name}
                      </span>
                    </li>
                  ))}
                {history.scans.length === 0 && !(scanActive && zoneStats) && <li className="scan-history-empty">·</li>}
              </ul>
            </section>

            <section className="report-card">
              <h2>Learning progress</h2>
              <div className="report-stats">
                <div>
                  <b>{history.scans.length + (scanActive && zoneStats && history.scans.every((s) => s.seed !== seed) ? 1 : 0)}</b>
                  <span>scans</span>
                </div>
                <div>
                  <b>{mythTotal}</b>
                  <span>myths tested</span>
                </div>
                <div>
                  <b>{askedTotal}</b>
                  <span>questions</span>
                </div>
                <div>
                  <b>{termTotal}</b>
                  <span>terms</span>
                </div>
                <div>
                  <b>{articlesRead}</b>
                  <span>articles</span>
                </div>
                <div>
                  <b>{history.zonesTotal}</b>
                  <span>zone visits</span>
                </div>
              </div>
            </section>
          </div>

          <section className="report-card">
            <h2>Badges</h2>
            <div className="badges">
              {badges.map((b) => (
                <div key={b.id} className={`badge ${b.earned ? 'earned' : ''}`} title={b.hint}>
                  <i>{b.earned && <IconCheck size={15} />}</i>
                  <div>
                    <b>{b.label}</b>
                    <span>{b.hint}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
