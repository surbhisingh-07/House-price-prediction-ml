import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building,
  Calculator,
  CheckCircle2,
  GitCompareArrows,
  Info,
  Loader2,
  MapPin,
  Printer,
  Ruler,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import SearchableLocationSelect from '../components/SearchableLocationSelect';
import { api } from '../api';
import { formatINR, formatLakhs, formatNumber } from '../utils/format';

const QUICK_PRESETS = [
  {
    label: 'Whitefield 2 BHK',
    data: {
      location: 'Whitefield',
      area_type: 'Super built-up Area',
      total_sqft: 1200,
      bhk: 2,
      bath: 2,
      balcony: 1,
      is_ready_to_move: true,
      has_society: true,
    },
  },
  {
    label: 'Indiranagar 3 BHK',
    data: {
      location: 'Indiranagar',
      area_type: 'Built-up Area',
      total_sqft: 1850,
      bhk: 3,
      bath: 3,
      balcony: 2,
      is_ready_to_move: true,
      has_society: false,
    },
  },
  {
    label: 'Electronic City 2 BHK',
    data: {
      location: 'Electronic City',
      area_type: 'Super built-up Area',
      total_sqft: 1050,
      bhk: 2,
      bath: 2,
      balcony: 1,
      is_ready_to_move: true,
      has_society: true,
    },
  },
];

export default function PredictPage({ metadata, onPredictionSaved, onSendToCompare }) {
  const [form, setForm] = useState({
    location: 'Whitefield',
    area_type: 'Super built-up Area',
    total_sqft: 1350,
    bhk: 2,
    bath: 2,
    balcony: 1,
    is_ready_to_move: true,
    has_society: true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const locations = metadata?.locations || [];
  const areaTypes = metadata?.area_types || [
    'Super built-up Area',
    'Built-up Area',
    'Plot Area',
    'Carpet Area',
  ];

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const sqft = Number(form.total_sqft);
    const bhk = Number(form.bhk);
    const bath = Number(form.bath);
    const balcony = Number(form.balcony);

    if (!form.location) return setError('Please select a Bengaluru locality.');
    if (Number.isNaN(sqft) || sqft < 300 || sqft > 15000) {
      return setError('Property area must be between 300 and 15,000 sq. ft.');
    }
    if (sqft / bhk < 220) {
      return setError(`Area (${sqft} sq.ft.) is unrealistically small for a ${bhk} BHK home.`);
    }
    if (bath > bhk + 3) {
      return setError(`Bathrooms (${bath}) cannot exceed BHK + 3 for a realistic residential unit.`);
    }

    setLoading(true);
    try {
      const data = await api.predict({
        ...form,
        total_sqft: sqft,
        bhk,
        bath,
        balcony,
        save_history: true,
      });
      setResult(data);
      if (onPredictionSaved) onPredictionSaved(data);
    } catch (err) {
      setError(err.message || 'Prediction failed. Ensure the FastAPI backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const breakdownChartData = useMemo(() => {
    if (!result?.feature_breakdown) return [];
    return result.feature_breakdown.map((item) => ({
      name: item.label.replace('Location: ', ''),
      value: item.contribution_lakhs,
      formatted: item.contribution_formatted,
      fullLabel: item.label,
    }));
  }, [result]);

  const handleDownloadPdf = () => {
    window.print();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-1">
            AI Property Valuation
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
            Estimate House Price
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Enter verified residential property attributes to compute a transparent valuation using our NumPy Linear Regression model.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setForm(preset.data);
                setError('');
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="no-print lg:col-span-5 rounded-2xl bg-white border border-slate-200/80 shadow-card p-6 space-y-5"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-950 text-emerald-400">
              <Calculator className="h-[18px] w-[18px]" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-navy-950">Property Details</h2>
              <p className="text-xs text-slate-500">Bengaluru Residential Market (INR)</p>
            </div>
          </div>

          <SearchableLocationSelect
            locations={locations}
            value={form.location}
            onChange={(loc) => handleField('location', loc)}
          />

          {/* Area (sq. ft.) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Property Area (sq. ft.)
              </label>
              <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                {formatNumber(form.total_sqft)} sq.ft.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Ruler className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min={300}
                  max={15000}
                  step={10}
                  value={form.total_sqft}
                  onChange={(e) => handleField('total_sqft', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm font-semibold text-navy-950 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>
            <input
              type="range"
              min={400}
              max={6000}
              step={25}
              value={Math.min(Math.max(Number(form.total_sqft) || 1000, 400), 6000)}
              onChange={(e) => handleField('total_sqft', Number(e.target.value))}
              className="mt-2.5 w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10.5px] text-slate-400 tabular-nums">
              <span>400 sq.ft.</span>
              <span>3,200 sq.ft.</span>
              <span>6,000+ sq.ft.</span>
            </div>
          </div>

          {/* BHK / Bath / Balcony Row */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Bedrooms
              </label>
              <div className="relative">
                <BedDouble className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={form.bhk}
                  onChange={(e) => handleField('bhk', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-2 py-2.5 text-sm font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>{n} BHK</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Bathrooms
              </label>
              <div className="relative">
                <Bath className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={form.bath}
                  onChange={(e) => handleField('bath', Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-2 py-2.5 text-sm font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Balconies
              </label>
              <select
                value={form.balcony}
                onChange={(e) => handleField('balcony', Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Area Type */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Area Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {areaTypes.map((at) => {
                const active = form.area_type === at;
                return (
                  <button
                    key={at}
                    type="button"
                    onClick={() => handleField('area_type', at)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all text-left flex items-center gap-1.5 ${
                      active
                        ? 'border-navy-900 bg-navy-950 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <Building className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span className="truncate">{at.replace(' Area', '')}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Boolean Toggles */}
          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={form.is_ready_to_move}
                onChange={(e) => handleField('is_ready_to_move', e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-600 rounded"
              />
              <div className="leading-tight">
                <div className="text-xs font-semibold text-navy-950">Ready to Move</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Immediate possession</div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
              <input
                type="checkbox"
                checked={form.has_society}
                onChange={(e) => handleField('has_society', e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-600 rounded"
              />
              <div className="leading-tight">
                <div className="text-xs font-semibold text-navy-950">Named Society</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Gated residential project</div>
              </div>
            </label>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white shadow-glow hover:bg-emerald-500 disabled:opacity-60 transition-all"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Computing Valuation...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Predict House Price
              </>
            )}
          </button>

          {/* Honest Dataset Transparency Note */}
          <div className="rounded-xl bg-navy-50/70 border border-navy-100 p-3.5 flex items-start gap-2.5 text-[11.5px] leading-relaxed text-navy-800">
            <Info className="h-4 w-4 shrink-0 text-navy-600 mt-0.5" />
            <span>
              <strong>Dataset-Grounded Inputs:</strong> Fields absent from{' '}
              <code className="font-mono text-[10.5px]">Bengaluru_House_Data.csv</code> (floors, property age,
              parking spaces, nearby facilities score) are intentionally excluded so the model never invents
              unsupported coefficients.
            </span>
          </div>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/70 p-12 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-700 mb-4">
                <Calculator className="h-7 w-7" />
              </div>
              <h3 className="font-display text-lg font-bold text-navy-950">Ready to estimate</h3>
              <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
                Configure property attributes on the left and click <strong>Predict House Price</strong> to view the
                estimated INR valuation, price per sq.ft., confidence band, and additive NumPy feature contributions.
              </p>
            </div>
          ) : (
            <div className="space-y-5 animate-fade-up">
              {/* Printable Report Header */}
              <div className="print-only border-b border-slate-300 pb-4 mb-2">
                <h1 className="text-2xl font-bold text-navy-950">HousePrice AI — Property Valuation Report</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Generated using From-Scratch NumPy Linear Regression (Batch Gradient Descent) · Dataset: Kaggle Bengaluru House Prices
                </p>
              </div>

              {/* Hero Result Card */}
              <div className="print-card relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 sm:p-7 text-white shadow-elevated">
                <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
                <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 mb-2">
                      <CheckCircle2 className="h-3 w-3" /> Saved to Prediction History #{result.id || '—'}
                    </div>
                    <div className="text-xs uppercase tracking-wider text-slate-300">Estimated Market Price</div>
                    <div className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white mt-1 tabular-nums">
                      {result.predicted_price_formatted}
                    </div>
                    <div className="text-sm font-mono text-emerald-300 mt-1 tabular-nums">
                      {result.predicted_price_inr_formatted}
                    </div>
                  </div>

                  <div className="no-print flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/20 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <Printer className="h-3.5 w-3.5" /> Download PDF
                    </button>
                    {onSendToCompare && (
                      <button
                        type="button"
                        onClick={() => onSendToCompare(result.input_summary)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-400 transition-colors"
                      >
                        <GitCompareArrows className="h-3.5 w-3.5" /> Compare
                      </button>
                    )}
                  </div>
                </div>

                {/* Key Metrics Strip */}
                <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
                  <div>
                    <div className="text-[11px] text-slate-400">Price / sq. ft.</div>
                    <div className="font-display text-lg font-bold text-white tabular-nums">
                      {result.price_per_sqft_formatted}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Estimate Band</div>
                    <div className="font-display text-sm font-bold text-emerald-300 tabular-nums mt-0.5">
                      {result.estimate_range.low_formatted} – {result.estimate_range.high_formatted}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Locality Median</div>
                    <div className="font-display text-lg font-bold text-white tabular-nums">
                      {result.location_market_stats?.median_pps
                        ? `${formatINR(result.location_market_stats.median_pps)}/sf`
                        : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Dataset Base (b)</div>
                    <div className="font-display text-lg font-bold text-slate-200 tabular-nums">
                      {formatLakhs(result.base_price_lakhs)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Warnings if extrapolating */}
              {result.warnings?.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1.5">
                  {result.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-amber-900">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Summary Specs */}
              <div className="print-card rounded-2xl bg-white border border-slate-200/80 shadow-card p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-bold text-navy-950 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    Property Valuation Summary
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500">
                    Matched category: <strong className="text-navy-900">{result.canonical_location}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Configuration</div>
                    <div className="font-semibold text-navy-950 mt-0.5">
                      {result.input_summary.bhk} BHK · {result.input_summary.bath} Bath
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Total Area</div>
                    <div className="font-semibold text-navy-950 mt-0.5 tabular-nums">
                      {formatNumber(result.input_summary.total_sqft)} sq. ft.
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Area Type</div>
                    <div className="font-semibold text-navy-950 mt-0.5 truncate">
                      {result.input_summary.area_type}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-500">Status / Society</div>
                    <div className="font-semibold text-navy-950 mt-0.5 truncate">
                      {result.input_summary.is_ready_to_move ? 'Ready' : 'Under Const.'} ·{' '}
                      {result.input_summary.has_society ? 'Gated' : 'Standalone'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Feature Impact Chart */}
              <div className="print-card rounded-2xl bg-white border border-slate-200/80 shadow-card p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-display text-sm font-bold text-navy-950">
                      Feature Impact Breakdown (Exact NumPy Weights)
                    </h3>
                    <p className="text-xs text-slate-500">
                      How each attribute pushes the estimate above or below the bias baseline ({formatLakhs(result.base_price_lakhs)}).
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-medium">
                    <span className="flex items-center gap-1 text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Adds Value
                    </span>
                    <span className="flex items-center gap-1 text-rose-700">
                      <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Lowers Value
                    </span>
                  </div>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={breakdownChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(v) => `${v}L`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={132}
                        tick={{ fontSize: 11, fill: '#1e293b' }}
                      />
                      <ReferenceLine x={0} stroke="#475569" strokeWidth={1.2} />
                      <Tooltip
                        formatter={(value) => [formatLakhs(value), 'Contribution']}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="value" radius={[4, 4, 4, 4]}>
                        {breakdownChartData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.value >= 0 ? '#10b981' : '#f43f5e'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Compact Contribution Table */}
                <div className="mt-4 pt-3 border-t border-slate-100 grid sm:grid-cols-2 gap-2">
                  {result.feature_breakdown.map((item) => (
                    <div
                      key={item.feature}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                    >
                      <span className="text-slate-700 truncate pr-2">{item.label}</span>
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono font-semibold shrink-0 tabular-nums ${
                          item.direction === 'increase' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {item.direction === 'increase' ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        )}
                        {item.contribution_formatted}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Confidence Limitations */}
              <div className="print-card rounded-2xl border border-slate-200 bg-slate-50/90 p-4 text-xs leading-relaxed text-slate-600 flex items-start gap-2.5">
                <Info className="h-4 w-4 shrink-0 text-navy-600 mt-0.5" />
                <div>
                  <strong className="text-navy-950">Prediction Confidence &amp; Limitations:</strong>{' '}
                  {result.confidence_note}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
