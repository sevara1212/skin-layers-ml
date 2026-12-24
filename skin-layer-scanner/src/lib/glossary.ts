/** Skincare glossary, terms are matched case-insensitively in insight text. */
export const GLOSSARY: Record<string, string> = {
  'hyaluronic acid': 'Holds on to water, so it makes skin feel less dry. Put it on damp skin and use a cream on top.',
  'salicylic acid': 'An acid that dissolves in oil, so it can clean inside your pores. Good for blackheads.',
  bha: 'Short for beta hydroxy acid. In skincare that nearly always means salicylic acid.',
  niacinamide: 'Vitamin B3. It calms redness, helps your skin barrier and can cut down oil.',
  centella: 'A plant extract, also sold as “cica”, that’s used to calm irritated skin.',
  spf: 'How well a sunscreen protects you from the rays that burn. Wear it every day, even when it’s cloudy.',
  sebum: 'The oil your skin makes. You need some of it to keep your skin from drying out.',
  'sebaceous glands': 'The tiny glands that make your skin’s oil. You have the most on your nose, forehead and chin.',
  collagen: 'The protein that keeps skin firm. You make less of it as you get older, and sun breaks it down.',
  elastin: 'The protein that lets skin spring back when you stretch it.',
  peptide: 'A short chain of amino acids. Some are added to creams to help skin make collagen.',
  retinal: 'A form of vitamin A, a bit stronger than retinol and milder than prescription tretinoin.',
  barrier: 'The outer layer of your skin and the fats that hold it together. It keeps water in and irritating things out.',
  'non-comedogenic': 'Made so it’s less likely to clog your pores. There’s no strict test behind the word, though.',
  comedogenic: 'Likely to clog your pores. Some heavy oils and waxes are.',
  'post-inflammatory erythema': 'The pink mark a spot leaves behind. It isn’t a scar and it does fade.',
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
