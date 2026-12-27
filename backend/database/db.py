"""
SQLite database layer for storing and querying prediction history.
"""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent.parent
BUNDLED_DB_PATH = BASE_DIR / "database" / "predictions.db"

# On Vercel Serverless Functions the deployment bundle is read-only; copy the seeded DB to /tmp.
if os.environ.get("VERCEL"):
    DB_PATH = Path("/tmp/predictions.db")
    if not DB_PATH.exists() and BUNDLED_DB_PATH.exists():
        try:
            shutil.copyfile(BUNDLED_DB_PATH, DB_PATH)
        except OSError:
            pass
else:
    DB_PATH = BUNDLED_DB_PATH


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DB_PATH) -> None:
    with get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                location TEXT NOT NULL,
                canonical_location TEXT NOT NULL,
                area_type TEXT NOT NULL,
                total_sqft REAL NOT NULL,
                bhk INTEGER NOT NULL,
                bath INTEGER NOT NULL,
                balcony INTEGER NOT NULL,
                is_ready_to_move INTEGER NOT NULL,
                has_society INTEGER NOT NULL,
                predicted_price_lakhs REAL NOT NULL,
                predicted_price_inr REAL NOT NULL,
                price_per_sqft_inr REAL NOT NULL,
                range_low_lakhs REAL NOT NULL,
                range_high_lakhs REAL NOT NULL,
                feature_breakdown_json TEXT NOT NULL
            )
            """
        )
        conn.commit()


def save_prediction(result: Dict[str, Any], db_path: Path = DB_PATH) -> Dict[str, Any]:
    inp = result["input_summary"]
    rng = result["estimate_range"]
    created_at = datetime.now(timezone.utc).isoformat()
    breakdown_json = json.dumps(result["feature_breakdown"])

    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO predictions (
                created_at, location, canonical_location, area_type,
                total_sqft, bhk, bath, balcony, is_ready_to_move, has_society,
                predicted_price_lakhs, predicted_price_inr, price_per_sqft_inr,
                range_low_lakhs, range_high_lakhs, feature_breakdown_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                created_at,
                inp["location"],
                result["canonical_location"],
                inp["area_type"],
                float(inp["total_sqft"]),
                int(inp["bhk"]),
                int(inp["bath"]),
                int(inp["balcony"]),
                1 if inp["is_ready_to_move"] else 0,
                1 if inp["has_society"] else 0,
                float(result["predicted_price_lakhs"]),
                float(result["predicted_price_inr"]),
                float(result["price_per_sqft_inr"]),
                float(rng["low_lakhs"]),
                float(rng["high_lakhs"]),
                breakdown_json,
            ),
        )
        conn.commit()
        new_id = int(cur.lastrowid)

    return {"id": new_id, "created_at": created_at, **result}


def _row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["is_ready_to_move"] = bool(d["is_ready_to_move"])
    d["has_society"] = bool(d["has_society"])
    try:
        d["feature_breakdown"] = json.loads(d.pop("feature_breakdown_json"))
    except Exception:
        d["feature_breakdown"] = []
    return d


def list_predictions(
    search: Optional[str] = None,
    area_type: Optional[str] = None,
    bhk: Optional[int] = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    limit: int = 200,
    db_path: Path = DB_PATH,
) -> List[Dict[str, Any]]:
    allowed_sort = {
        "created_at": "created_at",
        "price": "predicted_price_lakhs",
        "sqft": "total_sqft",
        "pps": "price_per_sqft_inr",
        "bhk": "bhk",
    }
    order_col = allowed_sort.get(sort_by, "created_at")
    order_dir = "ASC" if sort_dir.lower() == "asc" else "DESC"

    clauses: List[str] = []
    params: List[Any] = []

    if search and search.strip():
        like = f"%{search.strip()}%"
        clauses.append("(location LIKE ? OR canonical_location LIKE ? OR area_type LIKE ?)")
        params.extend([like, like, like])
    if area_type and area_type != "All":
        clauses.append("area_type = ?")
        params.append(area_type)
    if bhk is not None and bhk > 0:
        clauses.append("bhk = ?")
        params.append(int(bhk))

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = f"SELECT * FROM predictions {where_sql} ORDER BY {order_col} {order_dir} LIMIT ?"
    params.append(max(1, min(limit, 500)))

    with get_connection(db_path) as conn:
        rows = conn.execute(query, params).fetchall()
    return [_row_to_dict(r) for r in rows]


def delete_prediction(prediction_id: int, db_path: Path = DB_PATH) -> bool:
    with get_connection(db_path) as conn:
        cur = conn.execute("DELETE FROM predictions WHERE id = ?", (int(prediction_id),))
        conn.commit()
        return cur.rowcount > 0


def get_history_summary(db_path: Path = DB_PATH) -> Dict[str, Any]:
    with get_connection(db_path) as conn:
        agg = conn.execute(
            """
            SELECT
                COUNT(*) AS total_predictions,
                COALESCE(AVG(predicted_price_lakhs), 0) AS avg_price_lakhs,
                COALESCE(MAX(predicted_price_lakhs), 0) AS max_price_lakhs,
                COALESCE(MIN(predicted_price_lakhs), 0) AS min_price_lakhs,
                COALESCE(AVG(price_per_sqft_inr), 0) AS avg_pps_inr
            FROM predictions
            """
        ).fetchone()

        by_location = conn.execute(
            """
            SELECT
                canonical_location AS location,
                COUNT(*) AS count,
                ROUND(AVG(predicted_price_lakhs), 2) AS avg_price_lakhs,
                ROUND(AVG(price_per_sqft_inr), 0) AS avg_pps_inr
            FROM predictions
            GROUP BY canonical_location
            ORDER BY count DESC, avg_price_lakhs DESC
            LIMIT 8
            """
        ).fetchall()

        by_bhk = conn.execute(
            """
            SELECT
                bhk,
                COUNT(*) AS count,
                ROUND(AVG(predicted_price_lakhs), 2) AS avg_price_lakhs
            FROM predictions
            GROUP BY bhk
            ORDER BY bhk ASC
            """
        ).fetchall()

        recent = conn.execute(
            """
            SELECT id, created_at, location, bhk, total_sqft, area_type,
                   predicted_price_lakhs, price_per_sqft_inr
            FROM predictions
            ORDER BY id DESC
            LIMIT 5
            """
        ).fetchall()

    return {
        "total_predictions": int(agg["total_predictions"]),
        "avg_price_lakhs": round(float(agg["avg_price_lakhs"]), 2),
        "max_price_lakhs": round(float(agg["max_price_lakhs"]), 2),
        "min_price_lakhs": round(float(agg["min_price_lakhs"]), 2),
        "avg_pps_inr": round(float(agg["avg_pps_inr"]), 0),
        "by_location": [dict(r) for r in by_location],
        "by_bhk": [dict(r) for r in by_bhk],
        "recent_predictions": [dict(r) for r in recent],
    }
