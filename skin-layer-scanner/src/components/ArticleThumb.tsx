import PaperArt from './PaperArt';

export default function ArticleThumb({ kind, className = '' }: { kind: string; className?: string }) {
  return <PaperArt kind={kind} className={`art-thumb ${className}`} />;
}
