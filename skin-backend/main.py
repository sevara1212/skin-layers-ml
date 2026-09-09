"""FastAPI app and routes for the skin analysis backend."""

import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from ml_inference import analyze_zones, load_models
from models import Scan, ZoneResult
from schemas import ScanListItem, ScanOut

UPLOAD_DIR = Path(__file__).parent / "uploads"

ADDED_COLUMNS = (
    "acne_severity",
    "excessive_oil",
    "redness",
    "dark_circles",
    "dehydration",
    "prob_combination",
    "prob_dry",
    "prob_normal",
    "prob_oily",
)

PROBABILITY_COLUMNS = {"combination": "prob_combination", "dry": "prob_dry", "normal": "prob_normal", "oily": "prob_oily"}


def _add_missing_columns() -> None:
    """create_all never alters existing tables, so grow zone_results in place."""
    with engine.begin() as conn:
        existing = {row[1] for row in conn.execute(text("PRAGMA table_info(zone_results)"))}
        for column in ADDED_COLUMNS:
            if column not in existing:
                conn.execute(text(f"ALTER TABLE zone_results ADD COLUMN {column} FLOAT"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Startup: uploads folder, tables, schema growth, then the ML models once.
    UPLOAD_DIR.mkdir(exist_ok=True)
    Base.metadata.create_all(bind=engine)
    _add_missing_columns()
    load_models()
    yield


app = FastAPI(title="Skin Analysis API", lifespan=lifespan)

# The Vite dev frontend (5173) calls this API directly from the browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _stored_name(original_filename: str | None) -> str:
    suffix = Path(original_filename or "").suffix
    if not suffix[1:].isalnum() or len(suffix) > 10:
        suffix = ".jpg"
    return uuid.uuid4().hex + suffix


@app.post("/scan", response_model=ScanOut)
def create_scan(image: UploadFile = File(...), db: Session = Depends(get_db)):
    """Upload a face photo, store it, and run the ML zone analysis."""
    stored_path = UPLOAD_DIR / _stored_name(image.filename)
    with open(stored_path, "wb") as f:
        f.write(image.file.read())

    try:
        prediction = analyze_zones(str(stored_path))
    except ValueError as exc:
        stored_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    scan = Scan(image_path=str(stored_path))
    db.add(scan)
    db.flush()  # assigns scan.id before the result rows are attached

    attributes = prediction["attributes"]
    probabilities = prediction["probabilities"]
    result = ZoneResult(
        zone_name="full_face",
        predicted_label=prediction["skin_type"],
        confidence=prediction["confidence"],
        area_percentage=100.0,
        **{column: attributes[column] for column in ("acne_severity", "excessive_oil", "redness", "dark_circles", "dehydration")},
        **{column: probabilities[name] for name, column in PROBABILITY_COLUMNS.items()},
    )
    result.scan_id = scan.id
    db.add(result)

    db.commit()
    db.refresh(scan)
    return scan


@app.get("/scan/{scan_id}", response_model=ScanOut)
def get_scan(scan_id: int, db: Session = Depends(get_db)):
    scan = db.get(Scan, scan_id)
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan


@app.get("/scans", response_model=list[ScanListItem])
def list_scans(db: Session = Depends(get_db)):
    return db.query(Scan).order_by(Scan.created_at.desc(), Scan.id.desc()).all()
