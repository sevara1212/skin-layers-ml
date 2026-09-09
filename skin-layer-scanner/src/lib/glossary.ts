/** Skincare glossary, terms are matched case-insensitively in insight text. */
export const GLOSSARY: Record<string, string> = {
  'hyaluronic acid':
    'A sugar-based molecule that binds up to 1,000× its weight in water. It hydrates rather than seals, apply it to damp skin and lock it in with a cream.',
  'salicylic acid':
    'An oil-soluble exfoliant (a BHA) that gets inside pores and clears oil and dead cells. The classic choice for blackheads and congestion.',
  bha: 'Beta-hydroxy acid, the family salicylic acid belongs to. Oil-soluble, so it exfoliates inside the pore rather than just on the surface.',
  niacinamide:
    'Vitamin B3. Calms redness, supports the barrier and moderates oil, one of the best-studied multitaskers in skincare.',
  centella:
    'Centella asiatica (“cica”), a calming botanical that supports skin repair and quiets reactive, stressed skin.',
  spf: 'Sun protection factor, how much UVB a sunscreen filters versus bare skin. Daily SPF prevents the majority of premature aging.',
  sebum: 'Your skin’s own oil, produced by sebaceous glands. It protects and waterproofs, trouble comes from too much, too little, or trapped sebum.',
  'sebaceous glands':
    'Microscopic oil factories attached to hair follicles. Densest on the nose, forehead and chin, the famous T-zone.',
  collagen:
    'The structural protein that keeps skin firm. Production slows with age and UV, most “anti-aging” care is really collagen defense.',
  elastin: 'The springy protein that lets skin snap back into place. Like collagen, it degrades with time and sun exposure.',
  peptide: 'Short chains of amino acids that signal skin to build repair proteins, including collagen.',
  retinal:
    'A vitamin A derivative (one step from prescription retinoic acid) that speeds cell turnover and builds collagen, stronger than retinol, gentler than tretinoin.',
  barrier:
    'The stratum corneum plus its lipids, a brick wall that keeps water in and irritants out. Much “sensitive skin” is really an irritated barrier.',
  'non-comedogenic':
    'Formulated to avoid clogging pores. The term isn’t strictly regulated, but it flags products made for acne-prone skin.',
  comedogenic: 'Likely to clog pores and trigger bumps. Heavier oils and some waxes are common culprits.',
  'post-inflammatory erythema':
    'The flat pink mark left after a spot heals, dilated capillaries, not a scar. It fades with time and sun protection.',
};

const TERM_RE = new RegExp(
  `\\b(${Object.keys(GLOSSARY)
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})\\b`,
  'gi',
);

export function lookupTerm(term: string): string | undefined {
  return GLOSSARY[term.toLowerCase()];
}

/** True if the string contains at least one glossary term (used to hint the UI). */
export function hasTerms(text: string): boolean {
  TERM_RE.lastIndex = 0;
  return TERM_RE.test(text);
}

export { TERM_RE };
