import Field from '../components/Field';

/** Everything on this page comes from ML_REPORT.md in this repository. */

const SPLIT = [
  { n: 2872, label: 'to learn from' },
  { n: 812, label: 'to tune with' },
  { n: 409, label: 'kept back for the test' },
];

const TRIES = ['First try', 'Weighted', 'Fine-tuned'];
const PROGRESS = [
  { name: 'All faces', values: [43, 44, 83] },
  { name: 'Combination skin', values: [7, 53, 77] },
  { name: 'Oily skin', values: [8, 42, 84] },
];

const MODELS = [
  { name: 'MobileNetV2, first try', cells: [43, 7, 8] },
  { name: 'MobileNetV2, stopped early', cells: [78, 87, 71] },
  { name: 'MobileNetV2, full run', cells: [83, 77, 84] },
  { name: 'EfficientNet-B0, stopped early', cells: [82, 77, 83] },
];

const ERRORS = [
  { name: 'Breakouts', off: 0.99 },
  { name: 'Redness', off: 0.99 },
  { name: 'Dark circles', off: 1.06 },
  { name: 'Dehydration', off: 1.4 },
  { name: 'Oiliness', off: 1.44 },
];

export default function ResearchView() {
  return (
    <div className="view research">
      <div className="page-head research-top">
        <h1>
          Can a photo tell <br />
          your skin type?
        </h1>
        <p>
          Most people guess theirs, and plenty guess wrong. I trained two small models to see how close a single photo
          could get. This is what happened.
        </p>
      </div>

      <Field color="var(--lilac)">
        <div className="field-split">
          <div>
            <h2>I started with 4,093 photos</h2>
            <p>
              They come from a public Kaggle dataset, sorted into normal, dry, oily and combination. Combination was the
              problem. It had only 248 photos to learn from, and the others had between 815 and 976 each.
            </p>
          </div>
          <ul className="split-bar" aria-label="How the photos were divided">
            {SPLIT.map((s) => (
              <li key={s.label} style={{ flexGrow: s.n }}>
                <i />
                <b>{s.n.toLocaleString('en-US')}</b>
                <span>{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </Field>

      <Field color="var(--yellow)" flip>
        <h2>The first try got 43%, and it was cheating</h2>
        <p className="field-lead">
          43% isn’t awful with four skin types. Then I checked each type on its own. The model was answering “dry” or
          “normal” almost every time and missing nearly everyone else.
        </p>
        <div className="progress">
          {PROGRESS.map((g) => (
            <figure key={g.name}>
              <figcaption>{g.name}</figcaption>
              <ul>
                {g.values.map((v, i) => (
                  <li key={TRIES[i]}>
                    <div className="progress-col">
                      <b>{v}%</b>
                      <i className={`try-${i}`} style={{ height: `${v}%` }} />
                    </div>
                    <span>{TRIES[i]}</span>
                  </li>
                ))}
              </ul>
            </figure>
          ))}
        </div>
        <p className="field-small">How many the model got right in the test photos.</p>
        <div className="two-notes">
          <div>
            <h3>Weighted</h3>
            <p>
              I made mistakes on the rare types cost more. The total hardly moved, but the model stopped ignoring
              combination and oily skin.
            </p>
          </div>
          <div>
            <h3>Fine-tuned</h3>
            <p>
              Then I let the last four blocks of the network learn from the skin photos too. That took it to 83%, and every
              skin type landed between 77% and 86%.
            </p>
          </div>
        </div>
      </Field>

      <Field color="#ffffff">
        <div className="field-split">
          <div>
            <h2>A different network didn’t help</h2>
            <p>
              I ran the same setup on EfficientNet-B0 and it ended up in about the same place. Fixing the data did the work.
              Stopping the training early gave a lower total but caught more combination skin, so neither run wins outright.
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Got right</th>
                  <th scope="col">All</th>
                  <th scope="col">Combination</th>
                  <th scope="col">Oily</th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map((m) => (
                  <tr key={m.name}>
                    <th scope="row">{m.name}</th>
                    {m.cells.map((c, i) => (
                      <td key={i}>{c}%</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Field>

      <Field color="var(--coral)" flip>
        <div className="field-split">
          <div>
            <h2>The five scores are rougher</h2>
            <p>
              A second model gives the scores from 0 to 5. Only 200 photos had labels for that, 150 to learn from and 50 to
              check against. It’s usually off by 1 to 1.5 points, so read your scores as a hint.
            </p>
          </div>
          <div>
            <ul className="off-bars">
              {ERRORS.map((e) => (
                <li key={e.name}>
                  <span>{e.name}</span>
                  <span className="off-track">
                    <i style={{ width: `${(e.off / 5) * 100}%` }} />
                  </span>
                  <b>{e.off.toFixed(2)}</b>
                </li>
              ))}
            </ul>
            <p className="field-small">Average miss, in points. The full width of each bar is the whole 0 to 5 scale.</p>
          </div>
        </div>
      </Field>

      <Field color="var(--green)" light>
        <div className="field-split even">
          <div>
            <h2>What to be careful about</h2>
            <ul className="plain-list">
              <li>I haven’t tested it across skin tones yet. Skin AI has a bad record on darker skin, so this matters.</li>
              <li>The labels came from the dataset, and no dermatologist checked them.</li>
              <li>It’s a small number of photos, mainly for the five scores.</li>
              <li>I trained each version once, so the numbers could shift a little on another run.</li>
              <li>Both models look at your whole face, not each part separately.</li>
            </ul>
          </div>
          <div>
            <h2>What’s next</h2>
            <ul className="plain-list">
              <li>Test it on every skin tone.</li>
              <li>Read the forehead, cheeks and nose one by one.</li>
              <li>Train on more photos, starting with ACNE04, a public set of 1,457 graded for acne.</li>
              <li>Train each version several times and average the results.</li>
              <li>See which parts of a photo the model is looking at.</li>
            </ul>
          </div>
        </div>
      </Field>
    </div>
  );
}
