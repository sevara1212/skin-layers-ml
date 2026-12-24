import type { ReactNode } from 'react';

/** A full-width field of colour with an uneven, cut-paper top edge. */
export default function Field({ color, light, flip, children }: { color: string; light?: boolean; flip?: boolean; children: ReactNode }) {
  return (
    <section className={`field ${light ? 'light' : ''}`} style={{ backgroundColor: color }}>
      <svg viewBox="0 0 1200 40" preserveAspectRatio="none" fill={color} aria-hidden>
        <path d={flip ? 'M0 40V22C190 2 330 34 560 24S960 0 1200 18V40Z' : 'M0 40V14C160 34 380 4 620 12S1010 38 1200 20V40Z'} />
      </svg>
      {children}
    </section>
  );
}
