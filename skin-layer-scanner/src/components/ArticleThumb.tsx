/** Article thumbnails: one curated local image per article, square-cropped
 * full-bleed by CSS (public/learn). Component-focused reference photos. */

const THUMBS: Record<string, string> = {
  layers: '/learn/photo-layers.jpg',
  zones: '/learn/zones.jpg',
  circles: '/learn/circles.jpg',
  barrier: '/learn/barrier.jpg',
  strip: '/learn/strip.jpg',
  eye: '/learn/eye.jpg',
  hydration: '/learn/hydration.jpg',
  leaf: '/learn/leaf.jpg',
  duo: '/learn/duo.jpg',
  acid: '/learn/photo-acid.jpg',
  retinoids: '/learn/retinoids.jpg',
  sebum: '/learn/photo-sebum.jpg',
  routine: '/learn/routine.jpg',
  ampm: '/learn/photo-ampm.jpg',
  climate: '/learn/photo-climate.jpg',
  irritation: '/learn/irritation.jpg',
  chin: '/learn/photo-chin.jpg',
  asym: '/learn/photo-asym.jpg',
  nose: '/learn/photo-nose.jpg',
};

export default function ArticleThumb({ kind, className = '' }: { kind: string; className?: string }) {
  return <img className={`art-thumb ${className}`} src={THUMBS[kind] ?? THUMBS.routine} alt="" loading="lazy" draggable={false} />;
}
