/** Full-face ML reading: types, narrative copy, and confidence framing. */

export type AttributeKey = 'acne_severity' | 'excessive_oil' | 'redness' | 'dark_circles' | 'dehydration';

export interface FullFaceResult {
  scanId: number;
  skinType: string;
  confidence: number;
  probabilities: Record<'combination' | 'dry' | 'normal' | 'oily', number>;
  attributes: Record<AttributeKey, number>;
}

export type Tier = 'low' | 'mild' | 'elevated' | 'high';

/** Analysis is whole-face, so a zone tap on the photo navigates to the
 * attribute that zone is most associated with rather than its own reading. */
export const ZONE_TO_ATTRIBUTE: Record<string, AttributeKey> = {
  forehead: 'excessive_oil',
  nose: 'excessive_oil',
  leftCheek: 'redness',
  rightCheek: 'redness',
  chin: 'acne_severity',
  underEyes: 'dark_circles',
};

export function tierFor(score: number): Tier {
  if (score < 1.5) return 'low';
  if (score < 2.5) return 'mild';
  if (score < 3.5) return 'elevated';
  return 'high';
}

export const TIER_COLORS: Record<Tier, string> = {
  low: '#7c9a72',
  mild: '#9db48f',
  elevated: '#c99a94',
  high: '#b0736b',
};

interface AttributeMeta {
  key: AttributeKey;
  label: string;
  short: string;
  learn: string;
  narratives: Record<Tier, string>;
}

export const ATTRIBUTES: AttributeMeta[] = [
  {
    key: 'acne_severity',
    label: 'Breakouts',
    short: 'Breakouts',
    learn: 'Breakouts begin in the dermis, where oil glands root.',
    narratives: {
      low: 'Clear skin with little to no visible breakouts.',
      mild: 'Occasional blemishes, the kind a consistent routine usually settles.',
      elevated: 'Active breakouts are likely; gentle beats aggressive here.',
      high: 'Significant inflammation; a dermatologist will do more than any product.',
    },
  },
  {
    key: 'excessive_oil',
    label: 'Oiliness',
    short: 'Oil',
    learn: 'Oil flow runs highest across the forehead and nose.',
    narratives: {
      low: 'Balanced oil production; your barrier is likely holding water well.',
      mild: 'Slight shine in the t-zone by midday, which is normal for most skin.',
      elevated: 'Noticeable oiliness; clay masks and gel moisturizers help without stripping.',
      high: 'Persistent shine and probable congestion; hydration still matters more than drying products.',
    },
  },
  {
    key: 'redness',
    label: 'Redness',
    short: 'Redness',
    learn: 'Redness shows most in the cheeks and nose, where skin is thinnest.',
    narratives: {
      low: 'Even tone with minimal visible redness.',
      mild: 'A little flushing, often just weather or temperature.',
      elevated: 'Visible redness, likely in the cheeks and nose where skin is thinnest.',
      high: 'Strong redness patterns; fragrance-free, barrier-first products are the safest bet.',
    },
  },
  {
    key: 'dark_circles',
    label: 'Under-eyes',
    short: 'Under-eyes',
    learn: 'The under-eye skin is the thinnest on your face, so it shows everything.',
    narratives: {
      low: 'Well-rested looking under-eyes.',
      mild: 'Slight shadowing, often sleep or screen related.',
      elevated: 'Noticeable dark circles; this skin is the thinnest on your face.',
      high: 'Pronounced dark circles; sleep and hydration move this more than any cream.',
    },
  },
  {
    key: 'dehydration',
    label: 'Dehydration',
    short: 'Dehydration',
    learn: 'Hydration lives in the stratum corneum, the barrier\'s top rows.',
    narratives: {
      low: 'Well hydrated surface; cells are holding water as they should.',
      mild: 'Mild tightness possible; a humidifier at night helps more than most expect.',
      elevated: 'A dehydrated surface; layer a hydrating serum under your moisturizer.',
      high: 'Significant dryness; the barrier\'s lipid glue needs rebuilding with ceramides.',
    },
  },
];

/** Zone-by-zone interpretation layer: the models are whole-face, so each zone
 * references the real attribute it is most associated with. No per-zone
 * numbers are invented; the score shown is the model's overall estimate. */
export const ZONE_INTERPRETATIONS: Record<string, { attribute: AttributeKey; text: string }> = {
  forehead: {
    attribute: 'excessive_oil',
    text: 'Your overall oiliness score may be more noticeable through the T-zone.',
  },
  nose: {
    attribute: 'excessive_oil',
    text: 'The T-zone commonly shows more visible sebum.',
  },
  underEyes: {
    attribute: 'dark_circles',
    text: 'Your dark-circle score suggests this is an area worth paying attention to.',
  },
  leftCheek: {
    attribute: 'redness',
    text: 'Cheeks often show redness first; your redness score puts this in context.',
  },
  rightCheek: {
    attribute: 'redness',
    text: 'Redness tends to sit unevenly across the cheeks.',
  },
  chin: {
    attribute: 'acne_severity',
    text: 'Breakouts often land on the chin first; your breakout score says how much to watch it.',
  },
};

/** Short explanation under the verdict, built only from real predictions. */
export function scanExplanation(result: FullFaceResult): string {
  const ranked = ATTRIBUTES.map((a) => ({ label: a.label, score: result.attributes[a.key] ?? 0 })).sort(
    (x, y) => y.score - x.score,
  );
  const top = ranked[0];
  const second = ranked[1];
  if (!top || top.score < 1.5) {
    return 'Your scores sit on the calmer end of the scale across the board.';
  }
  if (second && second.score >= 1.5) {
    return `${top.label} is your most notable reading at ${top.score.toFixed(2)} of 5, with ${second.label.toLowerCase()} close behind at ${second.score.toFixed(2)}.`;
  }
  return `${top.label} stands out at ${top.score.toFixed(2)} of 5; the rest of your readings sit lower.`;
}

/** Honest framing: high confidence is stated plainly, low confidence becomes
 * nuance ("could be X or Y") instead of being hidden. */
export function confidenceFraming(
  skinType: string,
  confidence: number,
  probabilities: FullFaceResult['probabilities'],
): { headline: string; note: string } {
  const ranked = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
  const second = ranked.find(([name]) => name !== skinType)?.[0] ?? '';
  const pct = Math.round(confidence * 100);

  if (confidence >= 0.75) {
    return {
      headline: `This reads clearly as ${skinType} skin.`,
      note: `${pct}% model confidence.`,
    };
  }
  if (confidence >= 0.5) {
    return {
      headline: `This reads most like ${skinType} skin, with some ${second} traits.`,
      note: `${pct}% confidence, ${second} close behind.`,
    };
  }
  return {
    headline: `This could be ${skinType} or ${second} skin.`,
    note: 'Watch your t-zone through the day: shine there by afternoon usually points to combination.',
  };
}
