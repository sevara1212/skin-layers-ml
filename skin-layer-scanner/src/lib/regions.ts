export interface Pt {
  x: number;
  y: number;
}

export type RegionId =
  | 'forehead'
  | 'underEyes'
  | 'nose'
  | 'leftCheek'
  | 'rightCheek'
  | 'chin';

export interface AnalysisVariant {
  topic: string;
  commonality: 1 | 2 | 3 | 4 | 5;
  what: string;
  why: string;
  tip: string;
}

export interface FollowUp {
  q: string;
  a: string;
  /** The misconception this question usually carries. */
  myth: string;
}

/** Which anatomy element in the Skin 101 diagram this zone unlocks. */
export interface AnatomyLink {
  id: 'corneum' | 'epidermis' | 'dermis' | 'sebaceous' | 'capillaries' | 'follicle';
  label: string;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  color: string;
  rgb: [number, number, number];
  /**
   * One or more landmark-index groups per region. Each group is treated as a
   * point SET, the runtime polygon is its convex hull, so landmark order and
   * mesh adjacency never matter.
   */
  polys: number[][];
  /** How far the drawn/hit polygon grows from the hull (fills out thin sets). */
  expand: number;
  /** Label offsets as fractions of image width/height (from the region center). */
  chipOffsetX: number;
  chipOffsetY: number;
  /** Zone-level follow-up questions the AI can answer in the panel. */
  followUps: FollowUp[];
  /** Anatomy element unlocked in the Skin 101 diagram when this zone is explored. */
  anatomy: AnatomyLink;
  /** Short educational description of the area itself (no predictions). */
  about: string;
  /** Why this area behaves the way it does, general skin education. */
  education: string;
  variants: AnalysisVariant[];
}

/**
 * Region indices reference the canonical MediaPipe face-mesh landmarks.
 * Left/right are named as displayed in the photo (image-left = "Left").
 */
export const REGIONS: RegionDef[] = [
  {
    id: 'forehead',
    name: 'Forehead',
    color: '#7c9a72',
    rgb: [124, 154, 114],
    chipOffsetX: 0,
    chipOffsetY: -0.045,
    expand: 1.03,
    about: 'Your forehead has a lot of oil glands, so it’s usually one of the shiniest parts of your face.',
    education:
      'Oil, sweat and hair products collect along the hairline, and it’s easy to miss when you wash your face. Go all the way to the edges, and be gentle about it. Scrubbing harder won’t clear it any faster.',
    followUps: [
      {
        q: 'Can skin be oily and flaky?',
        a: 'Yes, and it’s common on the forehead. Oil and water are separate things, so your skin can make plenty of sebum and still be short of water. Try a light, water-based moisturizer, because heavy creams can clog pores here.',
        myth: 'Oily skin can’t be dehydrated',
      },
      {
        q: 'Do forehead lines mean my skin is aging badly?',
        a: 'No. They come from moving your eyebrows, which you do all day. Sun makes them set in earlier, so sunscreen does more to prevent them than any anti-wrinkle cream.',
        myth: 'Lines mean your skin is aging badly',
      },
      {
        q: 'Is it sweat or oil?',
        a: 'If it dries off by itself, it was mostly sweat. If it’s still there an hour later, it’s oil. Water will rinse off sweat, but you need a cleanser for sebum.',
        myth: 'Shine after a workout means oily skin',
      },
    ],
    anatomy: { id: 'corneum', label: 'Stratum corneum' },
    polys: [
      [10, 109, 67, 103, 54, 21, 52, 65, 105, 107, 9, 336, 296, 334, 293, 300, 332, 338],
    ],
    variants: [
      {
        topic: 'The skin barrier & dryness',
        commonality: 3,
        what: 'The forehead is a study in contradictions: rich in oil glands, yet prone to tightness and flaking near the temples. That tight feeling is usually a weakened moisture barrier, water escaping faster than it can be replaced, not a lack of oil.',
        why: 'Because this zone is constantly exposed, sun, wind, indoor heating, its barrier lipids get disrupted first, and dead cells accumulate faster than they shed.',
        tip: 'Layer a hyaluronic acid serum onto damp skin, then seal it with a light moisturizer to trap that water in.',
      },
      {
        topic: 'Congestion along the hairline',
        commonality: 3,
        what: 'Hairline breakouts are a classic case of follicle congestion: oil, sweat and product residue pooling exactly where skin meets hair. The bumps tend to be small, even, and clustered along the border.',
        why: 'Conditioner, dry shampoo and SPF that migrate into the hairline mix with sebum inside the follicle, the pore opening gets plugged and a small bump forms.',
        tip: 'Double-cleanse on heavy-SPF days, and wash your hairline last, after your conditioner has been fully rinsed.',
      },
      {
        topic: 'Expression lines 101',
        commonality: 2,
        what: 'Horizontal forehead lines are created by the frontalis muscle lifting your brows thousands of times a day. Young skin snaps back flat; with time and sun, the creases start resting visibly.',
        why: 'Repetitive motion plus slowing collagen renewal leaves lines that linger. UV exposure accelerates this by breaking down the collagen scaffold beneath the skin.',
        tip: 'Daily SPF is genuinely the most evidence-backed way to slow line formation, UV damage drives most premature aging.',
      },
    ],
  },
  {
    id: 'underEyes',
    name: 'Under-Eyes',
    color: '#c99a94',
    rgb: [201, 154, 148],
    chipOffsetX: 0,
    chipOffsetY: -0.025,
    expand: 1.07,
    about: 'The skin under your eyes is the thinnest on your face and makes hardly any oil.',
    education:
      'Because it’s so thin, you can see what’s underneath, like blood vessels and puffiness. Sleep usually helps more than cream does. Something cold, or a product with caffeine, can bring the swelling down for a few hours.',
    followUps: [
      {
        q: 'Can I get rid of dark circles?',
        a: 'It depends what’s causing them. Blue or purple ones can improve with sleep, caffeine and treating allergies. Brown ones are pigment and fade slowly with things like vitamin C. If it’s a shadow from the shape of your eye socket, concealer is the easy answer.',
        myth: 'The right cream removes dark circles',
      },
      {
        q: 'Why do my eyes puff up after crying?',
        a: 'Tears are less salty than the fluid in your skin, so some of that water gets pulled into the tissue around your eyes. It drains by itself in a few hours.',
        myth: 'Puffy eyes mean something is wrong',
      },
      {
        q: 'Do I need an eye cream?',
        a: 'Usually not. If your face moisturizer doesn’t sting there, use that. An eye cream makes sense if you want something like retinal or peptides in a strength that’s safe for thin skin.',
        myth: 'You need a special eye cream',
      },
    ],
    anatomy: { id: 'dermis', label: 'Dermis' },
    polys: [
      [33, 7, 163, 144, 145, 153, 154, 155, 133, 233, 232, 231, 228, 229, 230],
      [263, 249, 390, 373, 374, 380, 381, 382, 362, 453, 452, 451, 448, 449, 450],
    ],
    variants: [
      {
        topic: 'Puffiness & fluid dynamics',
        commonality: 2,
        what: 'Under-eye puffiness is usually temporary fluid pooling in the thin, loose tissue around the eye, which is why it looks worse some mornings and better by afternoon. It’s fluid dynamics, not fat or sag.',
        why: 'Lying flat overnight, salty dinners, allergies and even crying let fluid seep into this tissue; gravity drains it as the day goes on.',
        tip: 'A cool compress for a minute, slightly more pillow height, and less late-night salt usually calm things down.',
      },
      {
        topic: 'Why dark circles look blue',
        commonality: 3,
        what: 'Vascular dark circles are the shadow-play of shallow blood vessels showing through remarkably thin skin, the skin here is among the thinnest anywhere on your body.',
        why: 'When circulation slows or vessels dilate, tiredness, allergies, a cold, pooled blood inside them reads bluish-purple through the skin surface.',
        tip: 'Caffeine-based eye serums constrict those vessels short-term; sleep and allergy management address the root cause.',
      },
      {
        topic: 'Crepiness & collagen',
        commonality: 2,
        what: 'Fine, crepey texture under the eyes is an early sign of collagen and elastin thinning in structurally delicate skin. It shows up first here because there’s so little cushion to begin with.',
        why: 'This skin has barely any oil glands, so it is almost always a little dry, and dryness exaggerates every micro-fold when you smile.',
        tip: 'A peptide or retinal eye cream applied with the ring finger (the lightest pressure you have) supports this skin over months.',
      },
    ],
  },
  {
    id: 'nose',
    name: 'Nose',
    color: '#5f7d63',
    rgb: [95, 125, 99],
    chipOffsetX: 0,
    chipOffsetY: 0.055,
    expand: 1.12,
    about: 'Your nose has some of the largest oil glands on your face, which is why the pores are easy to see.',
    education:
      'The little grey dots are usually sebum, and they’re normal. Scrubbing won’t make pores smaller. Try not to pick at them either, because it can leave dark marks that last much longer than the spot did, especially on deeper skin tones.',
    followUps: [
      {
        q: 'Should I use pore strips?',
        a: 'You can now and then, but the pores fill up again in a few days. Salicylic acid takes longer and works better, and it won’t pull at your skin.',
        myth: 'Pore strips shrink pores',
      },
      {
        q: 'Why is my nose oily when my cheeks are dry?',
        a: 'There are a lot more oil glands on your nose. It’s called combination skin and loads of people have it. Use something light on your nose and something richer on your cheeks.',
        myth: 'Oily nose and dry cheeks is abnormal',
      },
      {
        q: 'What makes pores smaller?',
        a: 'Nothing does it for good, because the size is mostly genetic. Salicylic acid keeps them clear so they show less, and sunscreen and retinoids help the skin around them stay firm.',
        myth: 'Pores can be permanently shrunk',
      },
    ],
    anatomy: { id: 'sebaceous', label: 'Sebaceous gland' },
    polys: [
      [168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 98, 327, 326],
    ],
    variants: [
      {
        topic: 'Sebaceous filaments, explained',
        commonality: 4,
        what: 'Those pinpoint dots on the nose are usually sebaceous filaments, normal, structured oil channels, not blackheads and not dirt. Everyone has them; they just vary in visibility.',
        why: 'The nose concentrates the largest sebaceous glands on the face. When oil at the pore opening meets air, it oxidizes and turns the filament gray.',
        tip: 'A salicylic acid (BHA) toner softens their look over weeks, squeezing only stretches the pore and invites more.',
      },
      {
        topic: 'The T-zone oil story',
        commonality: 4,
        what: 'The nose is the greasy epicenter of the T-zone because gland density here dwarfs the cheeks. Shine returning a few hours after cleansing is normal sebum economics, not a flaw.',
        why: 'Sebum output is set mostly by genetics and hormones. Stripping the skin with harsh cleansers backfires, it triggers rebound shine by afternoon.',
        tip: 'Blot during the day and cleanse gently; over-washing is the classic trap that makes oil worse.',
      },
      {
        topic: 'Nostril-wall irritation',
        commonality: 2,
        what: 'Redness flanking the nostrils is usually mechanical rather than allergic: wiping, blowing, or dry air chafing a high-traffic crease that flexes constantly.',
        why: 'The skin folds here move every time you talk or breathe, and get rubbed with tissue, wearing down the barrier exactly where it’s thinnest.',
        tip: 'Dab a little barrier cream around the nose after blowing it, and choose soft tissues.',
      },
    ],
  },
  {
    id: 'leftCheek',
    name: 'Left Cheek',
    color: '#d8a7a4',
    rgb: [216, 167, 164],
    chipOffsetX: -0.022,
    chipOffsetY: 0.018,
    expand: 1.04,
    about: 'Your cheeks have fewer oil glands than your nose and forehead, so they dry out faster.',
    education:
      'Redness and dryness often show up here first, usually after cold weather, rubbing from a mask or pillow, or a day without sunscreen. If you only do one thing for your cheeks, wear SPF.',
    followUps: [
      {
        q: 'Why do I blush?',
        a: 'Adrenaline makes the small blood vessels in your face open up, and it happens in seconds. You can’t control it and it’s completely normal.',
        myth: 'Blushing is a flaw to fix',
      },
      {
        q: 'Is my redness rosacea?',
        a: 'Going red now and then is normal. It’s more likely to be rosacea if the redness doesn’t fully fade, you can see small vessels, you get bumps, or heat and spicy food set it off. A dermatologist can tell you for sure.',
        myth: 'Any redness is rosacea',
      },
      {
        q: 'Why do my pores look huge in some mirrors?',
        a: 'It’s the light. When it comes from the side, every pore gets a tiny shadow. Nobody’s skin looks good in a magnifying mirror under a bathroom spotlight.',
        myth: 'Pores look the same in every mirror',
      },
    ],
    anatomy: { id: 'capillaries', label: 'Capillaries' },
    polys: [
      [234, 93, 132, 172, 136, 205, 204, 203, 120, 119, 118, 101, 50, 228, 229, 230],
    ],
    variants: [
      {
        topic: 'Cheek redness & the barrier',
        commonality: 2,
        what: 'Diffuse cheek redness is most often reactive flushing, surface capillaries answering heat, spice, emotion or product. It’s the skin’s normal plumbing showing through.',
        why: 'Cheek skin sits over lots of superficial vessels; when the moisture barrier is irritated, each flush lingers a little longer before fading.',
        tip: 'Introduce one new active at a time, and look for centella or niacinamide, both are known for calming reactive skin.',
      },
      {
        topic: 'Pore size & sebum math',
        commonality: 3,
        what: 'Visible pores on the cheeks are simply the openings of healthy oil glands. They look bigger when oil oxidizes at the surface and casts a shadow, size itself barely changes.',
        why: 'Pore diameter is largely genetic, but oil flow, dead-cell buildup, and the gradual loss of skin firmness with age all make the openings more noticeable.',
        tip: 'A BHA exfoliant 2–3 nights a week keeps openings clear; sunscreen prevents the collagen loss that stretches them.',
      },
      {
        topic: 'The maskne phenomenon',
        commonality: 2,
        what: 'Cheek breakouts in a mask-shaped band are a textbook friction-plus-occlusion story, dermatologists saw this pattern everywhere during masking years.',
        why: 'Trapped breath creates a humid micro-climate while the mask edge rubs, pressing bacteria and oil into the follicles along the exact contact line.',
        tip: 'A clean cotton mask, a non-comedogenic moisturizer as friction armor, and salicylic spot care for existing bumps.',
      },
    ],
  },
  {
    id: 'rightCheek',
    name: 'Right Cheek',
    color: '#9db48f',
    rgb: [157, 180, 143],
    chipOffsetX: 0.022,
    chipOffsetY: 0.018,
    expand: 1.04,
    about: 'Your cheeks have fewer oil glands than your nose and forehead, so they dry out faster.',
    education:
      'Your two cheeks won’t always match. The side you sleep on, the side you hold your phone to and the side that gets more sun can all make a difference. If only one side is acting up, think about what touches it.',
    followUps: [
      {
        q: 'Why do I blush?',
        a: 'Adrenaline makes the small blood vessels in your face open up, and it happens in seconds. You can’t control it and it’s completely normal.',
        myth: 'Blushing is a flaw to fix',
      },
      {
        q: 'Is my redness rosacea?',
        a: 'Going red now and then is normal. It’s more likely to be rosacea if the redness doesn’t fully fade, you can see small vessels, you get bumps, or heat and spicy food set it off. A dermatologist can tell you for sure.',
        myth: 'Any redness is rosacea',
      },
      {
        q: 'Why do my pores look huge in some mirrors?',
        a: 'It’s the light. When it comes from the side, every pore gets a tiny shadow. Nobody’s skin looks good in a magnifying mirror under a bathroom spotlight.',
        myth: 'Pores look the same in every mirror',
      },
    ],
    anatomy: { id: 'epidermis', label: 'Epidermis' },
    polys: [
      [454, 323, 361, 397, 365, 425, 424, 423, 349, 348, 347, 330, 280, 448, 449, 450],
    ],
    variants: [
      {
        topic: 'Cheek redness & the barrier',
        commonality: 2,
        what: 'Diffuse cheek redness is most often reactive flushing, surface capillaries answering heat, spice, emotion or product. It’s the skin’s normal plumbing showing through.',
        why: 'Cheek skin sits over lots of superficial vessels; when the moisture barrier is irritated, each flush lingers a little longer before fading.',
        tip: 'Introduce one new active at a time, and look for centella or niacinamide, both are known for calming reactive skin.',
      },
      {
        topic: 'Pore size & sebum math',
        commonality: 3,
        what: 'Visible pores on the cheeks are simply the openings of healthy oil glands. They look bigger when oil oxidizes at the surface and casts a shadow, size itself barely changes.',
        why: 'Pore diameter is largely genetic, but oil flow, dead-cell buildup, and the gradual loss of skin firmness with age all make the openings more noticeable.',
        tip: 'A BHA exfoliant 2–3 nights a week keeps openings clear; sunscreen prevents the collagen loss that stretches them.',
      },
      {
        topic: 'The maskne phenomenon',
        commonality: 2,
        what: 'Cheek breakouts in a mask-shaped band are a textbook friction-plus-occlusion story, dermatologists saw this pattern everywhere during masking years.',
        why: 'Trapped breath creates a humid micro-climate while the mask edge rubs, pressing bacteria and oil into the follicles along the exact contact line.',
        tip: 'A clean cotton mask, a non-comedogenic moisturizer as friction armor, and salicylic spot care for existing bumps.',
      },
    ],
  },
  {
    id: 'chin',
    name: 'Chin',
    color: '#a5948c',
    rgb: [165, 148, 140],
    chipOffsetX: 0,
    chipOffsetY: 0.035,
    expand: 1.02,
    about: 'Your chin has plenty of oil glands and reacts to hormones, so it’s a common place to break out.',
    education:
      'If you get spots here at about the same time each month, hormones are a likely cause, and changing your cleanser won’t do much. Be gentle with it, and avoid thick balms because they can clog the area.',
    followUps: [
      {
        q: 'Are chin spots always hormonal?',
        a: 'Not always. If they come back around the same time each month, probably. A mask, a chin strap, leaning on your hand or a heavy product can cause them too. Write down when they show up for two months and you’ll likely see which it is.',
        myth: 'Every chin breakout is hormonal',
      },
      {
        q: 'Can toothpaste cause spots?',
        a: 'It can for some people, usually around the corners of the mouth and on the chin. If that’s where yours are, try a different toothpaste for a month and see.',
        myth: 'Toothpaste can’t affect skin',
      },
      {
        q: 'How long do pink marks last?',
        a: 'Usually a few weeks to a few months. They’re widened blood vessels and they aren’t scars. Wear sunscreen and don’t pick, because picking starts the whole thing again.',
        myth: 'Pink marks are permanent scars',
      },
    ],
    anatomy: { id: 'follicle', label: 'Hair follicle' },
    polys: [
      [61, 91, 181, 84, 17, 314, 405, 321, 375, 291, 270, 269, 397, 365, 379, 378, 400, 377, 152, 148, 176, 150, 149, 136, 172],
    ],
    variants: [
      {
        topic: 'Hormonal mapping',
        commonality: 3,
        what: 'Deep, tender spots along the jaw edge of the chin track the menstrual cycle’s hormone swings, this zone is famously hormone-sensitive territory.',
        why: 'Androgen peaks ramp up sebum production right where oil glands are densest along the jaw. The plug forms deeper in the skin, hence the ache.',
        tip: 'Track flares against your cycle for two months, that log is gold at a dermatologist visit.',
      },
      {
        topic: 'Post-inflammatory marks',
        commonality: 3,
        what: 'Those pink shadows left behind by healed spots are post-inflammatory erythema, dilated capillaries under new skin, not scars. They fade; scars don’t.',
        why: 'Inflammation widens tiny vessels, and they shrink back slowly. UV light keeps the pigment-switch on, prolonging the show.',
        tip: 'Consistent SPF fades these months faster. Be patient, they are genuinely temporary.',
      },
      {
        topic: 'Dehydration creases',
        commonality: 2,
        what: 'Short horizontal chin creases that vanish after you moisturize are dehydration lines, not age lines. It’s a hydration accounting problem, not a collagen one.',
        why: 'The chin moves constantly, talking, chewing, expression, and its barrier takes the brunt of cleanser and water runoff down the face.',
        tip: 'Swap a foaming cleanser for a cream one for two weeks and watch those lines soften.',
      },
    ],
  },
];

export const REGION_MAP = REGIONS.reduce((acc, r) => {
  acc[r.id] = r;
  return acc;
}, {} as Record<RegionId, RegionDef>);

/** Small / specific regions first so they win boundary overlaps. */
export const HIT_ORDER: RegionId[] = ['underEyes', 'nose', 'chin', 'leftCheek', 'rightCheek', 'forehead'];

export const COMMON_LABELS: Record<number, string> = {
  1: 'Uncommon',
  2: 'Occasional',
  3: 'Common',
  4: 'Very common',
  5: 'Near-universal',
};

export interface Shape {
  pts: Pt[];
  hitPts: Pt[];
  centroid: Pt;
}

export type ShapeMap = Record<RegionId, Shape[]>;

export function rgba(rgb: [number, number, number], a: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
}

/** Andrew's monotone chain; returns hull points counter-clockwise. */
function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

function polygonCentroid(pts: Pt[]): Pt {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const cross = a.x * b.y - b.x * a.y;
    area += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area) < 1e-6) {
    const sx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const sy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    return { x: sx, y: sy };
  }
  area *= 0.5;
  return { x: cx / (6 * area), y: cy / (6 * area) };
}

function polygonArea(pts: Pt[]): number {
  let area = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

export function buildShapes(landmarks: { x: number; y: number }[], w: number, h: number): ShapeMap {
  const shapes = {} as ShapeMap;
  for (const region of REGIONS) {
    shapes[region.id] = region.polys.map((indices) => {
      const raw = indices.map((i) => ({ x: landmarks[i].x * w, y: landmarks[i].y * h }));
      const hull = convexHull(raw);
      const centroid = polygonCentroid(hull);
      return { pts: hull, hitPts: expandPoints(hull, centroid, region.expand), centroid };
    });
  }
  return shapes;
}

/** Area-weighted center across a region's polygons, used to place the label chip. */
export function regionCenter(shapes: Shape[]): Pt {
  let totalW = 0;
  let x = 0;
  let y = 0;
  for (const s of shapes) {
    const w = polygonArea(s.pts) || 1;
    totalW += w;
    x += s.centroid.x * w;
    y += s.centroid.y * w;
  }
  return { x: x / totalW, y: y / totalW };
}

export function pointInPolygon(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function hitTest(shapes: ShapeMap, p: Pt): RegionId | null {
  for (const id of HIT_ORDER) {
    for (const s of shapes[id]) {
      if (pointInPolygon(p, s.hitPts)) return id;
    }
  }
  return null;
}

export function expandPoints(pts: Pt[], c: Pt, k: number): Pt[] {
  return pts.map((p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }));
}

/** Smooth closed path through polygon points (quadratics through edge midpoints). */
export function traceSmoothPath(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  const n = pts.length;
  if (n < 3) return;
  const midX = (i: number, j: number) => (pts[i].x + pts[j].x) / 2;
  const midY = (i: number, j: number) => (pts[i].y + pts[j].y) / 2;
  ctx.moveTo(midX(n - 1, 0), midY(n - 1, 0));
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX(i, next), midY(i, next));
  }
  ctx.closePath();
}

export function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
