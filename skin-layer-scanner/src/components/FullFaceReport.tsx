import { useEffect, useState } from 'react';
import { animate, motion } from 'framer-motion';
import { ATTRIBUTES, TIER_COLORS, tierFor, type AttributeKey, type FullFaceResult } from '../lib/fullFace';

/** Display order and labels for the metrics section. */
const METRIC_ORDER: AttributeKey[] = ['dehydration', 'excessive_oil', 'acne_severity', 'redness', 'dark_circles'];

/** Counts a score up as its bar settles. */
function CountNumber({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const controls = animate(0, value, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => setN(v) });
    return () => controls.stop();
  }, [value]);
  return <>{n.toFixed(2)}</>;
}

/**
 * Skin metrics: the full-face reading as calm horizontal bars. Each metric
 * carries a label, its tier, a score, a thin tier-colored bar, and one short
 * interpretation; near-zero readings stay muted so the meaningful ones lead.
 */
export default function FullFaceReport({ result, pending }: { result: FullFaceResult | null; pending: boolean }) {
  if (pending && !result) {
    return (
      <section className="sr-metrics">
        <h2>Skin metrics</h2>
        <p className="sr-pending">
          <span className="spinner" /> reading your skin…
        </p>
      </section>
    );
  }
  if (!result) return null;

  const metrics = METRIC_ORDER.map((key) => ATTRIBUTES.find((a) => a.key === key)!);

  return (
    <section className="sr-metrics">
      <h2>Skin metrics</h2>
      <div className="ff-metrics">
        {metrics.map((a, i) => {
          const score = result.attributes[a.key] ?? 0;
          const meaningful = score >= 1;
          const tier = tierFor(score);
          return (
            <motion.div
              key={a.key}
              className={`ff-metric ${meaningful ? '' : 'ff-dim'}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.08, duration: 0.4, ease: 'easeOut' }}
            >
              <div className="ff-metric-top">
                <span className="ff-metric-label">{a.label}</span>
                <span className={`tier tier-${tier}`}>{tier}</span>
                <b className="ff-score">
                  <CountNumber value={score} />
                  <em>/ 5</em>
                </b>
              </div>
              <div className="ff-bar">
                <motion.i
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: score / 5 }}
                  transition={{ delay: 0.25 + i * 0.08, type: 'spring', stiffness: 70, damping: 16 }}
                  style={{ background: meaningful ? TIER_COLORS[tier] : 'rgba(34, 42, 55, 0.25)' }}
                />
              </div>
              <p className="ff-metric-line">{a.narratives[tier]}</p>
            </motion.div>
          );
        })}
      </div>
      <p className="ff-basis">Model estimates for educational purposes only, not medical advice.</p>
    </section>
  );
}
