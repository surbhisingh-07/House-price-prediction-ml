"""
Training script for HousePrice AI.
Trains the from-scratch NumPy LinearRegressionGD model on Bengaluru_House_Data.csv,
benchmarks against scikit-learn (comparison only), saves trained parameters & real
evaluation artifacts, and generates Matplotlib charts.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression as SklearnLinearRegression
from sklearn.linear_model import Ridge as SklearnRidge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from model.linear_regression import LinearRegressionGD
from model.preprocessing import (
    BASE_NUMERIC_FEATURES,
    FeaturePreprocessor,
    clean_raw_dataset,
    filter_location_pps_outliers,
)

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_PATH = BASE_DIR / "dataset" / "Bengaluru_House_Data.csv"
ARTIFACTS_DIR = BASE_DIR / "artifacts"

FEATURE_DISPLAY_LABELS = {
    "total_sqft": "Property Area (sq. ft.)",
    "bhk": "Bedrooms (BHK)",
    "bath": "Bathrooms",
    "balcony": "Balconies",
    "is_ready_to_move": "Ready to Move Status",
    "has_society": "Named Gated Society",
    "area_type::Built-up Area": "Built-up Area Type",
    "area_type::Plot Area": "Independent Plot Area",
    "area_type::Carpet Area": "Carpet Area Type",
}


def human_feature_name(raw_name: str) -> str:
    if raw_name in FEATURE_DISPLAY_LABELS:
        return FEATURE_DISPLAY_LABELS[raw_name]
    if raw_name.startswith("location::"):
        return f"Location: {raw_name.split('::', 1)[1]}"
    if raw_name.startswith("area_type::"):
        return f"Area: {raw_name.split('::', 1)[1]}"
    return raw_name


def save_matplotlib_charts(
    y_test: np.ndarray,
    y_pred: np.ndarray,
    cost_history: List[Dict[str, float]],
    val_cost_history: List[Dict[str, float]],
    feature_names: List[str],
    weights: np.ndarray,
    output_dir: Path,
) -> None:
    plt.rcParams.update(
        {
            "figure.facecolor": "#ffffff",
            "axes.facecolor": "#f8fafc",
            "axes.edgecolor": "#cbd5e1",
            "axes.grid": True,
            "grid.color": "#e2e8f0",
            "grid.linestyle": "--",
            "grid.alpha": 0.8,
            "font.family": "sans-serif",
        }
    )

    # 1. Actual vs Predicted
    fig, ax = plt.subplots(figsize=(7.5, 5.2), dpi=140)
    limit = float(max(np.percentile(y_test, 99), np.percentile(y_pred, 99))) * 1.05
    mask = (y_test <= limit) & (y_pred <= limit)
    ax.scatter(y_test[mask], y_pred[mask], alpha=0.45, s=22, color="#0f2b5c", edgecolors="none", label="Test Properties")
    ax.plot([0, limit], [0, limit], color="#10b981", linewidth=2.2, linestyle="--", label="Ideal Fit (y = x)")
    ax.set_title("Actual vs. Predicted House Prices (Test Set)", fontsize=13, fontweight="bold", color="#0f172a", pad=12)
    ax.set_xlabel("Actual Price (₹ Lakhs)", fontsize=10.5, color="#334155")
    ax.set_ylabel("Predicted Price (₹ Lakhs)", fontsize=10.5, color="#334155")
    ax.legend(frameon=True, facecolor="#ffffff", edgecolor="#e2e8f0")
    fig.tight_layout()
    fig.savefig(output_dir / "actual_vs_predicted.png")
    plt.close(fig)

    # 2. Training Loss Curve
    iters = [p["iteration"] for p in cost_history]
    train_mse = [p["mse"] for p in cost_history]
    val_mse = [p["mse"] for p in val_cost_history]
    fig, ax = plt.subplots(figsize=(7.5, 4.8), dpi=140)
    ax.plot(iters, train_mse, color="#0f2b5c", linewidth=2.2, label="Train MSE")
    if len(val_mse) == len(iters):
        ax.plot(iters, val_mse, color="#10b981", linewidth=2.0, linestyle="--", label="Validation/Test MSE")
    ax.set_title("Gradient Descent Training Loss Over Iterations", fontsize=13, fontweight="bold", color="#0f172a", pad=12)
    ax.set_xlabel("Iteration", fontsize=10.5, color="#334155")
    ax.set_ylabel("Mean Squared Error (₹ Lakhs²)", fontsize=10.5, color="#334155")
    ax.legend(frameon=True, facecolor="#ffffff", edgecolor="#e2e8f0")
    fig.tight_layout()
    fig.savefig(output_dir / "training_loss.png")
    plt.close(fig)

    # 3. Core Feature Coefficients
    core_pairs = [
        (human_feature_name(name), float(w))
        for name, w in zip(feature_names, weights)
        if not name.startswith("location::")
    ]
    core_pairs.sort(key=lambda x: x[1])
    labels = [p[0] for p in core_pairs]
    vals = [p[1] for p in core_pairs]
    colors = ["#059669" if v >= 0 else "#dc2626" for v in vals]

    fig, ax = plt.subplots(figsize=(8.0, 4.8), dpi=140)
    ax.barh(labels, vals, color=colors, height=0.62)
    ax.axvline(0, color="#475569", linewidth=1.0)
    ax.set_title("Standardized Feature Coefficients (NumPy Linear Regression)", fontsize=12.5, fontweight="bold", color="#0f172a", pad=12)
    ax.set_xlabel("Weight Impact on Price (₹ Lakhs per std unit / indicator)", fontsize=10, color="#334155")
    fig.tight_layout()
    fig.savefig(output_dir / "feature_coefficients.png")
    plt.close(fig)


def build_residual_histogram(residuals: np.ndarray, bins: int = 24) -> List[Dict[str, Any]]:
    # Clip visual tails to 1st–99th percentile so bins remain readable
    low, high = float(np.percentile(residuals, 1)), float(np.percentile(residuals, 99))
    clipped = residuals[(residuals >= low) & (residuals <= high)]
    counts, edges = np.histogram(clipped, bins=bins)
    hist = []
    for c, e0, e1 in zip(counts, edges[:-1], edges[1:]):
        mid = (e0 + e1) / 2.0
        hist.append(
            {
                "range": f"{e0:.0f} to {e1:.0f}",
                "midpoint": round(float(mid), 1),
                "count": int(c),
            }
        )
    return hist


def train_pipeline() -> Dict[str, Any]:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Loading dataset from: {DATASET_PATH}")
    df_clean, prep_log = clean_raw_dataset(DATASET_PATH)

    # Reproducible 80/20 split using NumPy BEFORE any target/location-dependent steps
    rng = np.random.default_rng(42)
    indices = rng.permutation(len(df_clean))
    split_idx = int(0.8 * len(df_clean))
    train_idx = indices[:split_idx]
    test_idx = indices[split_idx:]

    train_df = df_clean.iloc[train_idx].copy().reset_index(drop=True)
    test_df = df_clean.iloc[test_idx].copy().reset_index(drop=True)

    # Remove per-location extreme price-per-sqft outliers on TRAIN ONLY (no leakage)
    train_df, removed_train_outliers = filter_location_pps_outliers(train_df, std_multiplier=1.5)
    prep_log["steps"].append(
        {
            "step": "Remove per-location price/sqft outliers (>1.5σ) on TRAIN split only",
            "removed": int(removed_train_outliers),
            "remaining": int(len(train_df)),
        }
    )
    prep_log["train_rows"] = int(len(train_df))
    prep_log["test_rows"] = int(len(test_df))

    # Fit preprocessor strictly on train_df
    preprocessor = FeaturePreprocessor(min_location_count=10)
    preprocessor.fit(train_df)

    X_train = preprocessor.transform(train_df)
    y_train = train_df["price"].to_numpy(dtype=np.float64)

    X_test = preprocessor.transform(test_df)
    y_test = test_df["price"].to_numpy(dtype=np.float64)

    print(f"Training matrix shape: {X_train.shape} | Test matrix shape: {X_test.shape}")
    print(f"Kept locations (>=10 train listings): {len(preprocessor.kept_locations)}")

    # Train FROM-SCRATCH NumPy Gradient Descent Linear Regression
    # Small L2 regularization stabilizes rare one-hot location weights
    model = LinearRegressionGD(
        learning_rate=0.25,
        n_iterations=8000,
        l2_penalty=2.0,
        log_every=100,
        tolerance=1e-10,
        random_state=42,
    )
    model.fit(X_train, y_train, X_val=X_test, y_val=y_test)

    y_pred_train = model.predict(X_train)
    y_pred_test = model.predict(X_test)

    train_metrics = LinearRegressionGD.evaluate(y_train, y_pred_train)
    test_metrics = LinearRegressionGD.evaluate(y_test, y_pred_test)

    # Cross-check NumPy metrics against sklearn.metrics
    sk_mae = float(mean_absolute_error(y_test, y_pred_test))
    sk_mse = float(mean_squared_error(y_test, y_pred_test))
    sk_rmse = float(np.sqrt(sk_mse))
    sk_r2 = float(r2_score(y_test, y_pred_test))

    print("\n--- NumPy Gradient Descent Linear Regression (From Scratch) ---")
    print(f"Converged at iteration: {model.converged_at}")
    print(f"Train Metrics (Lakhs): {train_metrics}")
    print(f"Test  Metrics (Lakhs): {test_metrics}")
    print(f"Sklearn metric cross-check -> MAE={sk_mae:.4f}, MSE={sk_mse:.4f}, RMSE={sk_rmse:.4f}, R2={sk_r2:.4f}")

    # Comparison benchmarks using Scikit-learn (STRICTLY for comparison, NOT used for predictions)
    sk_ols = SklearnLinearRegression()
    sk_ols.fit(X_train, y_train)
    ols_pred = sk_ols.predict(X_test)
    ols_metrics = LinearRegressionGD.evaluate(y_test, ols_pred)

    sk_ridge = SklearnRidge(alpha=2.0)
    sk_ridge.fit(X_train, y_train)
    ridge_pred = sk_ridge.predict(X_test)
    ridge_metrics = LinearRegressionGD.evaluate(y_test, ridge_pred)

    sk_rf = RandomForestRegressor(n_estimators=80, max_depth=16, random_state=42, n_jobs=-1)
    sk_rf.fit(X_train, y_train)
    rf_pred = sk_rf.predict(X_test)
    rf_metrics = LinearRegressionGD.evaluate(y_test, rf_pred)

    print("\n--- Scikit-Learn Benchmark Comparison (Test Set) ---")
    print(f"OLS LinearRegression : {ols_metrics}")
    print(f"Ridge (alpha=2.0)    : {ridge_metrics}")
    print(f"RandomForest (80t)   : {rf_metrics}")

    # Save model & preprocessor
    model.save(ARTIFACTS_DIR / "model_params.json")
    preprocessor.save(ARTIFACTS_DIR / "preprocessor.json")

    # Build real sample scatter points for interactive Recharts (deterministic subsample up to 240 points)
    scatter_indices = np.linspace(0, len(y_test) - 1, min(240, len(y_test)), dtype=int)
    actual_vs_predicted = []
    for idx in scatter_indices:
        row = test_df.iloc[int(idx)]
        actual_val = float(y_test[int(idx)])
        pred_val = float(y_pred_test[int(idx)])
        actual_vs_predicted.append(
            {
                "location": str(row["location"]),
                "bhk": int(row["bhk"]),
                "sqft": round(float(row["total_sqft"]), 0),
                "actual": round(actual_val, 2),
                "predicted": round(pred_val, 2),
                "error": round(pred_val - actual_val, 2),
            }
        )

    # Combine train + val loss curves for chart
    val_map = {p["iteration"]: p["mse"] for p in model.val_cost_history}
    loss_curve = [
        {
            "iteration": int(p["iteration"]),
            "train_mse": round(float(p["mse"]), 2),
            "val_mse": round(float(val_map.get(p["iteration"], p["mse"])), 2),
            "train_rmse": round(float(p["rmse"]), 2),
        }
        for p in model.cost_history
    ]

    # Feature coefficients (core + top positive/negative locations)
    weights = model.weights
    core_coefficients = []
    location_coefficients = []
    for name, w in zip(preprocessor.feature_names, weights):
        entry = {
            "feature": name,
            "label": human_feature_name(name),
            "weight": round(float(w), 4),
            "abs_weight": round(abs(float(w)), 4),
            "type": "location" if name.startswith("location::") else ("area_type" if name.startswith("area_type::") else "numeric"),
        }
        if name.startswith("location::"):
            entry["location"] = name.split("::", 1)[1]
            location_coefficients.append(entry)
        else:
            core_coefficients.append(entry)

    core_coefficients.sort(key=lambda x: x["abs_weight"], reverse=True)
    location_sorted = sorted(location_coefficients, key=lambda x: x["weight"], reverse=True)
    top_positive_locations = location_sorted[:12]
    top_negative_locations = sorted(location_coefficients, key=lambda x: x["weight"])[:12]

    # Residual statistics on test set
    residuals = y_test - y_pred_test
    residual_hist = build_residual_histogram(residuals)
    within_25_pct = float(np.mean(np.abs(residuals) / np.maximum(y_test, 1e-6) <= 0.25) * 100.0)
    within_15_pct = float(np.mean(np.abs(residuals) / np.maximum(y_test, 1e-6) <= 0.15) * 100.0)

    # Save Matplotlib PNGs
    save_matplotlib_charts(
        y_test=y_test,
        y_pred=y_pred_test,
        cost_history=model.cost_history,
        val_cost_history=model.val_cost_history,
        feature_names=preprocessor.feature_names,
        weights=weights,
        output_dir=ARTIFACTS_DIR,
    )

    metrics_payload: Dict[str, Any] = {
        "model_name": "NumPy Linear Regression (Batch Gradient Descent)",
        "algorithm": "Multiple Linear Regression with L2 Regularization (From Scratch in NumPy)",
        "dataset": {
            "name": "Kaggle Bengaluru House Price Dataset",
            "file": "Bengaluru_House_Data.csv",
            "currency": "INR (₹ Lakhs)",
            "city": "Bengaluru, Karnataka, India",
            "raw_rows": prep_log["raw_rows"],
            "cleaned_rows": prep_log["after_base_cleaning_rows"],
            "train_rows": prep_log["train_rows"],
            "test_rows": prep_log["test_rows"],
            "n_features_encoded": int(X_train.shape[1]),
            "n_locations": len(preprocessor.kept_locations),
            "reference_location": preprocessor.reference_location,
            "reference_area_type": preprocessor.reference_area_type,
            "preprocessing_log": prep_log,
            "feature_bounds": preprocessor.feature_bounds,
            "adapted_features_note": (
                "To keep predictions strictly grounded in real data with zero invented coefficients, "
                "the model uses the exact verified features present in Bengaluru_House_Data.csv: "
                "location, total_sqft, bhk (bedrooms), bath (bathrooms), balcony, area_type, "
                "is_ready_to_move (from availability), and has_society (from named society column). "
                "Fields not recorded in this dataset (floors, property age, parking spaces, nearby facilities score) "
                "are intentionally excluded rather than fabricated."
            ),
        },
        "hyperparameters": {
            "learning_rate": model.learning_rate,
            "n_iterations": model.n_iterations,
            "converged_at": model.converged_at,
            "l2_penalty": model.l2_penalty,
            "bias_lakhs": round(float(model.bias), 4),
            "scaling": "Z-score Standardization (NumPy, fit on train only)",
            "cost_function": "Mean Squared Error (MSE) + optional L2 Ridge penalty",
            "train_test_split": "80% train / 20% test (seed=42, zero leakage)",
        },
        "train_metrics": train_metrics,
        "test_metrics": test_metrics,
        "error_summary": {
            "within_15_pct": round(within_15_pct, 1),
            "within_25_pct": round(within_25_pct, 1),
            "median_abs_error_lakhs": round(float(np.median(np.abs(residuals))), 2),
            "std_residual_lakhs": round(float(np.std(residuals)), 2),
            "mae_inr": round(float(test_metrics["mae"] * 100000), 0),
            "rmse_inr": round(float(test_metrics["rmse"] * 100000), 0),
        },
        "model_comparison": [
            {
                "name": "NumPy Linear Regression (Main)",
                "library": "From Scratch (NumPy)",
                "is_main": True,
                **test_metrics,
            },
            {
                "name": "OLS Linear Regression",
                "library": "scikit-learn (Benchmark)",
                "is_main": False,
                **ols_metrics,
            },
            {
                "name": "Ridge Regression (α=2.0)",
                "library": "scikit-learn (Benchmark)",
                "is_main": False,
                **ridge_metrics,
            },
            {
                "name": "Random Forest (80 trees)",
                "library": "scikit-learn (Benchmark)",
                "is_main": False,
                **rf_metrics,
            },
        ],
        "core_coefficients": core_coefficients,
        "top_positive_locations": top_positive_locations,
        "top_negative_locations": top_negative_locations,
        "loss_curve": loss_curve,
        "actual_vs_predicted": actual_vs_predicted,
        "residual_histogram": residual_hist,
    }

    (ARTIFACTS_DIR / "metrics.json").write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")
    print(f"\nSaved artifacts to: {ARTIFACTS_DIR}")
    return metrics_payload


if __name__ == "__main__":
    train_pipeline()
