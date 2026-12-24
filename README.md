# Skin Layers

Scan your face, get a real skin reading, and actually learn what is going on under the surface.

## What it does

Upload a face photo and the app gives you two things.

First, a reading from trained models: your skin type (oily, dry, normal, or combination) with the model's confidence, plus scores from 0 to 5 on five skin concerns: acne severity, oiliness, redness, dark circles, and dehydration. The results come with plain-language explanations instead of raw numbers, and a radar chart shows the overall shape of your skin profile.

Second, an education. The home page walks through the layers of the skin with a scroll-driven scan sequence, and the Learn section holds plain-language articles on skin science, common myths, ingredients, and routines. Every reading links back to the anatomy that explains it.

## Tech stack

- **Frontend:** React + TypeScript + Vite, framer-motion for the scroll-driven hero, MediaPipe Face Mesh (running in the browser) for the facial zone overlay
- **Backend:** FastAPI + SQLAlchemy + SQLite
- **ML:** PyTorch with transfer learning on MobileNetV2, one model for 4-class skin type classification and one for 5-attribute regression

## Results

The skin type classifier reaches **83% test accuracy** after addressing class imbalance with weighted loss and fine-tuning the last convolutional blocks. The first frozen-backbone baseline looked fine at 43% but was ignoring two of the four classes entirely, which is a story worth reading.

The full training story, including the regression model's error rates and an architecture comparison, is in [ML_REPORT.md](./ML_REPORT.md).

## Setup

You need Python 3.10+ and Node 18+.

**Backend** (FastAPI on port 8000):

```bash
cd skin-backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

The two trained model files, `best_model.pth` and `best_model_attr.pth`, belong in `skin-backend/models/`. If they are missing (for example after a fresh clone), place them there before starting the server.

**Frontend** (Vite on port 5173):

```bash
cd skin-layer-scanner
npm install
npm run dev
```

Then open http://localhost:5173. The scan feature calls the backend at http://localhost:8000, so run both together. A hosted build takes its backend address from `VITE_API_URL` at build time. Without the backend, everything else still works and the full-face reading simply does not appear.

## Project structure

```
.
├── skin-layer-scanner/      # React frontend
│   ├── src/
│   │   ├── components/      # scanner canvas, full-face report, radar chart
│   │   ├── lib/             # face mesh zones, articles, glossary, personalization
│   │   └── views/           # Home, Scan, Learn, Report
│   └── public/              # MediaPipe wasm + model, hero frames, sample photo
└── skin-backend/            # FastAPI backend
    ├── main.py              # routes
    ├── ml_inference.py      # model loading + inference
    ├── models.py            # SQLAlchemy tables
    ├── schemas.py           # Pydantic schemas
    ├── database.py          # engine + session setup
    └── models/              # trained .pth weights
```

## Known limitations

- Predictions are whole-face. The models read one photo rather than analyzing the forehead, cheeks, and nose separately, even though the UI is built around zones. Per-zone inference is planned.
- The training dataset is small (a few thousand images for classification, about 150 labeled images for the attribute regression), so treat the attribute scores as a rough signal rather than a measurement.
- No fairness evaluation across skin tones has been run yet. See [ML_REPORT.md](./ML_REPORT.md) for the full limitations list.

## License

Released under the MIT License.
