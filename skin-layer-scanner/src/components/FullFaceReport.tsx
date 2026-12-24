import { useState } from 'react';
import { ATTRIBUTES, confidenceFraming, tierFor, type AttributeKey, type FullFaceResult } from '../lib/fullFace';
import { ScoreDial, ScoreRows, TypeBars } from './charts';

/** The full-face reading: five scores on one scale with the picked one on the
 * dial, then how sure the model was about the skin type. */
export default function FullFaceReport({ result, pending }: { result: FullFaceResult | null; pending: boolean }) {
  const [picked, setPicked] = useState<AttributeKey | null>(null);

  if (pending && !result) {
    return (
      <section className="chart-card">
        <h2>Skin scores</h2>
        <p className="sr-pending">
          <span className="spinner" /> reading your skin…
        </p>
      </section>
    );
  }
  if (!result) return null;

  const scores = ATTRIBUTES.map((a) => ({ key: a.key, label: a.label, score: result.attributes[a.key] ?? 0 })).sort(
    (a, b) => b.score - a.score,
  );
  const current = scores.find((s) => s.key === picked) ?? scores[0];
  const meta = ATTRIBUTES.find((a) => a.key === current.key)!;
  const total = Object.values(result.probabilities).reduce((a, b) => a + b, 0);

  return (
    <>
      <section className="chart-card">
        <h2>Skin scores</h2>
        <div className="score-top">
          <ScoreDial label={current.label} score={current.score} />
          <div aria-live="polite">
            <p className="score-says">{meta.narratives[tierFor(current.score)]}</p>
            <p>{meta.learn}</p>
          </div>
        </div>
        <ScoreRows scores={scores} selected={current.key} onSelect={setPicked} />
        <p className="chart-note">Model estimates for educational purposes only, not medical advice.</p>
      </section>

      {total > 0 && (
        <section className="chart-card">
          <h2>How sure the model is</h2>
          <p className="chart-lead">{confidenceFraming(result.skinType, result.confidence, result.probabilities).headline}</p>
          <TypeBars probabilities={result.probabilities} picked={result.skinType} />
        </section>
      )}
    </>
  );
}
