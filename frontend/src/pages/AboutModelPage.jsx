import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  Scale,
  Sigma,
  TrendingDown,
} from 'lucide-react';
import { formatNumber } from '../utils/format';

export default function AboutModelPage({ modelMetrics }) {
  const ds = modelMetrics?.dataset;
  const hp = modelMetrics?.hyperparameters;
  const prepSteps = ds?.preprocessing_log?.steps || [];

  const concepts = [
    {
      icon: Sigma,
      title: '1. Multiple Linear Regression',
      formula: 'ŷ = w₁x₁ + w₂x₂ + ... + wₙxₙ + b  =  X·w + b',
      explanation:
        'Each property is represented as a numerical feature vector x (area, bedrooms, bathrooms, balconies, readiness, society flag, plus one-hot encoded area type and Bengaluru locality). Our model learns one weight wⱼ per feature and a single intercept bias b so the weighted sum estimates the selling price in ₹ Lakhs.',
      intuition:
        'Think of b as the starting average home price, and each weight wⱼ as how many ₹ Lakhs a feature adds or subtracts relative to that baseline.',
    },
    {
      icon: TrendingDown,
      title: '2. Cost Function (MSE + L2 Ridge)',
      formula: 'J(w, b) = (1 / 2m) Σ (ŷᵢ − yᵢ)²  +  (α / 2m) Σ wⱼ²',
      explanation:
        'Mean Squared Error (MSE) measures how far our predictions are from the true selling prices across all m training listings. Squaring the errors penalizes large pricing mistakes heavily and gives a smooth convex bowl with a unique global minimum. A light L2 penalty (α = 2.0) prevents rare locality one-hot weights from exploding.',
      intuition:
        'A lower MSE means predicted house prices sit tightly around actual recorded sale prices.',
    },
    {
      icon: Cpu,
      title: '3. Batch Gradient Descent Optimization',
      formula: 'w := w − η · (∂J / ∂w)     |     b := b − η · (∂J / ∂b)',
      explanation:
        'Starting from tiny random weights and bias initialized at the training mean, we repeatedly compute the partial derivatives of the cost function using pure NumPy matrix multiplication and nudge w and b downhill by learning rate η. After convergence, the learned parameters are saved to model_params.json so the API loads instantly without retraining.',
      intuition:
        'Imagine walking downhill in thick fog by checking the slope beneath your feet at every step until you reach the lowest valley.',
    },
    {
      icon: Scale,
      title: '4. Why Feature Scaling Matters',
      formula: 'z = (x − μ_train) / σ_train',
      explanation:
        'Square footage ranges from 300 to 15,000, while bedrooms range from 1 to 10. Without Z-score standardization, the loss bowl stretches into a razor-thin canyon where Gradient Descent oscillates wildly or diverges. Scaling numeric features to mean 0 and std 1 makes the contours nearly circular so convergence is fast and stable.',
      intuition:
        'μ and σ are computed STRICTLY on the training split and reused on test & user inputs to prevent data leakage.',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-1">
          Mathematical Transparency
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
          How HousePrice AI Works Under the Hood
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Every prediction is produced by a pure NumPy implementation of Multiple Linear Regression with Batch Gradient Descent — scikit-learn is used only for independent benchmark comparison.
        </p>
      </div>

      {/* Hyperparameters Strip */}
      {hp && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Learning Rate (η)', value: hp.learning_rate },
            { label: 'Iterations Run', value: formatNumber(hp.converged_at) },
            { label: 'L2 Penalty (α)', value: hp.l2_penalty },
            { label: 'Bias Intercept (b)', value: `₹${Number(hp.bias_lakhs).toFixed(2)} L` },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-navy-950 text-white p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">{item.label}</div>
              <div className="font-display text-xl font-bold text-emerald-300 mt-1 tabular-nums">
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Core Concept Cards */}
      <div className="grid md:grid-cols-2 gap-6">
        {concepts.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-card space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-display text-base font-bold text-navy-950">{c.title}</h2>
              </div>
              <div className="rounded-xl bg-navy-950 px-4 py-3 font-mono text-xs sm:text-[13px] text-emerald-300 overflow-x-auto">
                {c.formula}
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">{c.explanation}</p>
              <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 text-xs text-slate-700">
                <strong className="text-navy-950">Plain-English Intuition:</strong> {c.intuition}
              </div>
            </div>
          );
        })}
      </div>

      {/* Zero-Leakage Preprocessing Pipeline */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-card space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-emerald-600" />
          <h2 className="font-display text-lg font-bold text-navy-950">
            Real Data Cleaning &amp; Zero-Leakage Pipeline
          </h2>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Dataset: <strong>{ds?.name || 'Kaggle Bengaluru House Price Dataset'}</strong> (
          <code className="font-mono text-[11px]">{ds?.file || 'Bengaluru_House_Data.csv'}</code>) —{' '}
          {ds ? `${formatNumber(ds.raw_rows)} raw rows → ${formatNumber(ds.train_rows)} train / ${formatNumber(ds.test_rows)} held-out test rows (${ds.n_features_encoded} encoded features).` : ''}
        </p>

        {prepSteps.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10.5px]">
                  <th className="py-2.5 pr-3">Cleaning Step</th>
                  <th className="py-2.5 px-3 text-right">Rows Removed</th>
                  <th className="py-2.5 pl-3 text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prepSteps.map((s, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-3 text-slate-800 flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      {s.step}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-600 tabular-nums">
                      -{formatNumber(s.removed)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono font-semibold text-navy-950 tabular-nums">
                      {formatNumber(s.remaining)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Feature Adaptation Disclosure */}
      <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 flex items-start gap-3 text-sm text-emerald-950">
        <BookOpen className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-display font-bold">Why Certain Prompt Fields Were Adapted</div>
          <p className="text-xs leading-relaxed text-emerald-900/90">
            {ds?.adapted_features_note}
          </p>
        </div>
      </div>
    </div>
  );
}
