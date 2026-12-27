"""
Linear Regression implemented FROM SCRATCH using only NumPy.
Supports:
- Z-score / Min-Max feature scaling (fit on train only)
- Mean Squared Error (MSE) cost function (with optional L2 Ridge regularization to handle collinear one-hot columns gracefully)
- Batch Gradient Descent optimization with full training loss history
- Evaluation metrics: MAE, MSE, RMSE, R2 Score
- Parameter serialization & loading (JSON + NPZ)
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np


class StandardScalerNumPy:
    """Z-score standardization implemented from scratch using NumPy."""

    def __init__(self, feature_indices: Optional[List[int]] = None) -> None:
        self.feature_indices = feature_indices
        self.mean_: Optional[np.ndarray] = None
        self.std_: Optional[np.ndarray] = None

    def fit(self, X: np.ndarray) -> "StandardScalerNumPy":
        X = np.asarray(X, dtype=np.float64)
        n_features = X.shape[1]
        self.mean_ = np.zeros(n_features, dtype=np.float64)
        self.std_ = np.ones(n_features, dtype=np.float64)

        idx = self.feature_indices if self.feature_indices is not None else list(range(n_features))
        if len(idx) > 0:
            self.mean_[idx] = np.mean(X[:, idx], axis=0)
            std = np.std(X[:, idx], axis=0)
            # Guard against zero-variance features
            std[std < 1e-12] = 1.0
            self.std_[idx] = std
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        if self.mean_ is None or self.std_ is None:
            raise ValueError("StandardScalerNumPy must be fitted before transform().")
        X = np.asarray(X, dtype=np.float64)
        return (X - self.mean_) / self.std_

    def fit_transform(self, X: np.ndarray) -> np.ndarray:
        return self.fit(X).transform(X)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "feature_indices": self.feature_indices,
            "mean": self.mean_.tolist() if self.mean_ is not None else [],
            "std": self.std_.tolist() if self.std_ is not None else [],
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "StandardScalerNumPy":
        scaler = cls(feature_indices=data.get("feature_indices"))
        scaler.mean_ = np.array(data["mean"], dtype=np.float64)
        scaler.std_ = np.array(data["std"], dtype=np.float64)
        return scaler


class LinearRegressionGD:
    """
    Multiple Linear Regression trained with Batch Gradient Descent using NumPy.

    Model:
        y_hat = X @ w + b

    Cost Function (MSE with optional L2 penalty alpha):
        J(w, b) = (1 / (2m)) * sum((y_hat - y)^2) + (alpha / (2m)) * sum(w^2)

    Note: By default we log the pure MSE (1/m * sum((y_hat - y)^2)) at each recorded
    iteration alongside the regularized objective so charts reflect exact MSE in target units.
    """

    def __init__(
        self,
        learning_rate: float = 0.05,
        n_iterations: int = 2500,
        l2_penalty: float = 0.0,
        log_every: int = 25,
        tolerance: float = 1e-9,
        random_state: int = 42,
    ) -> None:
        self.learning_rate = float(learning_rate)
        self.n_iterations = int(n_iterations)
        self.l2_penalty = float(l2_penalty)
        self.log_every = max(1, int(log_every))
        self.tolerance = float(tolerance)
        self.random_state = int(random_state)

        self.weights: Optional[np.ndarray] = None
        self.bias: float = 0.0
        self.cost_history: List[Dict[str, float]] = []
        self.val_cost_history: List[Dict[str, float]] = []
        self.converged_at: int = 0

    def _compute_mse(self, y_true: np.ndarray, y_pred: np.ndarray) -> float:
        errors = y_pred - y_true
        return float(np.mean(errors ** 2))

    def _compute_cost(self, X: np.ndarray, y: np.ndarray) -> float:
        m = X.shape[0]
        y_pred = X @ self.weights + self.bias
        errors = y_pred - y
        mse_half = float(np.sum(errors ** 2) / (2.0 * m))
        reg = float((self.l2_penalty / (2.0 * m)) * np.sum(self.weights ** 2))
        return mse_half + reg

    def fit(
        self,
        X_train: np.ndarray,
        y_train: np.ndarray,
        X_val: Optional[np.ndarray] = None,
        y_val: Optional[np.ndarray] = None,
    ) -> "LinearRegressionGD":
        X = np.asarray(X_train, dtype=np.float64)
        y = np.asarray(y_train, dtype=np.float64).reshape(-1)
        m, n = X.shape

        # Deterministic small weight initialization (zeros bias, tiny normal weights)
        rng = np.random.default_rng(self.random_state)
        self.weights = rng.normal(loc=0.0, scale=0.01, size=n).astype(np.float64)
        self.bias = float(np.mean(y))  # Initializing bias at target mean speeds up GD convergence

        self.cost_history = []
        self.val_cost_history = []

        prev_cost = float("inf")
        self.converged_at = self.n_iterations

        Xv = np.asarray(X_val, dtype=np.float64) if X_val is not None else None
        yv = np.asarray(y_val, dtype=np.float64).reshape(-1) if y_val is not None else None

        for iteration in range(1, self.n_iterations + 1):
            # Forward pass
            y_pred = X @ self.weights + self.bias
            errors = y_pred - y

            # Gradients of J(w, b) with respect to weights and bias
            dw = (1.0 / m) * (X.T @ errors) + (self.l2_penalty / m) * self.weights
            db = (1.0 / m) * np.sum(errors)

            # Parameter update step
            self.weights -= self.learning_rate * dw
            self.bias -= self.learning_rate * db

            if iteration == 1 or iteration % self.log_every == 0 or iteration == self.n_iterations:
                train_mse = float(np.mean(errors ** 2))
                train_rmse = float(np.sqrt(train_mse))
                train_cost = float(0.5 * train_mse + (self.l2_penalty / (2.0 * m)) * np.sum(self.weights ** 2))

                self.cost_history.append(
                    {
                        "iteration": iteration,
                        "mse": round(train_mse, 4),
                        "rmse": round(train_rmse, 4),
                        "cost": round(train_cost, 4),
                    }
                )

                if Xv is not None and yv is not None:
                    yv_pred = Xv @ self.weights + self.bias
                    val_mse = self._compute_mse(yv, yv_pred)
                    self.val_cost_history.append(
                        {
                            "iteration": iteration,
                            "mse": round(val_mse, 4),
                            "rmse": round(float(np.sqrt(val_mse)), 4),
                        }
                    )

                if abs(prev_cost - train_cost) < self.tolerance:
                    self.converged_at = iteration
                    break
                prev_cost = train_cost

        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        if self.weights is None:
            raise ValueError("Model must be trained or loaded before calling predict().")
        X = np.asarray(X, dtype=np.float64)
        return X @ self.weights + self.bias

    def explain_prediction(self, x_row: np.ndarray) -> Tuple[float, np.ndarray]:
        """Returns (prediction, per_feature_contributions) where pred = bias + sum(contrib)."""
        if self.weights is None:
            raise ValueError("Model must be trained or loaded before calling explain_prediction().")
        x_vec = np.asarray(x_row, dtype=np.float64).reshape(-1)
        contributions = x_vec * self.weights
        pred = float(self.bias + np.sum(contributions))
        return pred, contributions

    @staticmethod
    def evaluate(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
        """Compute MAE, MSE, RMSE, R2, and MAPE from scratch using NumPy."""
        yt = np.asarray(y_true, dtype=np.float64).reshape(-1)
        yp = np.asarray(y_pred, dtype=np.float64).reshape(-1)
        errors = yt - yp

        mae = float(np.mean(np.abs(errors)))
        mse = float(np.mean(errors ** 2))
        rmse = float(np.sqrt(mse))

        ss_res = float(np.sum(errors ** 2))
        ss_tot = float(np.sum((yt - np.mean(yt)) ** 2))
        r2 = float(1.0 - (ss_res / ss_tot)) if ss_tot > 0 else 0.0

        nonzero_mask = np.abs(yt) > 1e-8
        mape = float(np.mean(np.abs(errors[nonzero_mask] / yt[nonzero_mask])) * 100.0) if np.any(nonzero_mask) else 0.0

        return {
            "mae": round(mae, 4),
            "mse": round(mse, 4),
            "rmse": round(rmse, 4),
            "r2": round(r2, 4),
            "mape": round(mape, 2),
        }

    def save(self, path: str | Path) -> None:
        if self.weights is None:
            raise ValueError("Cannot save an untrained model.")
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "learning_rate": self.learning_rate,
            "n_iterations": self.n_iterations,
            "l2_penalty": self.l2_penalty,
            "log_every": self.log_every,
            "tolerance": self.tolerance,
            "random_state": self.random_state,
            "converged_at": self.converged_at,
            "bias": self.bias,
            "weights": self.weights.tolist(),
            "cost_history": self.cost_history,
            "val_cost_history": self.val_cost_history,
        }
        target.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "LinearRegressionGD":
        payload = json.loads(Path(path).read_text(encoding="utf-8"))
        model = cls(
            learning_rate=payload["learning_rate"],
            n_iterations=payload["n_iterations"],
            l2_penalty=payload["l2_penalty"],
            log_every=payload["log_every"],
            tolerance=payload["tolerance"],
            random_state=payload["random_state"],
        )
        model.converged_at = payload["converged_at"]
        model.bias = float(payload["bias"])
        model.weights = np.array(payload["weights"], dtype=np.float64)
        model.cost_history = payload.get("cost_history", [])
        model.val_cost_history = payload.get("val_cost_history", [])
        return model
