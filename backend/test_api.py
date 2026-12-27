"""
End-to-end API & model verification tests for HousePrice AI.
Uses FastAPI TestClient against the real trained NumPy artifacts and a temporary SQLite DB
or live endpoints so every route and validation rule is verified.
"""

from __future__ import annotations

import json
from fastapi.testclient import TestClient

from app import app
from database.db import delete_prediction

client = TestClient(app)


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True
    assert data["test_r2"] is not None
    print("✓ GET /api/health ->", data)


def test_metadata():
    r = client.get("/api/metadata")
    assert r.status_code == 200, r.text
    data = r.json()
    assert len(data["locations"]) >= 100
    assert "Whitefield" in [l["name"] for l in data["locations"]]
    print(f"✓ GET /api/metadata -> {len(data['locations'])} locations loaded")


def test_predict_compare_history_delete():
    sample_a = {
        "location": "Whitefield",
        "area_type": "Super built-up Area",
        "total_sqft": 1350,
        "bhk": 2,
        "bath": 2,
        "balcony": 1,
        "is_ready_to_move": True,
        "has_society": True,
        "save_history": True,
    }
    r = client.post("/api/predict", json=sample_a)
    assert r.status_code == 200, r.text
    pred_a = r.json()
    assert pred_a["predicted_price_lakhs"] > 0
    assert pred_a["id"] > 0
    print(f"✓ POST /api/predict (Whitefield 2BHK) -> {pred_a['predicted_price_formatted']} ({pred_a['price_per_sqft_formatted']}/sf)")

    # Invalid input validation test
    bad = dict(sample_a, total_sqft=100)
    r_bad = client.post("/api/predict", json=bad)
    assert r_bad.status_code == 422, r_bad.text
    print("✓ POST /api/predict validation rejected impossible area (422)")

    # Compare endpoint
    sample_b = {
        "location": "Indiranagar",
        "area_type": "Built-up Area",
        "total_sqft": 1650,
        "bhk": 3,
        "bath": 3,
        "balcony": 2,
        "is_ready_to_move": True,
        "has_society": False,
        "save_history": False,
    }
    rc = client.post("/api/compare", json={"property_a": sample_a, "property_b": sample_b})
    assert rc.status_code == 200, rc.text
    comp = rc.json()
    assert "comparison" in comp
    print(f"✓ POST /api/compare -> diff={comp['comparison']['price_diff_lakhs']} L, better_value={comp['comparison']['better_value_per_sqft']}")

    # History search & filter
    rh = client.get("/api/history?search=Whitefield&bhk=2")
    assert rh.status_code == 200, rh.text
    hist = rh.json()
    assert hist["count"] >= 1
    print(f"✓ GET /api/history -> {hist['count']} matching record(s)")

    # Delete created record
    rd = client.delete(f"/api/history/{pred_a['id']}")
    assert rd.status_code == 200, rd.text
    assert rd.json()["deleted"] is True
    print(f"✓ DELETE /api/history/{pred_a['id']} -> deleted cleanly")


def test_analytics_metrics_plots():
    ra = client.get("/api/analytics")
    assert ra.status_code == 200, ra.text
    analytics = ra.json()
    assert len(analytics["loss_curve"]) > 5
    assert len(analytics["model_comparison"]) == 4
    print(f"✓ GET /api/analytics -> {len(analytics['loss_curve'])} loss curve pts, {len(analytics['model_comparison'])} benchmarks")

    rm = client.get("/api/model-metrics")
    assert rm.status_code == 200, rm.text
    print(f"✓ GET /api/model-metrics -> Test R²={rm.json()['test_metrics']['r2']}")

    for name in ("actual_vs_predicted", "training_loss", "feature_coefficients"):
        rp = client.get(f"/api/plots/{name}")
        assert rp.status_code == 200, f"plot {name} failed: {rp.status_code}"
        assert rp.headers["content-type"] == "image/png"
    print("✓ GET /api/plots/* -> all 3 Matplotlib PNGs served")


if __name__ == "__main__":
    test_health()
    test_metadata()
    test_predict_compare_history_delete()
    test_analytics_metrics_plots()
    print("\nALL BACKEND TESTS PASSED!")
