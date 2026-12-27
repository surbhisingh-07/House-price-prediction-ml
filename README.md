# HousePrice AI — Smart Property Price Prediction System

[![Live Website](https://img.shields.io/badge/Live%20Demo-houseprice--ai--ml.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://houseprice-ai-ml.vercel.app)

- **Live Website:** https://houseprice-ai-ml.vercel.app
- **Live API Health:** https://houseprice-ai-ml.vercel.app/api/health
- **GitHub Repository:** https://github.com/surbhisingh-07/House-price-prediction-ml

A full-stack, hackathon-ready real estate valuation platform powered by a **from-scratch NumPy Linear Regression (Batch Gradient Descent)** model trained on the real **Kaggle Bengaluru House Price Dataset** (`Bengaluru_House_Data.csv`, 13,320 residential listings priced in Indian Rupees ₹).

> **Note on Serverless Deployment:** When hosted on Vercel (Vercel Services, Beta), the Vite frontend and FastAPI Python backend deploy together under one domain, and the seeded SQLite database runs from `/tmp/predictions.db` (ephemeral across cold starts).

---

## Key Highlights

- **Pure NumPy Machine Learning Engine** (`backend/model/linear_regression.py`):
  - Z-score feature standardization implemented from scratch (fit strictly on the training split to prevent data leakage).
  - Multiple Linear Regression trained with **Batch Gradient Descent** and **Mean Squared Error (MSE)** cost (+ light L2 Ridge regularization `α = 2.0` to stabilize rare one-hot locality columns).
  - Evaluated with **MAE, MSE, RMSE, R², and MAPE** implemented from scratch and cross-verified against `scikit-learn` (exact match to 4 decimal places).
  - Pre-trained parameters saved to `backend/artifacts/model_params.json` and `preprocessor.json` so the backend starts instantaneously without retraining.
- **Scikit-Learn Used Strictly for Benchmarking**:
  - Compared on the exact same held-out test split (2,487 real properties):
    | Model | Library | MAE (₹ L) | RMSE (₹ L) | Test R² |
    | --- | --- | ---: | ---: | ---: |
    | **NumPy Linear Regression (Main)** | **From Scratch (NumPy)** | **31.64** | **63.24** | **0.6927** |
    | OLS Linear Regression | scikit-learn (Benchmark) | 32.26 | 63.38 | 0.6913 |
    | Ridge Regression (α=2.0) | scikit-learn (Benchmark) | 31.79 | 63.27 | 0.6924 |
    | Random Forest (80 trees) | scikit-learn (Benchmark) | 29.06 | 64.80 | 0.6773 |
- **Data Integrity & Feature Adaptation**:
  - Rather than inventing fake coefficients for unrecorded fields, the UI strictly matches verified columns from `Bengaluru_House_Data.csv`:
    - `location` (184 real Bengaluru localities + reference `"Other"`)
    - `total_sqft` (property area normalized from ranges & land units)
    - `bhk` (extracted from `size`)
    - `bath` (bathrooms)
    - `balcony` (0–3)
    - `area_type` (`Super built-up Area`, `Built-up Area`, `Plot Area`, `Carpet Area`)
    - `is_ready_to_move` (from `availability`)
    - `has_society` (named gated residential society indicator from `society`)
  - Fields not recorded in this dataset (`floors`, `property age`, `parking spaces`, `nearby facilities score`) are intentionally omitted and transparently documented on the UI and About Model page.
- **Commercial SaaS Frontend**:
  - Modern white/slate theme with **Deep Navy (`#0f2342`)** and **Emerald Green (`#10b981`)** accents.
  - Responsive **Sidebar Navigation** across **Overview (Landing Page)**, **Price Predictor**, **Compare Homes**, **Analytics Dashboard**, **Prediction History**, and **About Model**.
  - Interactive **Recharts** visualizations + toggleable **Matplotlib PNG** plots served directly from the backend.
  - **Printable PDF Valuation Report** button on every prediction card.
  - **SQLite Prediction History** with search, BHK/area-type filtering, sorting, inspection modal, compare shortcut, and delete.

---

## Project Structure

```text
real estate estimation platform/
├── backend/
│   ├── app.py                     # FastAPI REST API server
│   ├── test_api.py                # Automated API & model test suite
│   ├── model/
│   │   ├── linear_regression.py   # From-scratch NumPy LinearRegressionGD & StandardScaler
│   │   ├── preprocessing.py       # Cleaning, unit normalization, zero-leakage encoding
│   │   ├── train.py               # Training, evaluation, sklearn benchmarks, Matplotlib plots
│   │   └── predict.py             # Fast startup inference & per-feature attribution
│   ├── dataset/
│   │   └── Bengaluru_House_Data.csv
│   ├── database/
│   │   └── db.py                  # SQLite CRUD & aggregation queries
│   ├── artifacts/                 # Saved weights, preprocessor, metrics.json, PNG plots
│   └── utils/
│       └── formatters.py          # Indian Rupee formatting helpers
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── src/
│       ├── App.jsx
│       ├── api.js
│       ├── index.css
│       ├── components/
│       │   ├── DashboardSidebar.jsx
│       │   ├── SearchableLocationSelect.jsx
│       │   └── StatCard.jsx
│       ├── pages/
│       │   ├── HomePage.jsx
│       │   ├── PredictPage.jsx
│       │   ├── ComparePage.jsx
│       │   ├── AnalyticsPage.jsx
│       │   ├── HistoryPage.jsx
│       │   └── AboutModelPage.jsx
│       └── utils/
│           └── format.js
├── requirements.txt
└── README.md
```

---

## Setup & Execution

### 1. Python Dependencies (Backend)
If using Anaconda on Windows (`C:\ProgramData\anaconda3\python.exe`), all core dependencies (`numpy`, `pandas`, `matplotlib`, `scikit-learn`, `fastapi`, `uvicorn`) are already installed. Otherwise:

```bash
pip install -r requirements.txt
```

### 2. Train the Model (Optional — Artifacts Pre-Generated)
```bash
cd backend
python -m model.train
```
Outputs `model_params.json`, `preprocessor.json`, `metrics.json`, and 3 Matplotlib charts inside `backend/artifacts/`.

### 3. Run the FastAPI Backend
```bash
cd backend
uvicorn app:app --reload --port 8000
```
Interactive Swagger docs available at `http://127.0.0.1:8000/docs`.

### 4. Run Backend Tests
```bash
cd backend
python test_api.py
```

### 5. Install & Run the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Backend & trained model status + live test R² |
| `GET` | `/api/metadata` | 184 real localities with median ₹/sq.ft., area types, bounds |
| `POST` | `/api/predict` | Run valuation, return INR breakdown, save to SQLite |
| `POST` | `/api/compare` | Side-by-side comparison of two properties |
| `GET` | `/api/history` | Search, filter, sort saved predictions from SQLite |
| `DELETE` | `/api/history/{id}` | Delete a prediction history record |
| `GET` | `/api/analytics` | SQLite summary KPIs + chart datasets + benchmarks |
| `GET` | `/api/model-metrics` | Full training log, hyperparameters, coefficients |
| `GET` | `/api/plots/{name}` | Serves Matplotlib PNG (`actual_vs_predicted`, `training_loss`, `feature_coefficients`) |

---

## Sample Test Payloads

```json
{
  "location": "Whitefield",
  "area_type": "Super built-up Area",
  "total_sqft": 1350,
  "bhk": 2,
  "bath": 2,
  "balcony": 1,
  "is_ready_to_move": true,
  "has_society": true
}
```

```json
{
  "location": "Indiranagar",
  "area_type": "Built-up Area",
  "total_sqft": 1850,
  "bhk": 3,
  "bath": 3,
  "balcony": 2,
  "is_ready_to_move": true,
  "has_society": false
}
```
