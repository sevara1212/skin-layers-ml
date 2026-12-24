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

/** A face from the front. `over` is painted between the skin and the features. */
const Face = ({ skin, shade, hair, lips = R, over, tired }: { skin: string; shade: string; hair: string; lips?: string; over?: ReactNode; tired?: boolean }) => (
  <g>
    <path fill={hair} d="M200 34C96 26 58 104 66 196 70 262 84 310 72 352H328C316 310 330 262 334 196 342 104 304 26 200 34Z" />
    <path fill={shade} d="M156 300H244V352C262 372 290 380 316 410H84C110 380 138 372 156 352Z" />
    <path fill={skin} d="M200 74C130 74 98 122 102 194 105 262 146 334 200 334S295 262 298 194C302 122 270 74 200 74Z" />
    {over}
    <path fill={hair} d="M94 176C98 112 138 92 202 96 262 90 302 112 306 176 316 96 276 52 200 52S84 96 94 176Z" />
    <g fill="none" stroke={V} strokeWidth="7" strokeLinecap="round">
      <path d={tired ? 'M128 160q22-6 44 2M272 160q-22-6-44 2' : 'M126 164q22-16 46-4M274 164q-22-16-46-4'} />
      <path d={tired ? 'M130 192q20 9 42 0M270 192q-20 9-42 0' : 'M130 190q20 16 42 0M270 190q-20 16-42 0'} />
    </g>
    <path fill="none" stroke={shade} strokeWidth="7" strokeLinecap="round" d="M196 196C194 220 182 236 188 246 194 252 206 252 212 246" />
    <path fill={lips} d="M168 282C182 270 192 268 200 274 208 268 218 270 232 282 220 300 210 304 200 304S180 300 168 282Z" />
  </g>
);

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
  zones: {
    bg: G,
    art: (
      <Face
        skin={C}
        shade="#dd8571"
        hair={V}
        over={<path fill={Y} d="M112 146C130 110 270 110 288 146 284 176 244 176 226 184 224 214 232 244 224 262 214 276 186 276 176 262 168 244 176 214 174 184 156 176 116 176 112 146ZM172 312C182 304 218 304 228 312 222 326 212 332 200 332S178 326 172 312Z" />}
      />
    ),
  },
  circles: {
    bg: Y,
    art: (
      <Face
        skin="#a9633f"
        shade="#8a4a2c"
        hair="#1c1a27"
        tired
        over={<path fill={R} opacity=".72" d="M124 200C140 212 162 212 178 200 176 224 160 234 148 232 134 230 126 218 124 200ZM276 200C260 212 238 212 222 200 224 224 240 234 252 232 266 230 274 218 276 200Z" />}
      />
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
  strip: {
    bg: R,
    art: (
      <>
        <path fill={C} d="M150-10C152 70 146 130 118 184 92 232 74 262 92 292 108 318 140 312 160 304 174 330 226 330 240 304 260 312 292 318 308 292 326 262 308 232 282 184 254 130 248 70 250-10Z" />
        <path fill={R} d="M134 288C142 276 160 278 166 292 156 300 142 300 134 288ZM266 288C258 276 240 278 234 292 244 300 258 300 266 288Z" />
        <path fill={W} d="M96 186C128 158 160 168 200 142 240 168 272 158 304 186 318 208 312 236 296 246 262 244 236 238 200 252 164 238 138 244 104 246 88 236 82 208 96 186Z" />
        <g fill={L}>
          {[
            [128, 204], [154, 194], [180, 184], [206, 176], [232, 186], [258, 196], [282, 210], [142, 224], [170, 214], [200, 206], [230, 216], [260, 226],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="5" />
          ))}
        </g>
        <path fill={Y} d="M296 246C312 236 318 208 304 186 328 182 344 200 340 222 336 240 318 250 296 246Z" />
      </>
    ),
  },
  eye: {
    bg: C,
    art: (
      <>
        <path fill={W} d="M46 176C108 96 292 96 354 176 292 246 108 246 46 176Z" />
        <circle cx="200" cy="170" r="58" fill={G} />
        <circle cx="200" cy="170" r="28" fill="#1c1a27" />
        <circle cx="222" cy="148" r="11" fill={W} />
        <path fill={C} d="M40 176C104 70 296 70 360 176 292 112 108 112 40 176Z" />
        <g fill="none" stroke={V} strokeLinecap="round">
          <path strokeWidth="11" d="M46 176C108 98 292 98 354 176" />
          <path strokeWidth="8" d="M84 126 62 100M128 102 114 70M176 90 170 54M224 90 230 54M272 102 286 70M316 126 338 100" />
        </g>
        <g fill={W}>
          <ellipse cx="116" cy="276" rx="17" ry="14" transform="rotate(20 116 276)" />
          <ellipse cx="170" cy="298" rx="20" ry="15" transform="rotate(8 170 298)" />
          <ellipse cx="230" cy="298" rx="20" ry="15" transform="rotate(-8 230 298)" />
          <ellipse cx="284" cy="276" rx="17" ry="14" transform="rotate(-20 284 276)" />
        </g>
      </>
    ),
  },
  hydration: {
    bg: V,
    art: (
      <>
        <path fill={L} d="M112 84 296 88 272 340C258 350 150 350 138 340Z" />
        <path fill="#7d8fe0" d="M121 170C160 154 200 186 288 166L272 340C258 350 150 350 138 340Z" />
        <path fill={W} opacity=".85" d="M176 222 226 212 238 260 188 270ZM214 160 254 176 238 214 200 198Z" />
        <path fill="none" stroke={W} strokeWidth="8" strokeLinecap="round" d="M136 118 142 178M146 206 148 224" />
        <path fill={Y} d="M252 24 270 30 226 212 212 208Z" />
        <g fill={C}>
          <path d="M56 206c-20 28-28 40-28 55a28 28 0 0 0 56 0c0-15-8-27-28-55ZM346 128c-16 22-22 32-22 44a22 22 0 0 0 44 0c0-12-6-22-22-44Z" />
        </g>
      </>
    ),
  },
  leaf: {
    bg: Y,
    art: (
      <>
        <path fill="none" stroke={R} strokeWidth="13" strokeLinecap="round" d="M206 410C196 340 214 290 200 232M200 236C170 250 148 254 122 254M200 236C232 250 252 254 280 250" />
        <path fill={G} d="M200 238C150 196 142 146 164 110 170 74 190 50 204 24 214 56 236 74 240 112 262 150 250 200 200 238Z" />
        <path fill="#1d6b57" d="M134 254C112 300 74 316 46 302 34 314 22 312 12 312 18 292 18 280 34 264 40 222 90 212 134 254Z" />
        <path fill="#1d6b57" d="M268 252C292 300 326 318 356 300 368 312 382 308 392 306 382 290 384 276 368 262 360 218 308 208 268 252Z" />
        <g fill="none" stroke={Y} strokeWidth="5" strokeLinecap="round">
          <path d="M200 214C196 160 204 110 203 66M198 172 172 146M200 172 228 144M201 126 184 108M202 126 220 106M118 258C90 268 62 280 38 294M284 256C312 266 340 278 364 290" />
        </g>
      </>
    ),
  },
  duo: {
    bg: R,
    art: (
      <>
        <path fill="#e8793a" d="M66 190C66 170 82 158 100 156V130H164V156C182 158 198 170 198 190L194 344C160 352 104 352 70 344Z" />
        <path fill={W} d="M96 132 98 104H166L168 132ZM112 104C108 70 116 44 132 42S156 70 152 104Z" />
        <circle cx="132" cy="256" r="42" fill={W} />
        <g transform="translate(132 256)" fill={Y} stroke={Y}>
          {wedges(8, 33)}
        </g>
        <path fill={L} d="M222 218C220 204 230 196 242 196H338C350 196 360 204 358 218L352 342C318 352 262 352 228 342Z" />
        <path fill={V} d="M226 196 230 154C262 146 318 146 350 154L354 196Z" />
        <g fill="none" stroke={V} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round">
          <path d="M262 238V308M262 240C292 234 292 270 264 272 300 272 298 312 262 308M312 244C336 236 342 262 322 272 346 278 338 314 310 304" />
        </g>
      </>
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
  routine: {
    bg: L,
    art: (
      <>
        <path fill={R} d="M-10 318C120 310 270 324 410 314V346C280 354 130 342-10 350Z" />
        <path fill={G} d="M44 120C70 112 104 112 128 120L114 284H58Z" />
        <path fill={Y} d="M56 284H116L112 318H60Z" />
        <path fill={W} d="M66 168 108 166 104 226 69 226Z" />
        <path fill={C} d="M160 236C160 222 172 216 184 216H244C258 216 268 222 268 236L264 316H164Z" />
        <path fill={V} d="M154 216 158 180C186 174 244 174 270 180L274 216Z" />
        <path fill={Y} d="M292 286C290 268 304 262 320 262H364C380 262 390 270 388 288 386 308 376 318 360 318H318C302 318 294 306 292 286Z" />
        <g fill={W}>
          <circle cx="316" cy="236" r="17" />
          <circle cx="346" cy="212" r="25" />
          <circle cx="376" cy="238" r="13" />
          <circle cx="330" cy="172" r="10" />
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
  irritation: {
    bg: V,
    art: (
      <>
        <path fill={C} d="M-10 268C90 238 180 262 262 246S370 236 410 246V410H-10Z" />
        <g fill={R} opacity=".85">
          <path d="M96 282C130 268 178 276 190 296 176 322 122 326 98 312 84 302 84 290 96 282ZM236 302C262 288 306 294 316 312 302 336 258 338 238 326 226 318 226 308 236 302ZM132 350C150 342 180 346 186 358 176 374 142 374 132 366 126 360 126 354 132 350Z" />
        </g>
        <g transform="rotate(-10 200 160)">
          <path fill={Y} d="M58 108C62 82 96 70 200 70S338 82 342 108 336 152 318 156H82C64 152 54 134 58 108Z" />
          <g stroke={W} strokeWidth="17" strokeLinecap="round">
            {Array.from({ length: 11 }, (_, i) => (
              <path key={i} d={`M${90 + i * 22} 160V${222 + (i % 3) * 7}`} />
            ))}
          </g>
        </g>
        <g fill="none" stroke={R} strokeWidth="7" strokeLinecap="round">
          <path d="M52 262 78 250M340 268 368 262M344 292 372 288" />
        </g>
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
  // the three small pictures on the scan page
  types: {
    bg: V,
    art: (
      <g>
        {[
          [128, 132, W],
          [272, 128, C],
          [130, 274, Y],
          [274, 272, L],
        ].map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${i * 7 - 10})`}>
            <path fill={String(c)} d="M-4-64C34-64 60-38 60 0S36 62 0 62-60 40-60 2-40-64-4-64Z" />
            <path fill="none" stroke={V} strokeWidth="8" strokeLinecap="round" d={i === 1 ? 'M-26-10v2M22-10v2M-18 26q18-10 36 0' : 'M-26-10v2M22-10v2M-20 18q20 18 40 0'} />
          </g>
        ))}
      </g>
    ),
  },
  scores: {
    bg: G,
    art: (
      <g>
        {[
          [250, C],
          [150, Y],
          [206, L],
          [112, W],
          [178, '#e8793a'],
        ].map(([h, c], i) => (
          <path key={i} fill={String(c)} d={`M${54 + i * 61} ${338 - Number(h)}L${100 + i * 61} ${334 - Number(h)}L${102 + i * 61} 340L${52 + i * 61} 342Z`} />
        ))}
      </g>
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
