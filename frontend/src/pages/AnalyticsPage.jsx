import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Database,
  Image as ImageIcon,
  Layers,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../components/StatCard';
import { api } from '../api';
import { formatLakhs, formatNumber } from '../utils/format';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chartMode, setChartMode] = useState('interactive'); // 'interactive' | 'matplotlib'

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .analytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-slate-500 gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-600" /> Loading real model analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-4xl mx-auto p-8">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error || 'Analytics data unavailable. Ensure backend is running.'}
        </div>
      </div>
    );
  }

  const hs = data.history_summary;
  const tm = data.model_metrics.test_metrics;
  const es = data.model_metrics.error_summary;
  const ds = data.model_metrics.dataset;

  const scatterClean = (data.actual_vs_predicted || []).filter(
    (p) => p.actual <= 450 && p.predicted <= 450
  );
  const maxAxis = Math.max(
    100,
    ...scatterClean.map((p) => Math.max(p.actual, p.predicted))
  );

  const coeffData = [...(data.core_coefficients || [])].sort((a, b) => a.weight - b.weight);
  const locationChartData = [
    ...(data.top_negative_locations || []).slice(0, 6),
    ...(data.top_positive_locations || []).slice(0, 6).reverse(),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-1">
            Performance &amp; Telemetry
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
            Analytics Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live SQLite prediction stats paired with real held-out evaluation metrics ({formatNumber(ds.test_rows)} test properties).
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm self-start sm:self-auto">
          <button
            onClick={() => setChartMode('interactive')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              chartMode === 'interactive'
                ? 'bg-navy-950 text-white shadow-sm'
                : 'text-slate-600 hover:text-navy-950'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Interactive Recharts
          </button>
          <button
            onClick={() => setChartMode('matplotlib')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              chartMode === 'matplotlib'
                ? 'bg-navy-950 text-white shadow-sm'
                : 'text-slate-600 hover:text-navy-950'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" /> Matplotlib Exports
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Predictions Made"
          value={formatNumber(hs.total_predictions)}
          subtext="Persisted in SQLite history"
          icon={Database}
          accent="navy"
        />
        <StatCard
          label="Avg Predicted Price"
          value={hs.total_predictions > 0 ? formatLakhs(hs.avg_price_lakhs) : '—'}
          subtext={hs.total_predictions > 0 ? `Avg ₹${formatNumber(hs.avg_pps_inr)}/sq.ft.` : 'Run a prediction first'}
          icon={TrendingUp}
          accent="emerald"
        />
        <StatCard
          label="Highest Predicted Price"
          value={hs.total_predictions > 0 ? formatLakhs(hs.max_price_lakhs) : '—'}
          subtext={hs.total_predictions > 0 ? `Lowest: ${formatLakhs(hs.min_price_lakhs)}` : 'No saved records yet'}
          icon={Award}
          accent="amber"
        />
        <StatCard
          label="Model Test R² Score"
          value={tm.r2.toFixed(4)}
          subtext={`MAE ${formatLakhs(tm.mae)} · RMSE ${formatLakhs(tm.rmse)}`}
          icon={Activity}
          accent="sky"
          trend={`${(tm.r2 * 100).toFixed(1)}%`}
        />
      </div>

      {/* Model Accuracy Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Test MAE', value: formatLakhs(tm.mae), sub: 'Mean Absolute Error' },
          { label: 'Test MSE', value: `${tm.mse.toFixed(1)}`, sub: '(₹ Lakhs)²' },
          { label: 'Test RMSE', value: formatLakhs(tm.rmse), sub: 'Root Mean Sq. Error' },
          { label: 'Within ±25%', value: `${es.within_25_pct}%`, sub: 'Test set accuracy band' },
          { label: 'Train / Test', value: `${formatNumber(ds.train_rows)} / ${formatNumber(ds.test_rows)}`, sub: 'Zero-leakage split' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-white border border-slate-200/80 px-4 py-3 shadow-sm">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{item.label}</div>
            <div className="font-display text-lg font-bold text-navy-950 tabular-nums mt-0.5">{item.value}</div>
            <div className="text-[10.5px] text-slate-500">{item.sub}</div>
          </div>
        ))}
      </div>

      {chartMode === 'interactive' ? (
        <>
          {/* Row 1: Actual vs Predicted + Loss Curve */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
              <h3 className="font-display text-base font-bold text-navy-950">
                Actual vs. Predicted House Prices
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Real deterministic subsample from the held-out test split (clipped ≤ ₹4.5 Cr for readability).
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      type="number"
                      dataKey="actual"
                      name="Actual"
                      domain={[0, Math.ceil(maxAxis / 50) * 50]}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v) => `₹${v}L`}
                    />
                    <YAxis
                      type="number"
                      dataKey="predicted"
                      name="Predicted"
                      domain={[0, Math.ceil(maxAxis / 50) * 50]}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v) => `₹${v}L`}
                    />
                    <ReferenceLine
                      segment={[
                        { x: 0, y: 0 },
                        { x: Math.ceil(maxAxis / 50) * 50, y: Math.ceil(maxAxis / 50) * 50 },
                      ]}
                      stroke="#10b981"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                    />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload;
                        return (
                          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs">
                            <div className="font-bold text-navy-950">{p.location}</div>
                            <div className="text-slate-500 mb-1.5">
                              {p.bhk} BHK · {formatNumber(p.sqft)} sq.ft.
                            </div>
                            <div>Actual: <strong className="text-navy-900">{formatLakhs(p.actual)}</strong></div>
                            <div>Predicted: <strong className="text-emerald-700">{formatLakhs(p.predicted)}</strong></div>
                            <div className="text-slate-500">Error: {p.error >= 0 ? '+' : ''}{p.error} L</div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={scatterClean} fill="#0f2342" fillOpacity={0.55} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
              <h3 className="font-display text-base font-bold text-navy-950">
                Training Loss Over Gradient Descent Iterations
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Pure MSE loss curve logged during Batch Gradient Descent ({data.model_metrics.hyperparameters.converged_at} iterations, α = {data.model_metrics.hyperparameters.learning_rate}).
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.loss_curve} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="iteration" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="train_mse"
                      name="Train MSE"
                      stroke="#0f2342"
                      strokeWidth={2.4}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="val_mse"
                      name="Test MSE"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      strokeDasharray="5 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Row 2: Core Feature Coefficients + Top Locations */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
              <h3 className="font-display text-base font-bold text-navy-950">
                Standardized Feature Coefficients
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Learned NumPy weights (₹ Lakhs impact per 1 std dev for numeric fields, or per active indicator).
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={coeffData} layout="vertical" margin={{ top: 4, right: 20, left: 12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `${v}L`} />
                    <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11, fill: '#1e293b' }} />
                    <ReferenceLine x={0} stroke="#475569" />
                    <Tooltip formatter={(val) => [`${val >= 0 ? '+' : ''}${val} L`, 'Weight']} />
                    <Bar dataKey="weight" radius={[4, 4, 4, 4]}>
                      {coeffData.map((c, idx) => (
                        <Cell key={idx} fill={c.weight >= 0 ? '#10b981' : '#f43f5e'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
              <h3 className="font-display text-base font-bold text-navy-950">
                Highest vs. Lowest Locality Weights
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Estimated locality adjustment relative to the reference &ldquo;Other&rdquo; baseline (₹ Lakhs).
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={locationChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `${v}L`} />
                    <YAxis type="category" dataKey="location" width={135} tick={{ fontSize: 11, fill: '#1e293b' }} />
                    <ReferenceLine x={0} stroke="#475569" />
                    <Tooltip formatter={(val) => [`${val >= 0 ? '+' : ''}${val} L`, 'Locality Premium']} />
                    <Bar dataKey="weight" radius={[4, 4, 4, 4]}>
                      {locationChartData.map((c, idx) => (
                        <Cell key={idx} fill={c.weight >= 0 ? '#0f2342' : '#f59e0b'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {[
            { key: 'actual_vs_predicted', title: 'Actual vs. Predicted (Matplotlib PNG)' },
            { key: 'training_loss', title: 'Gradient Descent Loss Curve (Matplotlib PNG)' },
            { key: 'feature_coefficients', title: 'Core Feature Coefficients (Matplotlib PNG)', full: true },
          ].map((plot) => (
            <div
              key={plot.key}
              className={`rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card ${
                plot.full ? 'lg:col-span-2' : ''
              }`}
            >
              <h3 className="font-display text-sm font-bold text-navy-950 mb-3">{plot.title}</h3>
              <img
                src={`/api/plots/${plot.key}`}
                alt={plot.title}
                className="w-full rounded-xl border border-slate-100 bg-white"
              />
            </div>
          ))}
        </div>
      )}

      {/* Benchmark Comparison Table + Residual Histogram */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card overflow-hidden">
          <div className="flex items-center gap-2 mb-1">
            <Layers className="h-4 w-4 text-emerald-600" />
            <h3 className="font-display text-base font-bold text-navy-950">
              Model Comparison (Same Held-Out Test Set)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Scikit-learn is used strictly for independent verification &amp; benchmarking — never for live predictions.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10.5px]">
                  <th className="py-2.5 pr-3">Model</th>
                  <th className="py-2.5 px-2">Library</th>
                  <th className="py-2.5 px-2 text-right">MAE (L)</th>
                  <th className="py-2.5 px-2 text-right">RMSE (L)</th>
                  <th className="py-2.5 pl-2 text-right">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.model_comparison || []).map((row) => (
                  <tr
                    key={row.name}
                    className={row.is_main ? 'bg-emerald-50/70 font-semibold' : 'hover:bg-slate-50'}
                  >
                    <td className="py-3 pr-3 text-navy-950 flex items-center gap-2">
                      {row.is_main && (
                        <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                      )}
                      {row.name}
                    </td>
                    <td className="py-3 px-2 text-slate-600">{row.library}</td>
                    <td className="py-3 px-2 text-right tabular-nums">{row.mae.toFixed(2)}</td>
                    <td className="py-3 px-2 text-right tabular-nums">{row.rmse.toFixed(2)}</td>
                    <td className="py-3 pl-2 text-right font-mono tabular-nums text-emerald-700 font-bold">
                      {row.r2.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-navy-950">Residual Error Distribution</h3>
          <p className="text-xs text-slate-500 mb-4">
            Actual − Predicted (₹ Lakhs) across the test set, centered near ₹0.
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.residual_histogram || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="midpoint" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v) => [`${v} homes`, 'Count']}
                  labelFormatter={(l) => `Error ~ ${l} L`}
                />
                <Bar dataKey="count" fill="#1f4176" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
