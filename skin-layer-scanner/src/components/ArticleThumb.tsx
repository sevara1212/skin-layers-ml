import PaperArt from './PaperArt';

/** Real photos where we have a good one; everything else is a cut-paper picture. */
const PHOTOS: Record<string, string> = {
  zones: '/learn/zones.jpg',
  circles: '/learn/circles.jpg',
  strip: '/learn/strip.jpg',
  eye: '/learn/eye.jpg',
  hydration: '/learn/hydration.jpg',
  leaf: '/learn/leaf.jpg',
  duo: '/learn/duo.jpg',
  routine: '/learn/routine.jpg',
  irritation: '/learn/irritation.jpg',
};

export default function ArticleThumb({ kind, className = '' }: { kind: string; className?: string }) {
  const photo = PHOTOS[kind];
  if (!photo) return <PaperArt kind={kind} className={`art-thumb ${className}`} />;
  return <img className={`art-thumb ${kind} ${className}`} src={photo} alt="" loading="lazy" draggable={false} />;
}
