"""
Data loading, cleaning, feature engineering, and feature encoding pipeline
for the Kaggle Bengaluru House Price Dataset (Bengaluru_House_Data.csv).

All transformations avoid data leakage:
- Train/test split occurs BEFORE learning location frequency maps, outlier bounds
  derived from price-per-sqft per location, imputation medians, and feature scaling.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

# Standard land-area unit conversions to square feet
UNIT_TO_SQFT = {
    "sq. meter": 10.7639,
    "sq. meters": 10.7639,
    "sq. yard": 9.0,
    "sq. yards": 9.0,
    "acres": 43560.0,
    "acre": 43560.0,
    "perch": 272.25,
    "cents": 435.6,
    "cent": 435.6,
    "guntha": 1089.0,
    "grounds": 2400.0,
    "ground": 2400.0,
}

BASE_NUMERIC_FEATURES = ["total_sqft", "bhk", "bath", "balcony", "is_ready_to_move", "has_society"]
AREA_TYPE_CATEGORIES = ["Super built-up Area", "Built-up Area", "Plot Area", "Carpet Area"]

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


def clean_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", str(text)).strip()


def parse_bhk(size_val: Any) -> Optional[int]:
    if pd.isna(size_val):
        return None
    match = re.search(r"(\d+)", str(size_val))
    if not match:
        return None
    bhk = int(match.group(1))
    return bhk if 1 <= bhk <= 16 else None


def parse_total_sqft(val: Any) -> Optional[float]:
    if pd.isna(val):
        return None
    s = str(val).strip()
    if not s:
        return None

    # Range format: "1200 - 1500"
    if "-" in s:
        parts = s.split("-")
        if len(parts) == 2:
            try:
                low = float(parts[0].strip())
                high = float(parts[1].strip())
                avg = (low + high) / 2.0
                return avg if avg > 0 else None
            except ValueError:
                return None

    # Plain number
    try:
        num = float(s)
        return num if num > 0 else None
    except ValueError:
        pass

    # Number with unit (e.g. "34.46Sq. Meter", "1Grounds")
    s_lower = s.lower()
    for unit, factor in UNIT_TO_SQFT.items():
        if s_lower.endswith(unit):
            num_part = s_lower[: -len(unit)].strip()
            try:
                return float(num_part) * factor
            except ValueError:
                return None
    return None


def clean_raw_dataset(csv_path: str | Path) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Perform deterministic, label-independent cleaning + domain sanity checks
    on Bengaluru_House_Data.csv. Returns cleaned dataframe and preprocessing log.
    """
    df_raw = pd.read_csv(csv_path)
    log: Dict[str, Any] = {
        "raw_rows": int(len(df_raw)),
        "raw_columns": list(df_raw.columns),
        "missing_values_raw": {k: int(v) for k, v in df_raw.isnull().sum().items()},
        "steps": [],
    }

    df = df_raw.copy()

    # Drop rows missing core target/predictor fields
    before = len(df)
    df = df.dropna(subset=["location", "size", "total_sqft", "price"])
    log["steps"].append(
        {"step": "Drop rows missing location, size, total_sqft, or price", "removed": int(before - len(df)), "remaining": int(len(df))}
    )

    # Normalize text fields
    df["location"] = df["location"].apply(clean_whitespace)
    df["area_type"] = df["area_type"].apply(clean_whitespace)
    df["availability"] = df["availability"].apply(clean_whitespace)

    # Derive numerical / binary features strictly from real columns
    df["bhk"] = df["size"].apply(parse_bhk)
    df["total_sqft_num"] = df["total_sqft"].apply(parse_total_sqft)
    df["is_ready_to_move"] = (df["availability"].str.lower() == "ready to move").astype(np.float64)
    df["has_society"] = (~df["society"].isna() & (df["society"].astype(str).str.strip() != "")).astype(np.float64)

    before = len(df)
    df = df.dropna(subset=["bhk", "total_sqft_num"])
    df["bhk"] = df["bhk"].astype(int)
    df["total_sqft"] = df["total_sqft_num"].astype(float)
    df = df.drop(columns=["total_sqft_num"])
    log["steps"].append(
        {"step": "Parse BHK integer and normalize total_sqft (ranges & land units)", "removed": int(before - len(df)), "remaining": int(len(df))}
    )

    # Remove physically implausible unit sizes (< 300 sqft/BHK or > 15,000 sqft residential outliers)
    before = len(df)
    df = df[(df["total_sqft"] / df["bhk"] >= 300) & (df["total_sqft"] >= 300) & (df["total_sqft"] <= 15000)]
    log["steps"].append(
        {"step": "Remove implausible area-to-BHK ratios (<300 sqft/BHK or >15,000 sqft)", "removed": int(before - len(df)), "remaining": int(len(df))}
    )

    # Clean bath outliers (missing values will be imputed using TRAIN medians)
    before = len(df)
    df = df[df["bath"].isna() | ((df["bath"] >= 1) & (df["bath"] <= df["bhk"] + 2))]
    log["steps"].append(
        {"step": "Remove anomalous bathroom counts (bath > bhk + 2)", "removed": int(before - len(df)), "remaining": int(len(df))}
    )

    # Price sanity check (positive numeric, trim extreme ultra-luxury mansions outside linear regime > ₹15 Cr? Let's keep realistic stats)
    df["price_per_sqft"] = (df["price"] * 100000.0) / df["total_sqft"]
    before = len(df)
    df = df[(df["price"] > 5) & (df["price_per_sqft"] >= 1500) & (df["price_per_sqft"] <= 25000)]
    log["steps"].append(
        {"step": "Remove extreme price-per-sqft entry errors (< ₹1,500 or > ₹25,000 / sq.ft.)", "removed": int(before - len(df)), "remaining": int(len(df))}
    )

    df = df.reset_index(drop=True)
    log["after_base_cleaning_rows"] = int(len(df))
    return df, log


def filter_location_pps_outliers(train_df: pd.DataFrame, std_multiplier: float = 1.5) -> Tuple[pd.DataFrame, int]:
    """
    Filter extreme price-per-sqft outliers within each location ON THE TRAINING SET ONLY
    (to prevent test leakage).
    """
    kept_frames = []
    for _, group in train_df.groupby("location"):
        if len(group) < 10:
            kept_frames.append(group)
            continue
        mean_pps = group["price_per_sqft"].mean()
        std_pps = group["price_per_sqft"].std()
        if pd.isna(std_pps) or std_pps < 1e-6:
            kept_frames.append(group)
            continue
        low = mean_pps - std_multiplier * std_pps
        high = mean_pps + std_multiplier * std_pps
        kept_frames.append(group[(group["price_per_sqft"] >= low) & (group["price_per_sqft"] <= high)])
    filtered = pd.concat(kept_frames, ignore_index=True)
    removed = int(len(train_df) - len(filtered))
    return filtered, removed


class FeaturePreprocessor:
    """
    Encodes cleaned Bengaluru property dataframes into standardized NumPy feature matrices
    for both training and single-row API inference.
    """

    def __init__(self, min_location_count: int = 10) -> None:
        self.min_location_count = int(min_location_count)
        self.bath_median_by_bhk: Dict[int, float] = {}
        self.bath_global_median: float = 2.0
        self.balcony_global_median: float = 2.0

        self.kept_locations: List[str] = []
        self.location_stats: Dict[str, Dict[str, float]] = {}
        self.reference_area_type: str = AREA_TYPE_CATEGORIES[0]  # Dropped for dummy trap avoidance
        self.reference_location: str = "Other"

        self.feature_names: List[str] = []
        self.numeric_indices: List[int] = []
        self.num_means: Optional[np.ndarray] = None
        self.num_stds: Optional[np.ndarray] = None
        self.feature_bounds: Dict[str, Dict[str, float]] = {}
        self.area_type_counts: Dict[str, int] = {}

    def _canonical_location(self, loc: str) -> str:
        loc_clean = clean_whitespace(loc)
        return loc_clean if loc_clean in self.kept_locations else "Other"

    def fit(self, train_df: pd.DataFrame) -> "FeaturePreprocessor":
        df = train_df.copy()

        # Imputation statistics learned ONLY from train
        self.bath_global_median = float(df["bath"].median())
        self.balcony_global_median = float(round(df["balcony"].median()))
        self.bath_median_by_bhk = {
            int(k): float(v)
            for k, v in df.groupby("bhk")["bath"].median().dropna().to_dict().items()
        }

        # Location frequency thresholding learned ONLY from train
        loc_counts = df["location"].value_counts()
        self.kept_locations = sorted(loc_counts[loc_counts >= self.min_location_count].index.tolist())

        # Compute descriptive market stats per location from train set (for UI metadata/transparency)
        df["loc_grouped"] = df["location"].apply(self._canonical_location)
        for loc_name, grp in df.groupby("loc_grouped"):
            self.location_stats[str(loc_name)] = {
                "count": int(len(grp)),
                "median_price_lakhs": round(float(grp["price"].median()), 2),
                "median_pps": round(float(grp["price_per_sqft"].median()), 0),
                "median_sqft": round(float(grp["total_sqft"].median()), 0),
            }

        self.area_type_counts = {
            str(k): int(v) for k, v in df["area_type"].value_counts().to_dict().items()
        }

        # Build feature column order:
        # 1) Numeric features (standardized via Z-score)
        # 2) Area type one-hot (excluding reference category Super built-up Area)
        # 3) Location one-hot (excluding reference category "Other")
        self.feature_names = list(BASE_NUMERIC_FEATURES)
        for at in AREA_TYPE_CATEGORIES:
            if at != self.reference_area_type:
                self.feature_names.append(f"area_type::{at}")
        for loc in self.kept_locations:
            self.feature_names.append(f"location::{loc}")

        self.numeric_indices = list(range(len(BASE_NUMERIC_FEATURES)))

        # Compute Z-score mean & std for numeric features (keep binary 0/1 standardized too?
        # Standardizing ALL numeric columns puts every gradient on a balanced scale!)
        filled_df = self._fill_missing(df)
        X_num = filled_df[BASE_NUMERIC_FEATURES].to_numpy(dtype=np.float64)
        self.num_means = np.mean(X_num, axis=0)
        stds = np.std(X_num, axis=0)
        stds[stds < 1e-12] = 1.0
        self.num_stds = stds

        # Record real data bounds for validation & UI guidance
        for col in ["total_sqft", "bhk", "bath", "balcony"]:
            self.feature_bounds[col] = {
                "min": round(float(filled_df[col].min()), 1),
                "max": round(float(filled_df[col].max()), 1),
                "median": round(float(filled_df[col].median()), 1),
                "p5": round(float(np.percentile(filled_df[col], 5)), 1),
                "p95": round(float(np.percentile(filled_df[col], 95)), 1),
            }
        self.feature_bounds["price_lakhs"] = {
            "min": round(float(filled_df["price"].min()), 2),
            "max": round(float(filled_df["price"].max()), 2),
            "median": round(float(filled_df["price"].median()), 2),
            "mean": round(float(filled_df["price"].mean()), 2),
        }
        return self

    def _fill_missing(self, df: pd.DataFrame) -> pd.DataFrame:
        out = df.copy()
        if out["bath"].isna().any():
            out["bath"] = out.apply(
                lambda r: self.bath_median_by_bhk.get(int(r["bhk"]), self.bath_global_median)
                if pd.isna(r["bath"])
                else r["bath"],
                axis=1,
            )
        out["balcony"] = out["balcony"].fillna(self.balcony_global_median)
        return out

    def transform(self, df: pd.DataFrame) -> np.ndarray:
        if self.num_means is None or self.num_stds is None:
            raise ValueError("FeaturePreprocessor must be fitted before transform().")
        filled = self._fill_missing(df)
        n_rows = len(filled)
        n_cols = len(self.feature_names)
        X = np.zeros((n_rows, n_cols), dtype=np.float64)

        # Standardized numeric block
        X_num = filled[BASE_NUMERIC_FEATURES].to_numpy(dtype=np.float64)
        X[:, : len(BASE_NUMERIC_FEATURES)] = (X_num - self.num_means) / self.num_stds

        col_idx_map = {name: i for i, name in enumerate(self.feature_names)}

        # Area type one-hot
        for row_i, at in enumerate(filled["area_type"].astype(str).tolist()):
            at_clean = clean_whitespace(at)
            key = f"area_type::{at_clean}"
            if key in col_idx_map:
                X[row_i, col_idx_map[key]] = 1.0

        # Location one-hot
        for row_i, loc in enumerate(filled["location"].astype(str).tolist()):
            canon = self._canonical_location(loc)
            key = f"location::{canon}"
            if key in col_idx_map:
                X[row_i, col_idx_map[key]] = 1.0

        return X

    def transform_single(self, payload: Dict[str, Any]) -> Tuple[np.ndarray, str]:
        """Transform a single user property dict into a 1D feature vector + canonical location."""
        loc_raw = clean_whitespace(payload["location"])
        canon_loc = self._canonical_location(loc_raw)
        row = pd.DataFrame(
            [
                {
                    "location": canon_loc,
                    "area_type": clean_whitespace(payload.get("area_type", "Super built-up Area")),
                    "total_sqft": float(payload["total_sqft"]),
                    "bhk": int(payload["bhk"]),
                    "bath": float(payload["bath"]),
                    "balcony": float(payload["balcony"]),
                    "is_ready_to_move": 1.0 if bool(payload.get("is_ready_to_move", True)) else 0.0,
                    "has_society": 1.0 if bool(payload.get("has_society", True)) else 0.0,
                }
            ]
        )
        return self.transform(row)[0], canon_loc

    def save(self, path: str | Path) -> None:
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "min_location_count": self.min_location_count,
            "bath_median_by_bhk": {str(k): v for k, v in self.bath_median_by_bhk.items()},
            "bath_global_median": self.bath_global_median,
            "balcony_global_median": self.balcony_global_median,
            "kept_locations": self.kept_locations,
            "location_stats": self.location_stats,
            "reference_area_type": self.reference_area_type,
            "reference_location": self.reference_location,
            "feature_names": self.feature_names,
            "numeric_indices": self.numeric_indices,
            "num_means": self.num_means.tolist() if self.num_means is not None else [],
            "num_stds": self.num_stds.tolist() if self.num_stds is not None else [],
            "feature_bounds": self.feature_bounds,
            "area_type_counts": self.area_type_counts,
        }
        target.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "FeaturePreprocessor":
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        prep = cls(min_location_count=data["min_location_count"])
        prep.bath_median_by_bhk = {int(k): float(v) for k, v in data["bath_median_by_bhk"].items()}
        prep.bath_global_median = float(data["bath_global_median"])
        prep.balcony_global_median = float(data["balcony_global_median"])
        prep.kept_locations = list(data["kept_locations"])
        prep.location_stats = dict(data["location_stats"])
        prep.reference_area_type = data["reference_area_type"]
        prep.reference_location = data["reference_location"]
        prep.feature_names = list(data["feature_names"])
        prep.numeric_indices = list(data["numeric_indices"])
        prep.num_means = np.array(data["num_means"], dtype=np.float64)
        prep.num_stds = np.array(data["num_stds"], dtype=np.float64)
        prep.feature_bounds = dict(data["feature_bounds"])
        prep.area_type_counts = dict(data.get("area_type_counts", {}))
        return prep
