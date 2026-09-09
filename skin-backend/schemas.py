"""Pydantic request/response schemas, kept separate from the DB tables."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ZoneResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    scan_id: int
    zone_name: str
    predicted_label: str
    confidence: float
    area_percentage: float
    acne_severity: float | None = None
    excessive_oil: float | None = None
    redness: float | None = None
    dark_circles: float | None = None
    dehydration: float | None = None
    prob_combination: float | None = None
    prob_dry: float | None = None
    prob_normal: float | None = None
    prob_oily: float | None = None


class ScanOut(BaseModel):
    """Full scan record including its zone results."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    image_path: str
    zone_results: list[ZoneResultOut]


class ScanListItem(BaseModel):
    """Compact shape for the scan history view."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
