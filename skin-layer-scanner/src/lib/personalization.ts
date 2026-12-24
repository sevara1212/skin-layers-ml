import { REGIONS, REGION_MAP, type RegionId, type ShapeMap } from './regions';
import type { AttributeKey } from './fullFace';

/** Real measurements derived from the user's own face-mesh scan. */
export interface ZoneStats {
  /** Each zone's hull area as % of total mapped zone area. */
  share: Record<RegionId, number>;
  /** 1 = largest zone. */
  rank: Record<RegionId, number>;
  /** Forehead + nose share (%). */
  tzone: number;
  biggerCheek: 'left' | 'right' | null;
  cheekDiffPct: number;
}

function hullArea(pts: { x: number; y: number }[]): number {
  let area = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

export function computeZoneStats(shapes: ShapeMap): ZoneStats {
  const areas = {} as Record<RegionId, number>;
  let total = 0;
  for (const region of REGIONS) {
    const a = shapes[region.id].reduce((s, sh) => s + hullArea(sh.pts), 0);
    areas[region.id] = a;
    total += a;
  }
  const share = {} as Record<RegionId, number>;
  for (const region of REGIONS) share[region.id] = Math.round((areas[region.id] / total) * 100);
  const sorted = [...REGIONS].sort((a, b) => areas[b.id] - areas[a.id]);
  const rank = {} as Record<RegionId, number>;
  sorted.forEach((r, i) => (rank[r.id] = i + 1));
  const l = areas.leftCheek;
  const r = areas.rightCheek;
  const cheekDiffPct = Math.round((Math.abs(l - r) / ((l + r) / 2)) * 100);
  return {
    share,
    rank,
    tzone: share.forehead + share.nose,
    biggerCheek: l === r ? null : l > r ? 'left' : 'right',
    cheekDiffPct,
  };
}

/** "Why this matters to YOU", ties the lesson to this user's own zone map. */
export function personalNote(id: RegionId, s: ZoneStats): string {
  const share = s.share[id];
  const rank = s.rank[id];
  const ordinal = (n: number) => (n === 1 ? 'largest' : n === 2 ? 'second-largest' : `${n}th-largest`);
  switch (id) {
    case 'forehead':
      return `On your map, the forehead is your ${ordinal(rank)} zone, about ${share}% of the area we traced, so anything barrier-related here plays out across your single biggest surface. Your T-zone (forehead + nose) alone covers ${s.tzone}%.`;
    case 'nose':
      return `Your nose zone traced at just ${share}% of your mapped area, small, but it hosts your densest sebaceous glands, which is why it so often behaves differently from the skin beside it. With the forehead it forms a T-zone covering ${s.tzone}% of your map.`;
    case 'underEyes':
      return `The two under-eye patches are among the thinnest skin anywhere on your body, and they sit right beside your cheeks, which measured ${s.cheekDiffPct}% apart in size (${s.biggerCheek} side larger). Perfectly normal asymmetry, visible here first.`;
    case 'leftCheek':
    case 'rightCheek': {
      const other = id === 'leftCheek' ? 'right' : 'left';
      const asym = s.cheekDiffPct >= 8 ? `, about ${s.cheekDiffPct}% larger than your ${other} side, everyday asymmetry` : `, near-symmetric with your ${other} side (within ${s.cheekDiffPct}%)`;
      return `Your ${id === 'leftCheek' ? 'left' : 'right'} cheek traced ${share}% of your mapped area${asym}. Cheeks are your widest zone pair, changes here (redness, pores, breakouts) are usually what you notice in the mirror first.`;
    }
    case 'chin':
      return `Your chin zone makes up about ${share}% of your traced area, your ${ordinal(rank)} zone, yet it carries a disproportionate share of deep gland activity. Small zone, loud signals.`;
  }
}

/* ---------- telemetry + scan history (localStorage) ---------- */

export interface ScanRecord {
  id: string;
  date: number;
  seed: number;
  share: Record<RegionId, number>;
  profile: string[];
  /** Model scores; absent when the backend was offline, and on older scans. */
  attributes?: Record<AttributeKey, number>;
  skinType?: string;
}

export interface History {
  asked: Record<string, number>;
  terms: Record<string, number>;
  sessions: number;
  zonesTotal: number;
  reads: Record<string, number>;
  scans: ScanRecord[];
}

const KEY = 'sls-history-v1';

export function loadHistory(): History {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { asked: {}, terms: {}, sessions: 0, zonesTotal: 0, reads: {}, scans: [], ...JSON.parse(raw) };
  } catch {
    /* ignore corrupted storage */
  }
  return { asked: {}, terms: {}, sessions: 0, zonesTotal: 0, reads: {}, scans: [] };
}

export function saveHistory(h: History) {
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    /* storage unavailable, session-only */
  }
}

export function topAsked(h: History, n: number): { q: string; count: number }[] {
  return Object.entries(h.asked)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([q, count]) => ({ q, count }));
}

/* ---------- skin profile (from the tour's focus topics) ---------- */

const PROFILE_RULES: { label: string; words: string[] }[] = [
  { label: 'Combination / oily-prone', words: ['oil', 'sebum', 'congest', 'pore', 'filament', 't-zone'] },
  { label: 'Dryness-prone', words: ['dry', 'dehydrat', 'barrier', 'flak', 'tight'] },
  { label: 'Reactive / flush-prone', words: ['red', 'flush', 'react', 'rosacea', 'irrita'] },
  { label: 'Early-aging focus', words: ['line', 'crepi', 'collagen', 'elastin'] },
  { label: 'Breakout-prone', words: ['breakout', 'acne', 'spot', 'maskne', 'pimpl', 'blemish'] },
];

export function skinProfile(topicTexts: string[]): string[] {
  const blob = topicTexts.join(' ').toLowerCase();
  const scored = PROFILE_RULES.map((r) => ({
    label: r.label,
    hits: r.words.reduce((n, w) => n + (blob.includes(w) ? 1 : 0), 0),
  }))
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits);
  if (!scored.length) return ['Balanced / maintenance'];
  return scored.slice(0, 2).map((r) => r.label);
}

/** Find the follow-up a question belongs to (for the myth radar). */
export function mythForQuestion(q: string): { myth: string; zone: string } | null {
  for (const r of REGIONS) {
    const f = r.followUps.find((fu) => fu.q === q);
    if (f) return { myth: f.myth, zone: r.name };
  }
  return null;
}

/* ---------- badges (contained to the Report tab) ---------- */

export interface Badge {
  id: string;
  label: string;
  hint: string;
  have: number;
  need: number;
}

export function computeBadges(h: History): Badge[] {
  const myths = Object.keys(h.asked).length;
  const terms = Object.keys(h.terms).length;
  const articles = Object.keys(h.reads).length;
  return [
    { id: 'first-scan', label: 'First scan', hint: 'Complete your first zone scan', have: h.scans.length, need: 1 },
    { id: 'zone-tour', label: 'Zone tour', hint: 'Open six zone guides', have: h.zonesTotal, need: 6 },
    { id: 'myth-buster', label: 'Myth buster', hint: 'Test three skin myths', have: myths, need: 3 },
    { id: 'word-collector', label: 'Word collector', hint: 'Look up five glossary terms', have: terms, need: 5 },
    { id: 'reader', label: 'Reader', hint: 'Read three articles', have: articles, need: 3 },
    { id: 'regular', label: 'Regular', hint: 'Complete three scans', have: h.scans.length, need: 3 },
  ];
}

export { REGION_MAP };
