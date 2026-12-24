import { useState } from 'react';
import ScrollStory from '../components/ScrollStory';

const LAYERS = [
  {
    id: 'corneum',
    name: 'Stratum corneum',
    sub: 'what you wash',
    text: 'Fifteen to twenty rows of dead cells, thinner than a sheet of paper, with fats holding them together. If your face feels tight after washing, you’ve washed some of those fats away.',
  },
  {
    id: 'epidermis',
    name: 'Epidermis',
    sub: 'where new cells come from',
    text: 'New cells start at the bottom and take about 28 days to reach the top. It slows down as you get older. Your pigment is made here, and retinoids work by speeding the whole thing up, so give them six to twelve weeks.',
  },
  {
    id: 'dermis',
    name: 'Dermis',
    sub: 'what keeps it firm',
    text: 'About twenty times thicker than the epidermis. You’ll find collagen, elastin and hair follicles here, and the oil glands where acne starts. Sun damages the collagen, and it’s much easier to protect with sunscreen than to get back.',
  },
  {
    id: 'hypodermis',
    name: 'Hypodermis',
    sub: 'the soft part',
    text: 'Fat and blood vessels. It cushions your face and feeds the layers above. Creams can’t reach it, but sleep, food and moving around all help.',
  },
];

export default function HomeView({ onGoScan }: { onGoScan(): void }) {
  const [open, setOpen] = useState(0);
  // the arrows nod until someone has opened a layer
  const [tried, setTried] = useState(false);

  return (
    <>
      <ScrollStory onGoScan={onGoScan} />

      <section className={`layers ${tried ? '' : 'untried'}`}>
        <div className="layers-head">
          <h2>
            Go through it again, <br />
            at your own speed
          </h2>
          <p className="tap-note" aria-hidden>
            tap a layer
            <svg viewBox="0 0 120 150">
              <path d="M22 8C84 14 104 62 66 134M66 134C62 120 54 110 42 102M66 134C76 124 88 118 102 116" />
            </svg>
          </p>
        </div>
        {LAYERS.map((l, i) => {
          const isOpen = open === i;
          return (
            <div key={l.id} className={`band ${l.id} ${isOpen ? 'open' : ''}`}>
              {/* uneven top edge, like the real thing */}
              <svg viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden>
                <path d={i % 2 ? 'M0 40V22C190 2 330 34 560 24S960 0 1200 18V40Z' : 'M0 40V14C160 34 380 4 620 12S1010 38 1200 20V40Z'} />
              </svg>
              <h3>
                <button
                  aria-expanded={isOpen}
                  aria-controls={`band-${l.id}`}
                  onClick={() => {
                    setOpen(isOpen ? -1 : i);
                    setTried(true);
                  }}
                >
                  <span className="band-name">
                    {l.name} <small>{l.sub}</small>
                  </span>
                  <svg className="band-arrow" viewBox="0 0 40 60" aria-hidden>
                    <path d="M22 4C13 16 29 27 19 53M19 53C17 45 13 40 7 36M19 53C23 46 28 42 34 40" />
                  </svg>
                </button>
              </h3>
              <div className="band-more" id={`band-${l.id}`} inert={!isOpen}>
                <div>
                  <p>{l.text}</p>
                  <img src={`/story/layer-${i + 1}.jpg`} alt={`${l.name} under a magnifying glass`} loading="lazy" />
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </>
  );
}
