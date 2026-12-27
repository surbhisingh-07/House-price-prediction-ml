"""
FastAPI Backend for HousePrice AI – Smart Property Price Prediction System.

Endpoints:
- GET    /api/health
- GET    /api/metadata          (locations with real dataset stats, area types, bounds)
- POST   /api/predict           (saves prediction to SQLite unless save=false)
- POST   /api/compare           (side-by-side property valuation & comparison)
- GET    /api/history           (search, filter, sort saved predictions)
- DELETE /api/history/{id}      (delete a single history record)
- GET    /api/analytics         (SQLite prediction summary + model evaluation data)
- GET    /api/model-metrics     (complete training log, loss curve, coefficients, benchmarks)
- GET    /api/plots/{name}      (serves real Matplotlib PNG charts)
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Dict, Optional

# Ensure backend/ is importable regardless of serverless runner working directory
_BACKEND_DIR = str(Path(__file__).resolve().parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator

from database.db import (
    delete_prediction,
    get_history_summary,
    init_db,
    list_predictions,
    save_prediction,
)
from model.predict import ARTIFACTS_DIR, HousePricePredictor
from model.preprocessing import AREA_TYPE_CATEGORIES

app = FastAPI(
    title="HousePrice AI API",
    description="REST API powered by a from-scratch NumPy Linear Regression (Gradient Descent) model trained on the Kaggle Bengaluru House Price Dataset.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize database and load pre-trained model artifacts once on startup
init_db()
predictor: Optional[HousePricePredictor] = None
load_error: Optional[str] = None

try:
    predictor = HousePricePredictor(ARTIFACTS_DIR)
except Exception as exc:
    load_error = str(exc)


class PropertyInput(BaseModel):
    location: str = Field(..., min_length=1, max_length=120, description="Bengaluru locality name")
    area_type: str = Field(default="Super built-up Area", description="Area classification")
    total_sqft: float = Field(..., ge=300, le=15000, description="Total property area in sq. ft.")
    bhk: int = Field(..., ge=1, le=12, description="Number of bedrooms (BHK)")
    bath: int = Field(..., ge=1, le=14, description="Number of bathrooms")
    balcony: int = Field(default=1, ge=0, le=5, description="Number of balconies")
    is_ready_to_move: bool = Field(default=True, description="Whether property is ready to move")
    has_society: bool = Field(default=True, description="Whether property is in a named gated society")
    save_history: bool = Field(default=True, description="Store prediction in SQLite history")

    @field_validator("area_type")
    @classmethod
    def validate_area_type(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if cleaned not in AREA_TYPE_CATEGORIES:
            raise ValueError(f"area_type must be one of: {', '.join(AREA_TYPE_CATEGORIES)}")
        return cleaned

    @field_validator("location")
    @classmethod
    def validate_location(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("Location cannot be empty.")
        return cleaned

    @field_validator("bath")
    @classmethod
    def validate_bath_reasonable(cls, v: int, info) -> int:
        bhk = info.data.get("bhk")
        if bhk is not None and v > bhk + 3:
            raise ValueError(f"Bathroom count ({v}) seems unrealistically high for a {bhk} BHK property.")
        return v


class CompareRequest(BaseModel):
    property_a: PropertyInput
    property_b: PropertyInput


def require_predictor() -> HousePricePredictor:
    if predictor is None:
        raise HTTPException(
            status_code=503,
            detail=f"ML model artifacts are unavailable: {load_error or 'Run model training first.'}",
        )
    return predictor


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok" if predictor is not None else "degraded",
        "model_loaded": predictor is not None,
        "model_name": predictor.metrics["model_name"] if predictor else None,
        "dataset": predictor.metrics["dataset"]["name"] if predictor else None,
        "test_r2": predictor.metrics["test_metrics"]["r2"] if predictor else None,
    }


@app.get("/api/metadata")
def get_metadata() -> Dict[str, Any]:
    pred = require_predictor()
    return {
        "locations": pred.get_locations_metadata(),
        "area_types": pred.get_area_types(),
        "feature_bounds": pred.preprocessor.feature_bounds,
        "area_type_counts": pred.preprocessor.area_type_counts,
        "dataset_summary": {
            "name": pred.metrics["dataset"]["name"],
            "city": pred.metrics["dataset"]["city"],
            "currency": pred.metrics["dataset"]["currency"],
            "raw_rows": pred.metrics["dataset"]["raw_rows"],
            "train_rows": pred.metrics["dataset"]["train_rows"],
            "test_rows": pred.metrics["dataset"]["test_rows"],
            "n_locations": pred.metrics["dataset"]["n_locations"],
            "adapted_features_note": pred.metrics["dataset"]["adapted_features_note"],
        },
    }


@app.post("/api/predict")
def predict_price(payload: PropertyInput) -> Dict[str, Any]:
    pred = require_predictor()
    # Cross-check sqft/bhk ratio cleanly
    if payload.total_sqft / payload.bhk < 220:
        raise HTTPException(
            status_code=422,
            detail=f"Area ({payload.total_sqft:,.0f} sq.ft.) is too small for a {payload.bhk} BHK unit (< 220 sq.ft./BHK).",
        )

    result = pred.predict(payload.model_dump())
    if payload.save_history:
        saved = save_prediction(result)
        return saved
    return result


@app.post("/api/compare")
def compare_properties(payload: CompareRequest) -> Dict[str, Any]:
    pred = require_predictor()
    res_a = pred.predict(payload.property_a.model_dump())
    res_b = pred.predict(payload.property_b.model_dump())

    diff_lakhs = round(res_b["predicted_price_lakhs"] - res_a["predicted_price_lakhs"], 2)
    diff_pct = (
        round((diff_lakhs / res_a["predicted_price_lakhs"]) * 100.0, 1)
        if res_a["predicted_price_lakhs"] > 0
        else 0.0
    )
    pps_diff = round(res_b["price_per_sqft_inr"] - res_a["price_per_sqft_inr"], 0)

    return {
        "property_a": res_a,
        "property_b": res_b,
        "comparison": {
            "price_diff_lakhs": diff_lakhs,
            "price_diff_pct": diff_pct,
            "pps_diff_inr": pps_diff,
            "higher_price": "B" if diff_lakhs > 0 else ("A" if diff_lakhs < 0 else "Equal"),
            "better_value_per_sqft": "A" if res_a["price_per_sqft_inr"] < res_b["price_per_sqft_inr"] else ("B" if res_b["price_per_sqft_inr"] < res_a["price_per_sqft_inr"] else "Equal"),
        },
    }


@app.get("/api/history")
def get_history(
    search: Optional[str] = Query(default=None),
    area_type: Optional[str] = Query(default=None),
    bhk: Optional[int] = Query(default=None, ge=1, le=12),
    sort_by: str = Query(default="created_at"),
    sort_dir: str = Query(default="desc"),
    limit: int = Query(default=200, ge=1, le=500),
) -> Dict[str, Any]:
    items = list_predictions(
        search=search,
        area_type=area_type,
        bhk=bhk,
        sort_by=sort_by,
        sort_dir=sort_dir,
        limit=limit,
    )
    summary = get_history_summary()
    return {"items": items, "count": len(items), "summary": summary}


@app.delete("/api/history/{prediction_id}")
def remove_history_item(prediction_id: int) -> Dict[str, Any]:
    deleted = delete_prediction(prediction_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Prediction record #{prediction_id} not found.")
    return {"deleted": True, "id": prediction_id}


@app.get("/api/analytics")
def get_analytics() -> Dict[str, Any]:
    pred = require_predictor()
    history_summary = get_history_summary()
    return {
        "history_summary": history_summary,
        "model_metrics": {
            "model_name": pred.metrics["model_name"],
            "test_metrics": pred.metrics["test_metrics"],
            "train_metrics": pred.metrics["train_metrics"],
            "error_summary": pred.metrics["error_summary"],
            "hyperparameters": pred.metrics["hyperparameters"],
            "dataset": pred.metrics["dataset"],
        },
        "loss_curve": pred.metrics["loss_curve"],
        "actual_vs_predicted": pred.metrics["actual_vs_predicted"],
        "core_coefficients": pred.metrics["core_coefficients"],
        "top_positive_locations": pred.metrics["top_positive_locations"],
        "top_negative_locations": pred.metrics["top_negative_locations"],
        "model_comparison": pred.metrics["model_comparison"],
        "residual_histogram": pred.metrics["residual_histogram"],
    }


@app.get("/api/model-metrics")
def get_model_metrics() -> Dict[str, Any]:
    pred = require_predictor()
    return pred.metrics


ALLOWED_PLOTS = {
    "actual_vs_predicted": "actual_vs_predicted.png",
    "training_loss": "training_loss.png",
    "feature_coefficients": "feature_coefficients.png",
}


@app.get("/api/plots/{plot_name}")
def get_plot_image(plot_name: str):
    if plot_name not in ALLOWED_PLOTS:
        raise HTTPException(status_code=404, detail="Plot not found.")
    path: Path = ARTIFACTS_DIR / ALLOWED_PLOTS[plot_name]
    if not path.exists():
        raise HTTPException(status_code=404, detail="Plot image file not generated yet.")
    return FileResponse(str(path), media_type="image/png")
