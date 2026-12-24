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
export type StoryImages = Partial<Record<(typeof LAYER_NAMES)[number], ImageBitmap | HTMLImageElement>>;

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
}

/** Each scene has its own wall colour. `dim` is how far the face sinks into it,
 * `light` whether the words on it are cream. */
interface Room {
  color: string;
  dim: number;
  light?: boolean;
}

const ROOMS: Room[] = [
  { color: '#f3c94b', dim: 0 },
  { color: '#f4a48f', dim: 0 },
  { color: '#c9bcec', dim: 0 },
  { color: '#12493c', dim: 0.86, light: true },
  { color: '#7a1428', dim: 0.88, light: true },
  { color: '#2c2459', dim: 0.88, light: true },
  { color: '#f3c94b', dim: 0 },
];

/** Handwritten notes beside the glass. `from` and `to` are measured from the
 * middle of the glass, in glass radii; `bend` curves the arrow. */
interface Note {
  text: string[];
  from: [number, number];
  to: [number, number];
  bend: number;
}

const NOTES: Note[][] = [
  [],
  [{ text: ['peach', 'fuzz'], from: [-1.2, -0.92], to: [-0.02, -0.3], bend: 0.2 }],
  [{ text: ['all dead', 'cells'], from: [-1.2, -0.68], to: [-0.4, 0.2], bend: 0.24 }],
  [{ text: ['new cells', 'start here'], from: [-1.32, -0.6], to: [-0.56, 0.12], bend: 0.24 }],
  [{ text: ['collagen'], from: [1.32, 0.76], to: [0.6, 0.12], bend: 0.24 }],
  [
    { text: ['fat'], from: [-1.3, -0.72], to: [-0.6, -0.1], bend: 0.24 },
    { text: ['blood', 'vessels'], from: [-1.12, 0.86], to: [-0.42, 0.66], bend: -0.22 },
  ],
  [],
];

const MID: [number, number] = [960, 540];

const WIDE: Shot[] = [
  { zoom: 1.02, focus: MID, at: [0.69, 0.5], glass: [0.4, 1.8], size: 0.46, tilt: 0.6, depth: -330 },
  { zoom: 1.65, focus: CHEEK, at: [0.66, 0.48], glass: [0.66, 0.45], size: 0.52, tilt: 0.08, depth: -330 },
  { zoom: 1.85, focus: CHEEK, at: [0.68, 0.48], glass: [0.67, 0.47], size: 0.63, tilt: 0.06, depth: 50 },
  { zoom: 2.15, focus: CHEEK, at: [0.36, 0.48], glass: [0.33, 0.47], size: 0.66, tilt: 0.12, depth: 150 },
  { zoom: 2.25, focus: CHEEK, at: [0.67, 0.48], glass: [0.68, 0.47], size: 0.67, tilt: 0.06, depth: 300 },
  { zoom: 2.15, focus: CHEEK, at: [0.36, 0.48], glass: [0.33, 0.47], size: 0.67, tilt: 0.12, depth: 462 },
  { zoom: 1.02, focus: MID, at: [0.69, 0.5], glass: [0.2, 1.9], size: 0.55, tilt: 0.6, depth: 462 },
];

const TALL: Shot[] = WIDE.map((s, i) => ({
  ...s,
  zoom: i === 0 || i === 6 ? 1.0 : 1.25,
  at: [0.5, i === 0 || i === 6 ? 0.5 : 0.36],
  glass: i === 0 || i === 6 ? [0.2, 1.7] : [0.5, 0.335],
  size: i === 1 ? 0.7 : 0.82,
}));

export const SCENES = WIDE.length;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
/** No jolt at either end: speed and acceleration both start and stop at zero. */
const glide = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function shotAt(p: number, tall: boolean): Shot {
  const shots = tall ? TALL : WIDE;
  const i = Math.min(SCENES - 2, Math.floor(p));
  const a = shots[i];
  const b = shots[i + 1];
  // Mostly a glide between two scenes, with a little plain travel mixed in so
  // the picture always answers the scroll and never stands still.
  const t = p - i;
  const k = 0.88 * glide(clamp((t - 0.06) / 0.88)) + 0.12 * t;
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [mix(x[0], y[0], k), mix(x[1], y[1], k)];
  return {
    zoom: a.zoom * (b.zoom / a.zoom) ** k,
    focus: m2(a.focus, b.focus),
    at: m2(a.at, b.at),
    glass: m2(a.glass, b.glass),
    size: mix(a.size, b.size, k),
    tilt: mix(a.tilt, b.tilt, k),
    depth: mix(a.depth, b.depth, k),
  };
}

/** Opacity of scene i's text, and how far through its entrance and exit it is. */
export function textAt(p: number, i: number) {
  const enter = i === 0 ? 1 : smooth(p, i - 0.36, i - 0.06);
  const leave = i === SCENES - 1 ? 0 : smooth(p, i + 0.12, i + 0.36);
  return { opacity: enter * (1 - leave), y: (1 - enter) * 60 - leave * 70 };
}

/** The next scene's colour opens like an iris from the glass. */
const irisAt = (p: number) => {
  const i = Math.min(SCENES - 2, Math.floor(p));
  return { i, open: glide(clamp((p - i - 0.28) / 0.5)) };
};

/** The room the words on screen are in: the next one once the iris is past them. */
export const roomAt = (p: number) => {
  const { i, open } = irisAt(p);
  return ROOMS[open > 0.5 ? i + 1 : i];
};

export interface Headline {
  text: string;
  x: number;
  y: number;
  size: number;
}

function drawNote(
  g: CanvasRenderingContext2D,
  n: Note,
  cx: number,
  cy: number,
  r: number,
  k: number,
  light: boolean,
) {
  if (k <= 0) return;
  const ink = light ? '#fbf5ee' : '#1c1a27';
  const size = Math.max(r * 0.17, 20);
  const y0 = cy + n.from[1] * r;
  const x1 = cx + n.to[0] * r;
  const y1 = cy + n.to[1] * r;
  const dir = Math.sign(n.from[0]);
  const up = Math.sign(n.from[1]);

  g.save();
  g.font = `${size}px "Reenie Beanie", cursive`;
  // keep the whole word on screen
  const half = Math.max(...n.text.map((l) => g.measureText(l).width)) / 2 + size * 0.4;
  const x0 = Math.min(g.canvas.width - half, Math.max(half, cx + n.from[0] * r));
  g.globalAlpha = Math.min(1, k * 2);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.translate(x0, y0);
  g.rotate(-0.07);
  const lead = size * 0.78;
  n.text.forEach((l, i) => g.fillText(l, 0, up > 0 ? (i + 0.6) * lead : (i - n.text.length + 0.4) * lead));
  g.restore();

  // the arrow is drawn on, tail first, like a pen would
  const sx = x0 - dir * size * 0.1;
  const sy = y0 - up * size * 0.15;
  const mx = (sx + x1) / 2 + (y1 - sy) * n.bend * dir * up;
  const my = (sy + y1) / 2 - (x1 - sx) * n.bend * dir * up;
  const at = (t: number): [number, number] => [
    (1 - t) ** 2 * sx + 2 * t * (1 - t) * mx + t * t * x1,
    (1 - t) ** 2 * sy + 2 * t * (1 - t) * my + t * t * y1,
  ];
  const end = clamp(k * 1.25);
  const path = new Path2D();
  path.moveTo(sx, sy);
  for (let t = 0.04; t <= end; t += 0.04) {
    const [x, y] = at(t);
    path.lineTo(x + Math.sin(t * 21) * r * 0.004, y + Math.cos(t * 17) * r * 0.004);
  }
  if (k > 0.8) {
    const a = Math.atan2(y1 - my, x1 - mx);
    const s = size * 0.42 * clamp((k - 0.8) * 5);
    path.moveTo(x1 - s * Math.cos(a - 0.55), y1 - s * Math.sin(a - 0.55));
    path.lineTo(x1, y1);
    path.lineTo(x1 - s * 1.1 * Math.cos(a + 0.45), y1 - s * 1.1 * Math.sin(a + 0.45));
  }
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = light ? 'rgba(40,14,24,.55)' : 'rgba(255,255,255,.6)';
  g.lineWidth = r * 0.024;
  g.stroke(path);
  g.strokeStyle = ink;
  g.lineWidth = r * 0.0095;
  g.stroke(path);
}

export function drawStory(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number,
  im: StoryImages,
  /** headlines set behind the face, with the opacity and shift of their scene */
  behind: { lines: Headline[]; opacity: number; y: number }[] = [],
) {
  const tall = h > w;
  const s = shotAt(p, tall);
  const { i, open } = irisAt(p);
  const here = ROOMS[i];
  const next = ROOMS[i + 1];
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingQuality = 'high';

  const cx = s.glass[0] * w;
  const cy = s.glass[1] * h;
  // on squarer windows the glass shrinks, so it reaches neither words nor menu
  const r = (s.size * (tall ? Math.min(w, h * 0.52) : Math.min(h, w * 0.62))) / 2;
  const q = r / GLASS.ry;
  const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * open;

  const wall = new Path2D();
  wall.arc(cx, cy, reach, 0, Math.PI * 2);

  // --- the wall
  g.fillStyle = here.color;
  g.fillRect(0, 0, w, h);
  if (open > 0) {
    g.fillStyle = next.color;
    g.fill(wall);
  }

  // --- opening and closing headlines, on the wall behind the head
  for (const b of behind) {
    if (b.opacity < 0.01) continue;
    g.globalAlpha = b.opacity;
    g.fillStyle = '#1c1a27';
    g.textBaseline = 'alphabetic';
    for (const l of b.lines) {
      g.font = `${l.size}px "Young Serif", serif`;
      g.letterSpacing = `${-0.035 * l.size}px`;
      g.fillText(l.text, l.x, l.y + b.y);
    }
    g.letterSpacing = '0px';
    g.globalAlpha = 1;
  }

  // --- the face, never showing an edge above or below
  if (im.face) {
    const k = Math.max(w / FACE.w, h / FACE.h) * s.zoom;
    const x = s.at[0] * w - s.focus[0] * k;
    const y = Math.min(0, Math.max(h - FACE.h * k, s.at[1] * h - s.focus[1] * k));
    g.drawImage(im.face, x, y, FACE.w * k, FACE.h * k);
    if (im.close && s.zoom > 1.05) {
      g.globalAlpha = smooth(s.zoom, 1.05, 1.5);
      g.drawImage(im.close, x + CLOSE.x * k, y + CLOSE.y * k, FACE.w * CLOSE.k * k, FACE.h * CLOSE.k * k);
      g.globalAlpha = 1;
    }
  }

  // --- each room over the face: how far it sinks in, and a wash of plain
  // colour at the bottom for the words there
  const fade = (room: Room, from: number, to: number, end: string) => {
    const v = g.createLinearGradient(0, h * from, 0, h * to);
    v.addColorStop(0, `${room.color}00`);
    v.addColorStop(1, `${room.color}${end}`);
    g.fillStyle = v;
    g.fillRect(0, h * from, w, h * (1 - from));
  };
  const cover = (room: Room) => {
    if (room.dim) {
      g.globalAlpha = room.dim;
      g.fillStyle = room.color;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
    fade(room, tall ? 0.44 : 0.84, tall ? 0.66 : 0.95, 'f2');
    // on narrow windows the hair is behind the menu, so the wall also melts
    // over it from the top
    if (tall) {
      const v = g.createLinearGradient(0, 0, 0, h * 0.17);
      v.addColorStop(0, room.color);
      v.addColorStop(0.4, `${room.color}e6`);
      v.addColorStop(1, `${room.color}00`);
      g.fillStyle = v;
      g.fillRect(0, 0, w, h * 0.17);
    }
  };
  const outside = new Path2D();
  outside.rect(0, 0, w, h);
  outside.addPath(wall);
  const washes = (paint: (room: Room) => void) => {
    if (open < 1) {
      g.save();
      g.clip(outside, 'evenodd');
      paint(here);
      g.restore();
    }
    if (open > 0) {
      g.save();
      g.clip(wall);
      paint(next);
      g.restore();
    }
  };
  washes(cover);

  // --- the glass
  if (im.glass && cy - r * 1.3 < h) {
    const sh = g.createRadialGradient(cx + r * 0.1, cy + r * 0.16, r * 0.8, cx + r * 0.1, cy + r * 0.16, r * 1.4);
    sh.addColorStop(0, 'rgba(50,16,30,.34)');
    sh.addColorStop(1, 'rgba(50,16,30,0)');
    g.fillStyle = sh;
    g.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3.2);

    g.save();
    g.beginPath();
    g.ellipse(cx, cy, (GLASS.rx + 4) * q, (GLASS.ry + 4) * q, s.tilt, 0, Math.PI * 2);
    g.clip();
    const R = r * 1.03;
    g.fillStyle = open > 0.02 ? next.color : here.color;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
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
    g.scale(-1, 1); // the photo has its handle on the left
    g.drawImage(im.glass, -GLASS.cx * q, -GLASS.cy * q, GLASS.w * q, GLASS.h * q);
    g.restore();

    // the handle sinks into the wall before it reaches the words below, but
    // only while the glass is up; on its way in and out it is drawn whole
    const up = 1 - smooth(s.glass[1], 0.5, 0.75);
    if (up > 0) {
      const end = Math.round(up * 255).toString(16).padStart(2, '0');
      washes((room) => fade(room, tall ? 0.54 : 0.83, tall ? 0.63 : 0.92, end));
    }
  }

  // --- notes, once the glass has settled; there is no room for them on phones
  if (!tall) {
    const n = Math.round(p);
    const k = Math.min(smooth(p, n - 0.2, n + 0.04), 1 - smooth(p, n + 0.12, n + 0.3));
    for (const note of NOTES[n]) drawNote(g, note, cx, cy, r, k, !!ROOMS[n].light);
  }
}
