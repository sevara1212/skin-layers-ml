"""SQLAlchemy database tables."""

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class Scan(Base):
    __tablename__ = "scans"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    image_path: Mapped[str] = mapped_column(String)

    zone_results: Mapped[list["ZoneResult"]] = relationship(
        back_populates="scan",
        cascade="all, delete-orphan",
    )


class ZoneResult(Base):
    __tablename__ = "zone_results"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    scan_id: Mapped[int] = mapped_column(ForeignKey("scans.id"), index=True)
    zone_name: Mapped[str] = mapped_column(String)  # e.g. "forehead"
    predicted_label: Mapped[str] = mapped_column(String)  # e.g. "oily"
    confidence: Mapped[float] = mapped_column(Float)
    area_percentage: Mapped[float] = mapped_column(Float)

    # 0-5 attribute scores from the regression model (0-1 targets scaled back).
    # Nullable so rows written before this model existed remain valid.
    acne_severity: Mapped[float | None] = mapped_column(Float, nullable=True)
    excessive_oil: Mapped[float | None] = mapped_column(Float, nullable=True)
    redness: Mapped[float | None] = mapped_column(Float, nullable=True)
    dark_circles: Mapped[float | None] = mapped_column(Float, nullable=True)
    dehydration: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Full softmax distribution over the 4 skin-type classes, for honest
    # confidence framing in the UI.
    prob_combination: Mapped[float | None] = mapped_column(Float, nullable=True)
    prob_dry: Mapped[float | None] = mapped_column(Float, nullable=True)
    prob_normal: Mapped[float | None] = mapped_column(Float, nullable=True)
    prob_oily: Mapped[float | None] = mapped_column(Float, nullable=True)

    scan: Mapped["Scan"] = relationship(back_populates="zone_results")
