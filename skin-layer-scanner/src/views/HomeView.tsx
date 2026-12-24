import { useState } from 'react';
import ScrollStory from '../components/ScrollStory';

const LAYERS = [
  {
    name: 'Stratum corneum',
    sub: 'the surface shield',
    line: 'Fifteen to twenty rows of dead cells glued together by lipids, thinner than a sheet of paper. Every cleanser and moisturizer you own works right here.',
    more: 'Tight skin after washing means the glue has been stripped, not that you are clean.',
    src: '/story/layer-1.jpg',
  },
  {
    name: 'Epidermis',
    sub: 'the living factory',
    line: 'Grows new cells at its base and pushes them up over about 28 days. Melanocytes here set your pigment, and retinoids speed the conveyor.',
    more: 'The climb slows with age, so give retinoids six to twelve weeks before judging results.',
    src: '/story/layer-2.jpg',
  },
  {
    name: 'Dermis',
    sub: 'the structural floor',
    line: 'Collagen, elastin, oil glands, and follicles, about twenty times thicker than the epidermis. Sun breaks the collagen here, which sunscreen prevents and no cream repairs.',
    more: 'Oil glands root here, which is why acne forms this deep.',
    src: '/story/layer-3.jpg',
  },
  {
    name: 'Hypodermis',
    sub: 'the cushion',
    line: 'Fat and vessels that cushion the face and feed every layer above. No bottle reaches it; sleep, food, and circulation do.',
    more: '',
    src: '/story/layer-4.jpg',
  },
];

export default function HomeView({ onGoScan }: { onGoScan(): void }) {
  const [open, setOpen] = useState(0);

  return (
    <>
      <ScrollStory onGoScan={onGoScan} />

      <section className="view layers">
        <h2>Four layers, four very different jobs</h2>
        <div className="layers-body">
          <div className="layer-list">
            {LAYERS.map((l, i) => (
              <div key={l.name} className={`layer-row ${open === i ? 'open' : ''}`}>
                <button className="layer-row-head" aria-expanded={open === i} onClick={() => setOpen(i)}>
                  <b>{l.name}</b>
                  <span>{l.sub}</span>
                </button>
                {open === i && (
                  <p>
                    {l.line} {l.more}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="layer-photo">
            {LAYERS.map((l, i) => (
              <img
                key={l.name}
                src={l.src}
                alt={open === i ? `${l.name} under a magnifying glass` : ''}
                className={open === i ? 'on' : ''}
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
