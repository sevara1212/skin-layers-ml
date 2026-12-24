/** The Home scroll story: one camera and one magnifying glass, both driven by
 * scroll position. Pictures are five layers cut from the hero photos
 * (public/story); everything between two scenes is real movement. */

/** Where things sit in the source pictures, in their own pixels. */
const FACE = { w: 1920, h: 1080 };
const CLOSE = { x: 294.48, y: 465.76, k: 0.4785 }; // close-up photo, placed on the face photo
const GLASS = { w: 880, h: 1048, cx: 574, cy: 313, rx: 262, ry: 277 };
const COLUMN = { w: 500, h: 724 };
const CHEEK: [number, number] = [780, 626];

export const LAYER_NAMES = ['face', 'close', 'glass', 'surface', 'column'] as const;
export type StoryImages = Partial<Record<(typeof LAYER_NAMES)[number], HTMLImageElement>>;

interface Shot {
  zoom: number;
  /** point of the face photo, and where on screen it sits (0 to 1) */
  focus: [number, number];
  at: [number, number];
  glass: [number, number];
  /** glass opening, as a share of the short side of the screen */
  size: number;
  tilt: number;
  /** row of the skin column at the middle of the glass */
  depth: number;
  dark: number;
}

const MID: [number, number] = [960, 540];

const WIDE: Shot[] = [
  { zoom: 1.02, focus: MID, at: [0.68, 0.5], glass: [0.34, 1.75], size: 0.5, tilt: -0.5, depth: -330, dark: 0 },
  { zoom: 1.7, focus: CHEEK, at: [0.68, 0.48], glass: [0.68, 0.44], size: 0.52, tilt: 0, depth: -330, dark: 0 },
  { zoom: 1.95, focus: CHEEK, at: [0.7, 0.48], glass: [0.69, 0.46], size: 0.68, tilt: 0.03, depth: 50, dark: 0 },
  { zoom: 2.25, focus: CHEEK, at: [0.32, 0.48], glass: [0.3, 0.46], size: 0.74, tilt: -0.05, depth: 150, dark: 1 },
  { zoom: 2.35, focus: CHEEK, at: [0.68, 0.48], glass: [0.7, 0.46], size: 0.78, tilt: 0.04, depth: 305, dark: 1 },
  { zoom: 2.25, focus: CHEEK, at: [0.32, 0.48], glass: [0.3, 0.46], size: 0.78, tilt: -0.04, depth: 468, dark: 1 },
  { zoom: 1.02, focus: MID, at: [0.68, 0.5], glass: [0.2, 1.9], size: 0.6, tilt: -0.5, depth: 468, dark: 0 },
];

const TALL: Shot[] = WIDE.map((s, i) => ({
  ...s,
  zoom: i === 0 || i === 6 ? 1.0 : 1.25,
  at: [0.5, i === 0 || i === 6 ? 0.5 : 0.36],
  glass: i === 0 || i === 6 ? [0.2, 1.7] : [0.52, 0.34],
  size: i === 1 ? 0.7 : 0.82,
}));

export const SCENES = WIDE.length;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function shotAt(p: number, tall: boolean): Shot {
  const shots = tall ? TALL : WIDE;
  const i = Math.min(SCENES - 2, Math.floor(p));
  const a = shots[i];
  const b = shots[i + 1];
  const k = easeInOut(clamp((p - i - 0.16) / 0.68));
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [mix(x[0], y[0], k), mix(x[1], y[1], k)];
  // a slow creep on top, so nothing ever stands dead still while scrolling
  const creep = p - i - k;
  return {
    zoom: mix(a.zoom, b.zoom, k) * (1 + 0.02 * creep),
    focus: m2(a.focus, b.focus),
    at: m2(a.at, b.at),
    glass: m2(a.glass, b.glass),
    size: mix(a.size, b.size, k) * (1 + 0.03 * creep),
    tilt: mix(a.tilt, b.tilt, k),
    depth: mix(a.depth, b.depth, k) + 26 * creep,
    dark: mix(a.dark, b.dark, k),
  };
}

/** Opacity of scene i's text, and how far through its entrance and exit it is. */
export function textAt(p: number, i: number) {
  const enter = i === 0 ? 1 : smooth(p, i - 0.32, i - 0.08);
  const leave = i === SCENES - 1 ? 0 : smooth(p, i + 0.16, i + 0.34);
  return { opacity: enter * (1 - leave), y: (1 - enter) * 44 - leave * 56 };
}

export const darkAt = (p: number, tall: boolean) => shotAt(p, tall).dark;

export function drawStory(g: CanvasRenderingContext2D, w: number, h: number, p: number, im: StoryImages) {
  if (!im.face) return;
  const tall = h > w;
  const s = shotAt(p, tall);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';

  // --- the face, never showing an edge above or below
  const k = Math.max(w / FACE.w, h / FACE.h) * s.zoom;
  const x = s.at[0] * w - s.focus[0] * k;
  const y = Math.min(0, Math.max(h - FACE.h * k, s.at[1] * h - s.focus[1] * k));
  const fw = FACE.w * k;
  const fh = FACE.h * k;
  // the photo's side edges are plain wall: stretch them to fill any gap
  if (x > 0) g.drawImage(im.face, 0, 0, 6, FACE.h, 0, y, x + 1, fh);
  if (x + fw < w) g.drawImage(im.face, FACE.w - 6, 0, 6, FACE.h, x + fw - 1, y, w - x - fw + 1, fh);
  g.drawImage(im.face, x, y, fw, fh);
  if (im.close) {
    g.globalAlpha = smooth(s.zoom, 1.05, 1.5);
    g.drawImage(im.close, x + CLOSE.x * k, y + CLOSE.y * k, FACE.w * CLOSE.k * k, FACE.h * CLOSE.k * k);
    g.globalAlpha = 1;
  }

  const cx = s.glass[0] * w;
  const cy = s.glass[1] * h;
  // on squarer windows the glass shrinks, so it never reaches the words
  const r = (s.size * (tall ? w : Math.min(h, w * 0.62))) / 2;
  const q = r / GLASS.ry;

  // --- the room goes dark, with the light left around the glass
  if (s.dark > 0.003) {
    const d = g.createRadialGradient(cx, cy, r * 0.7, cx, cy, Math.max(w, h) * 0.75);
    d.addColorStop(0, `rgba(22,17,28,${0.7 * s.dark})`);
    d.addColorStop(0.45, `rgba(17,14,24,${0.92 * s.dark})`);
    d.addColorStop(1, `rgba(13,11,19,${0.97 * s.dark})`);
    g.fillStyle = d;
    g.fillRect(0, 0, w, h);
  }

  // --- the glass
  if (im.glass && cy - r * 1.3 < h) {
    const sh = g.createRadialGradient(cx + r * 0.1, cy + r * 0.16, r * 0.8, cx + r * 0.1, cy + r * 0.16, r * 1.4);
    sh.addColorStop(0, `rgba(30,26,40,${0.34 * (1 - s.dark)})`);
    sh.addColorStop(1, 'rgba(30,26,40,0)');
    g.fillStyle = sh;
    g.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3.2);

    g.save();
    g.beginPath();
    g.ellipse(cx, cy, (GLASS.rx + 4) * q, (GLASS.ry + 4) * q, s.tilt, 0, Math.PI * 2);
    g.clip();
    const R = r * 1.03;
    if (im.surface) g.drawImage(im.surface, cx - R, cy - R, R * 2, R * 2);
    if (im.column) {
      const c = (R * 2) / COLUMN.w;
      const top = cy - s.depth * c;
      if (top < cy + R) {
        // the cut edge throws a little shade on the skin above it
        const e = g.createLinearGradient(0, top - 26 * c, 0, top + 60 * c);
        e.addColorStop(0, 'rgba(70,30,30,0)');
        e.addColorStop(1, 'rgba(70,30,30,.4)');
        g.fillStyle = e;
        g.fillRect(cx - R, top - 26 * c, R * 2, 86 * c);
        g.drawImage(im.column, cx - R, top, R * 2, COLUMN.h * c);
      }
    }
    // thickness of the lens: darker rim, soft reflection at the upper left
    const rim = g.createRadialGradient(cx, cy, r * 0.72, cx, cy, r * 1.02);
    rim.addColorStop(0, 'rgba(24,18,30,0)');
    rim.addColorStop(1, 'rgba(24,18,30,.42)');
    g.fillStyle = rim;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    const hl = g.createRadialGradient(cx - r * 0.5, cy - r * 0.62, 0, cx - r * 0.5, cy - r * 0.62, r * 0.6);
    hl.addColorStop(0, 'rgba(255,255,255,.3)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.restore();

    g.save();
    g.translate(cx, cy);
    g.rotate(s.tilt);
    g.drawImage(im.glass, -GLASS.cx * q, -GLASS.cy * q, GLASS.w * q, GLASS.h * q);
    g.restore();
  }

  // --- a wash at the bottom: under the layer names, and on narrow screens
  // under all the text
  {
    const from = tall ? 0.44 : 0.84;
    const to = tall ? 0.66 : 0.95;
    const c = [mix(203, 14, s.dark), mix(214, 12, s.dark), mix(222, 20, s.dark)].map(Math.round).join(',');
    const v = g.createLinearGradient(0, h * from, 0, h * to);
    v.addColorStop(0, `rgba(${c},0)`);
    v.addColorStop(1, `rgba(${c},.95)`);
    g.fillStyle = v;
    g.fillRect(0, h * from, w, h * (1 - from));
  }
}
