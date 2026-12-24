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
    learn: 'Breakouts start in the dermis, where your oil glands are.',
    narratives: {
      low: 'Your skin looks clear, with few or no spots.',
      mild: 'A spot here and there. A simple, regular routine usually takes care of it.',
      elevated: 'You probably have some active spots. Stay gentle, because harsh products tend to make it worse.',
      high: 'This looks like a lot of inflammation. It’s worth seeing a dermatologist, who can do more than a product from the shop.',
    },
  },
  {
    key: 'excessive_oil',
    label: 'Oiliness',
    short: 'Oil',
    learn: 'Your forehead and nose make the most oil.',
    narratives: {
      low: 'Your oil looks balanced.',
      mild: 'A bit of shine on your forehead and nose by midday, which is normal.',
      elevated: 'You’re on the oily side. A gel moisturizer and a clay mask now and then should help.',
      high: 'Your skin looks very oily. Keep moisturizing anyway, since drying it out just irritates it.',
    },
  },
  {
    key: 'redness',
    label: 'Redness',
    short: 'Redness',
    learn: 'Redness shows up most on your cheeks and around your nose.',
    narratives: {
      low: 'Your skin tone looks even.',
      mild: 'Slightly pink in places. Often that’s just the weather.',
      elevated: 'You can see some redness, probably on your cheeks and nose.',
      high: 'There’s quite a lot of redness. Use fragrance-free products, and see a dermatologist if it doesn’t go away.',
    },
  },
  {
    key: 'dark_circles',
    label: 'Under-eyes',
    short: 'Under-eyes',
    learn: 'The skin under your eyes is the thinnest on your face, so everything shows through.',
    narratives: {
      low: 'Your under-eyes look rested.',
      mild: 'A little dark under the eyes. Could be sleep, could be too much screen time.',
      elevated: 'You’ve got noticeable dark circles.',
      high: 'Your dark circles are quite strong. Sleep and allergy treatment often help more than eye cream.',
    },
  },
  {
    key: 'dehydration',
    label: 'Dehydration',
    short: 'Dehydration',
    learn: 'Your top layer of skin is what holds water in.',
    narratives: {
      low: 'Your skin looks well hydrated.',
      mild: 'Your skin may feel a little tight. A humidifier at night can help.',
      elevated: 'Your skin looks short of water. Try a hydrating serum under your moisturizer.',
      high: 'Your skin looks very dry. Use a cream with ceramides and go easy on cleansers for a while.',
    },
  },
];

/** Zone-by-zone interpretation layer: the models are whole-face, so each zone
 * references the real attribute it is most associated with. No per-zone
 * numbers are invented; the score shown is the model's overall estimate. */
export const ZONE_INTERPRETATIONS: Record<string, { attribute: AttributeKey; text: string }> = {
  forehead: {
    attribute: 'excessive_oil',
    text: 'If you’re oily, you’ll usually notice it on your forehead first.',
  },
  nose: {
    attribute: 'excessive_oil',
    text: 'Your nose makes more oil than almost anywhere else on your face.',
  },
  underEyes: {
    attribute: 'dark_circles',
    text: 'This is where tiredness and allergies tend to show.',
  },
  leftCheek: {
    attribute: 'redness',
    text: 'Redness often shows on the cheeks first.',
  },
  rightCheek: {
    attribute: 'redness',
    text: 'One cheek can be redder than the other, and that’s normal.',
  },
  chin: {
    attribute: 'acne_severity',
    text: 'A lot of people break out here before anywhere else.',
  },
};

/** Short explanation under the verdict, built only from real predictions. */
export function scanExplanation(attributes: FullFaceResult['attributes']): string {
  const ranked = ATTRIBUTES.map((a) => ({ label: a.label, score: attributes[a.key] ?? 0 })).sort(
    (x, y) => y.score - x.score,
  );
  const top = ranked[0];
  const second = ranked[1];
  if (!top || top.score < 1.5) {
    return 'All five of your scores are low, so there’s nothing here that stands out.';
  }
  if (second && second.score >= 1.5) {
    return `Your highest score is ${top.label.toLowerCase()}, at ${top.score.toFixed(2)} out of 5. Next is ${second.label.toLowerCase()}, at ${second.score.toFixed(2)}.`;
  }
  return `Your highest score is ${top.label.toLowerCase()}, at ${top.score.toFixed(2)} out of 5. The others are all low.`;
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
      headline: `The model is fairly sure you have ${skinType} skin.`,
      note: `${pct}% model confidence.`,
    };
  }
  if (confidence >= 0.5) {
    return {
      headline: `Most likely ${skinType}, but it could also be ${second}.`,
      note: `${pct}% confidence, ${second} close behind.`,
    };
  }
  return {
    headline: `It’s a close call between ${skinType} and ${second}.`,
    note: 'Watch your t-zone through the day: shine there by afternoon usually points to combination.',
  };
}
