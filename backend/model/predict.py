"""
Inference engine for HousePrice AI.
Loads the pre-trained NumPy LinearRegressionGD parameters and FeaturePreprocessor
from disk so the API never needs to retrain on startup.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import numpy as np

from model.linear_regression import LinearRegressionGD
from model.preprocessing import AREA_TYPE_CATEGORIES, FeaturePreprocessor, human_feature_name
from utils.formatters import format_inr, format_lakhs_short

BASE_DIR = Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"


class HousePricePredictor:
    def __init__(self, artifacts_dir: Path = ARTIFACTS_DIR) -> None:
        self.artifacts_dir = Path(artifacts_dir)
        model_path = self.artifacts_dir / "model_params.json"
        prep_path = self.artifacts_dir / "preprocessor.json"
        metrics_path = self.artifacts_dir / "metrics.json"

        if not (model_path.exists() and prep_path.exists() and metrics_path.exists()):
            raise FileNotFoundError(
                f"Trained artifacts missing in {self.artifacts_dir}. Run `python -m model.train` first."
            )

        self.model = LinearRegressionGD.load(model_path)
        self.preprocessor = FeaturePreprocessor.load(prep_path)
        self.metrics: Dict[str, Any] = json.loads(metrics_path.read_text(encoding="utf-8"))

        # Precompute typical median RMSE for uncertainty band
        self.test_rmse_lakhs = float(self.metrics["test_metrics"]["rmse"])
        self.test_mae_lakhs = float(self.metrics["test_metrics"]["mae"])
        self.test_mape_pct = float(self.metrics["test_metrics"]["mape"])

    def get_locations_metadata(self) -> List[Dict[str, Any]]:
        locations = list(self.preprocessor.kept_locations)
        if "Other" not in locations:
            locations.append("Other")
        result = []
        for loc in sorted(locations, key=lambda x: (x == "Other", x.lower())):
            stats = self.preprocessor.location_stats.get(
                loc, {"count": 0, "median_price_lakhs": 0.0, "median_pps": 0.0, "median_sqft": 0.0}
            )
            result.append({"name": loc, **stats})
        return result

    def get_area_types(self) -> List[str]:
        return list(AREA_TYPE_CATEGORIES)

    def predict(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        x_vec, canonical_location = self.preprocessor.transform_single(payload)
        raw_pred_lakhs, contributions = self.model.explain_prediction(x_vec)

        # Apply physical floor only if linear extrapolation yields an impossible negative price
        was_floored = False
        pred_lakhs = float(raw_pred_lakhs)
        min_dataset_price = float(self.preprocessor.feature_bounds["price_lakhs"]["min"])
        if pred_lakhs < min_dataset_price:
            pred_lakhs = min_dataset_price
            was_floored = True

        total_sqft = float(payload["total_sqft"])
        pred_inr = pred_lakhs * 100000.0
        price_per_sqft = pred_inr / total_sqft

        # Honest uncertainty range based on REAL test-set MAE (narrower, typical error)
        # Note: Linear models produce wider relative errors on extreme sizes or rare locations.
        band_half = max(self.test_mae_lakhs, pred_lakhs * (self.test_mape_pct / 100.0) * 0.75)
        low_lakhs = max(min_dataset_price * 0.85, pred_lakhs - band_half)
        high_lakhs = pred_lakhs + band_half

        # Build exact additive contribution breakdown (shows active non-trivial terms)
        feature_breakdown: List[Dict[str, Any]] = []
        for i, (feat_name, contrib) in enumerate(zip(self.preprocessor.feature_names, contributions)):
            # Always include numeric features; include active one-hot indicators only
            is_numeric = i < 6
            if is_numeric or abs(float(x_vec[i])) > 1e-8:
                feature_breakdown.append(
                    {
                        "feature": feat_name,
                        "label": human_feature_name(feat_name),
                        "contribution_lakhs": round(float(contrib), 2),
                        "contribution_inr": round(float(contrib * 100000.0), 0),
                        "contribution_formatted": format_lakhs_short(float(contrib)),
                        "direction": "increase" if contrib >= 0 else "decrease",
                    }
                )
        feature_breakdown.sort(key=lambda d: abs(d["contribution_lakhs"]), reverse=True)

        # Market benchmark from real training data for this location
        loc_stats = self.preprocessor.location_stats.get(
            canonical_location, {"count": 0, "median_price_lakhs": 0.0, "median_pps": 0.0, "median_sqft": 0.0}
        )

        # Check extrapolation warnings for honest transparency
        warnings: List[str] = []
        if canonical_location == "Other" and payload["location"].strip() != "Other":
            warnings.append(
                f"'{payload['location']}' had fewer than {self.preprocessor.min_location_count} listings in the training split and was mapped to the reference 'Other' baseline."
            )
        sqft_bounds = self.preprocessor.feature_bounds["total_sqft"]
        if total_sqft < sqft_bounds["p5"] or total_sqft > sqft_bounds["p95"]:
            warnings.append(
                f"Area ({total_sqft:,.0f} sq.ft.) lies outside the 5th–95th percentile of training homes ({sqft_bounds['p5']:,.0f}–{sqft_bounds['p95']:,.0f} sq.ft.); linear extrapolation may carry higher error."
            )
        if was_floored:
            warnings.append(
                f"Raw linear extrapolation ({raw_pred_lakhs:.2f} L) fell below the minimum observed training price ({min_dataset_price:.2f} L) and was clamped for realism."
            )

        return {
            "predicted_price_lakhs": round(pred_lakhs, 2),
            "predicted_price_inr": round(pred_inr, 0),
            "predicted_price_formatted": format_lakhs_short(pred_lakhs),
            "predicted_price_inr_formatted": format_inr(pred_inr),
            "raw_model_output_lakhs": round(float(raw_pred_lakhs), 2),
            "price_per_sqft_inr": round(price_per_sqft, 0),
            "price_per_sqft_formatted": format_inr(price_per_sqft),
            "base_price_lakhs": round(float(self.model.bias), 2),
            "estimate_range": {
                "low_lakhs": round(low_lakhs, 2),
                "high_lakhs": round(high_lakhs, 2),
                "low_formatted": format_lakhs_short(low_lakhs),
                "high_formatted": format_lakhs_short(high_lakhs),
                "basis": f"Based on real test-set MAE ({format_lakhs_short(self.test_mae_lakhs)}) and MAPE ({self.test_mape_pct:.1f}%)",
            },
            "canonical_location": canonical_location,
            "location_market_stats": loc_stats,
            "feature_breakdown": feature_breakdown,
            "warnings": warnings,
            "input_summary": {
                "location": payload["location"],
                "area_type": payload.get("area_type", "Super built-up Area"),
                "total_sqft": total_sqft,
                "bhk": int(payload["bhk"]),
                "bath": int(payload["bath"]),
                "balcony": int(payload["balcony"]),
                "is_ready_to_move": bool(payload.get("is_ready_to_move", True)),
                "has_society": bool(payload.get("has_society", True)),
            },
            "confidence_note": (
                f"Estimated by a from-scratch NumPy Linear Regression model (test R² = {self.metrics['test_metrics']['r2']:.3f}, "
                f"MAE = {format_lakhs_short(self.test_mae_lakhs)}). Because real estate pricing depends on unrecorded factors "
                "such as exact street, floor level, building age, furnishing, parking, and interior quality, treat this as a "
                "data-driven baseline rather than a formal appraisal."
            ),
        }
