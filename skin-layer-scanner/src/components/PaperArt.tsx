import type { ReactNode } from 'react';

/** Cut-paper pictures for the articles, in the site's own colours. */
const Y = '#f3c94b';
const C = '#f4a48f';
const L = '#c9bcec';
const G = '#12493c';
const R = '#7a1428';
const V = '#2c2459';
const W = '#fff8ec';

const wedges = (n: number, r: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const half = Math.PI / n - 0.07;
    const p = (rad: number, t: number) => `${(Math.cos(t) * rad).toFixed(1)} ${(Math.sin(t) * rad).toFixed(1)}`;
    return <path key={i} d={`M${p(r * 0.13, a)}L${p(r, a - half)}Q${p(r * 1.09, a)} ${p(r, a + half)}Z`} strokeWidth="6" strokeLinejoin="round" />;
  });

const BRICKS = [R, '#a8323f', C, '#c9584f'];

const ART: Record<string, { bg: string; art: ReactNode }> = {
  layers: {
    bg: Y,
    art: (
      <g transform="translate(0 -56)">
        <path fill={L} d="M-200 150C-80 122 30 176 160 148S390 126 600 152V500H-200Z" />
        <path fill={G} d="M-200 194C-60 176 60 216 190 190S430 176 600 200V500H-200Z" />
        <path fill={R} d="M-200 236C-90 252 40 218 170 240S400 252 600 230V500H-200Z" />
        <g fill="none" stroke={C} strokeWidth="5" strokeLinecap="round">
          <path d="M-60 270c50-22 80 24 130 2s70-18 118 6 90-12 130 2 80 8 130-6" />
          <path d="M-70 288c60 16 90-20 150-2s80 14 130-6 70 20 120 4 70-10 120 6" />
        </g>
        <path fill={V} d="M-200 312C-70 296 50 334 200 308S430 296 600 318V500H-200Z" />
        <g fill={Y}>
          {[-40, 26, 92, 160, 226, 292, 360, 428].map((x, i) => (
            <ellipse key={x} cx={x} cy={350 + (i % 3) * 8} rx={27 - (i % 2) * 5} ry={21} transform={`rotate(${i * 23} ${x} 350)`} />
          ))}
        </g>
      </g>
    ),
  },
  barrier: {
    bg: L,
    art: (
      <g>
        {Array.from({ length: 6 }, (_, r) =>
          Array.from({ length: 5 }, (_, c) => {
            if (r === 0 && c > 1) return null;
            if (r === 1 && c > 2) return null;
            const x = c * 104 - (r % 2 ? 62 : 14);
            const y = 96 + r * 54;
            return <path key={`${r}${c}`} fill={BRICKS[(r * 3 + c * 2) % 4]} d={`M${x + 3} ${y + (c % 2) * 2}L${x + 93} ${y + 1}L${x + 95} ${y + 44}L${x + 1} ${y + 45 - (c % 2) * 2}Z`} />;
          }),
        )}
        <g fill={V}>
          <path d="M306 74c-22 30-31 44-31 60a31 31 0 0 0 62 0c0-16-9-30-31-60Z" />
          <path d="M238 24c-13 18-18 26-18 35a18 18 0 0 0 36 0c0-9-5-17-18-35Z" />
        </g>
      </g>
    ),
  },
  acid: {
    bg: G,
    art: (
      <>
        <g transform="translate(168 216) rotate(9)">
          <circle r="138" fill={Y} />
          <circle r="122" fill={W} />
          <g fill={Y} stroke={Y}>
            {wedges(9, 104)}
          </g>
        </g>
        <g transform="translate(330 76) rotate(-20)">
          <circle r="82" fill="#8fae4b" />
          <circle r="71" fill={W} />
          <g fill="#b6cf6b" stroke="#b6cf6b">
            {wedges(8, 58)}
          </g>
        </g>
      </>
    ),
  },
  retinoids: {
    bg: L,
    art: (
      <>
        {[
          [120, -14, 1],
          [212, 4, 1.12],
          [300, 17, 0.94],
        ].map(([x, a, s]) => (
          <g key={x} transform={`translate(${x} 150) rotate(${a}) scale(${s})`}>
            <g fill={G}>
              <path d="M-4 6C-34-28-46-70-38-118-18-84-6-48 4 4Z" />
              <path d="M0 6C-10-40-8-88 8-134 22-88 18-40 6 6Z" />
              <path d="M2 6C12-34 30-66 58-92 56-50 38-18 8 8Z" />
            </g>
            <path fill="#e8793a" d="M-36 14C-32-8 34-10 38 12 40 74 20 150 4 208-14 152-40 78-36 14Z" />
            <g fill="none" stroke="#b9541f" strokeWidth="5" strokeLinecap="round">
              <path d="M-33 42q14 7 27 3M34 72q-15 7-25 2M-23 104q11 6 20 2M17 134q-8 5-15 1" />
            </g>
          </g>
        ))}
      </>
    ),
  },
  sebum: {
    bg: R,
    art: (
      <>
        <path fill={Y} d="M0 0H400V72C376 70 372 104 352 104S330 74 306 76 288 214 258 214 236 84 206 84 184 150 160 150 142 82 116 82 92 282 58 282 34 100 0 96Z" />
        <path fill={Y} d="M258 252c-20 28-28 42-28 57a28 28 0 0 0 56 0c0-15-8-29-28-57Z" />
        <g fill="none" stroke={W} strokeWidth="8" strokeLinecap="round">
          <path d="M42 214c-3 22 0 36 8 46M246 306c0 8 4 14 10 17M246 160c-2 14 0 24 5 32" />
        </g>
      </>
    ),
  },
  ampm: {
    bg: C,
    art: (
      <>
        <path fill={V} d="M210-10C186 90 226 160 198 240S214 360 196 410H410V-10Z" />
        <g transform="translate(102 208)">
          <g stroke={Y} strokeWidth="15" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d={`M0-72V-${i % 2 ? 88 : 96}`} transform={`rotate(${i * 30 + 4})`} />
            ))}
          </g>
          <path fill={Y} d="M-52 4C-54-30-26-54 4-52S54-24 52 6 26 54-4 52-50 32-52 4Z" />
        </g>
        <path fill={W} d="M326 136A76 76 0 1 0 348 262 86 86 0 0 1 326 136Z" />
        <g fill={Y}>
          <path d="m352 92 6 14 14 6-14 6-6 14-6-14-14-6 14-6ZM262 54l5 11 11 5-11 5-5 11-5-11-11-5 11-5ZM330 322l5 11 11 5-11 5-5 11-5-11-11-5 11-5Z" />
        </g>
      </>
    ),
  },
  climate: {
    bg: Y,
    art: (
      <>
        <circle cx="318" cy="92" r="50" fill="#e8793a" />
        <path fill={C} d="M0 306C90 276 160 322 250 298S360 292 400 302V400H0Z" />
        <g fill="none" stroke={G} strokeLinecap="round">
          <path strokeWidth="66" d="M184 330V118" />
          <path strokeWidth="42" strokeLinejoin="round" d="M184 252H98V184M184 216H276V136" />
        </g>
        <g stroke={W} strokeWidth="5" strokeLinecap="round">
          <path d="M170 128v18M198 160v18M170 196v18M198 268v18M170 296v18M98 196v14M276 150v14M240 216h14M126 252h14" />
        </g>
        <path fill={R} d="M0 344C120 322 200 356 290 338S370 334 400 340V400H0Z" />
        <path fill={C} d="M184 92c-20-6-28-24-20-36 8 2 13 8 15 16 1-12 5-19 12-24 7 6 10 14 9 24 4-7 10-11 18-11 4 16-10 30-34 31Z" />
      </>
    ),
  },
  chin: {
    bg: G,
    art: (
      <>
        <path fill={C} d="M68-20C60 60 70 150 104 222 128 274 160 306 200 306S272 274 296 222C330 150 340 60 332-20Z" />
        <path fill="#dd8571" d="M142 274C146 330 138 360 96 410H304C262 360 254 330 258 274 240 296 222 306 200 306S160 296 142 274Z" />
        <path fill={R} d="M128 128C156 100 178 96 200 108 222 96 244 100 272 128 250 172 224 184 200 184S150 172 128 128Z" />
        <path fill="none" stroke={C} strokeWidth="6" strokeLinecap="round" d="M136 130C162 138 180 128 200 134 220 128 238 138 264 130" />
        <path fill="none" stroke="#dd8571" strokeWidth="8" strokeLinecap="round" d="M176 216q24 12 48 0" />
        <g fill={R}>
          <circle cx="164" cy="254" r="10" />
          <circle cx="222" cy="266" r="12" />
          <circle cx="258" cy="232" r="8" />
        </g>
        <path fill="none" stroke={W} strokeWidth="5" strokeLinecap="round" strokeDasharray="1 13" d="M136 252C150 214 262 206 280 232 288 270 236 294 196 292 160 290 140 276 136 252Z" />
      </>
    ),
  },
  asym: {
    bg: V,
    art: (
      <>
        <g transform="translate(118 236) rotate(-7)">
          <path fill={Y} d="M-8-138C24-142 30-106 36-70 44-28 82-8 80 48 78 98 42 120 0 120S-82 96-82 44C-82-8-48-26-40-70-34-104-34-134-8-138Z" />
          <path fill={G} d="M-6-138C-12-160-8-174 2-188L12-184C4-172 2-158 4-138ZM8-160C26-186 52-186 70-174 56-152 32-146 8-160Z" />
        </g>
        <g transform="translate(290 262) rotate(9) scale(.86)">
          <path fill={W} stroke="#8fae4b" strokeWidth="14" d="M-6-124C22-128 30-94 40-58 52-20 92-4 88 52 84 100 46 116 0 116S-78 98-80 50C-82 4-50-14-40-58-32-92-30-120-6-124Z" />
          <path fill="#8fae4b" d="M-4-128C-8-150-4-160 4-172L14-168C8-156 6-146 8-128Z" />
          <path fill={Y} d="M2-20C34 8 44 34 38 60 32 82-28 84-34 60-40 32-26 6 2-20Z" />
          <path fill={R} d="M-10 20c8 14 8 28 0 40-12-10-12-28 0-40ZM14 20c12 12 12 30 0 40-8-12-8-26 0-40Z" />
        </g>
      </>
    ),
  },
  nose: {
    bg: Y,
    art: (
      <>
        <path fill={C} d="M410-10H190C206 40 196 84 176 122 152 166 112 214 88 244 72 266 88 290 124 292 146 294 150 306 142 322 124 338 122 352 138 362 122 374 124 392 134 410H410Z" />
        <path fill="#dd8571" d="M150 282C140 258 160 240 184 248 204 256 206 280 190 292 178 278 166 276 150 282Z" />
        <path fill="none" stroke="#dd8571" strokeWidth="8" strokeLinecap="round" d="M210 232C232 250 234 282 214 302" />
        <g fill={R}>
          {[
            [128, 232], [148, 212], [166, 226], [150, 238], [172, 198], [188, 214], [192, 184], [130, 254], [206, 198],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 ? 4 : 5} />
          ))}
        </g>
        <path fill={V} d="M252 92C280 66 322 62 356 84 324 104 284 108 252 92Z" />
        <circle cx="300" cy="86" r="10" fill={W} />
        <path fill="none" stroke={V} strokeWidth="13" strokeLinecap="round" d="M238 38C274 12 320 12 362 30" />
      </>
    ),
  },
};

export default function PaperArt({ kind, className }: { kind: string; className: string }) {
  const { bg, art } = ART[kind];
  return (
    <svg className={className} viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" style={{ background: bg }} aria-hidden>
      {art}
    </svg>
  );
}
