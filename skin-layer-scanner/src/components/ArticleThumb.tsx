/** Article thumbnails: one curated local image per article, square-cropped
 * full-bleed by CSS (public/learn). Component-focused reference photos. */

const THUMBS: Record<string, string> = {
  layers: '/learn/layers.jpg',
  zones: '/learn/zones.jpg',
  circles: '/learn/circles.jpg',
  barrier: '/learn/barrier.jpg',
  strip: '/learn/strip.jpg',
  eye: '/learn/eye.jpg',
  hydration: '/learn/hydration.jpg',
  leaf: '/learn/leaf.jpg',
  duo: '/learn/duo.jpg',
  acid: '/learn/acid.jpg',
  retinoids: '/learn/retinoids.jpg',
  sebum: '/learn/sebum.jpg',
  routine: '/learn/routine.jpg',
  ampm: '/learn/ampm.jpg',
  climate: '/learn/climate.jpg',
  irritation: '/learn/irritation.jpg',
  chin: '/learn/chin.jpg',
  asym: '/learn/asym.jpg',
  nose: '/learn/nose.jpg',
};

export default function ArticleThumb({ kind }: { kind: string }) {
  return <img className="art-thumb" src={THUMBS[kind] ?? THUMBS.routine} alt="" loading="lazy" draggable={false} />;
}
