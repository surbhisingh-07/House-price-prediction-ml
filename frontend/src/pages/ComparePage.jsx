import React, { useEffect, useState } from 'react';
import { Award, GitCompareArrows, Loader2, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import SearchableLocationSelect from '../components/SearchableLocationSelect';
import { api } from '../api';
import { formatINR, formatLakhs, formatNumber } from '../utils/format';

const DEFAULT_A = {
  location: 'Whitefield',
  area_type: 'Super built-up Area',
  total_sqft: 1350,
  bhk: 2,
  bath: 2,
  balcony: 1,
  is_ready_to_move: true,
  has_society: true,
};

const DEFAULT_B = {
  location: 'Indiranagar',
  area_type: 'Built-up Area',
  total_sqft: 1650,
  bhk: 3,
  bath: 3,
  balcony: 2,
  is_ready_to_move: true,
  has_society: false,
};

function PropertyFormBox({ title, tagColor, data, onChange, locations, areaTypes }) {
  const update = (k, v) => onChange({ ...data, [k]: v });
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <span className={`h-3 w-3 rounded-full ${tagColor}`} />
        <h2 className="font-display text-base font-bold text-navy-950">{title}</h2>
      </div>
      <SearchableLocationSelect
        locations={locations}
        value={data.location}
        onChange={(loc) => update('location', loc)}
        label="Locality"
      />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Area (sq.ft.)
          </label>
          <input
            type="number"
            min={300}
            max={15000}
            value={data.total_sqft}
            onChange={(e) => update('total_sqft', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-navy-950 tabular-nums focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Area Type
          </label>
          <select
            value={data.area_type}
            onChange={(e) => update('area_type', e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none"
          >
            {areaTypes.map((at) => (
              <option key={at} value={at}>{at}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">BHK</label>
          <select
            value={data.bhk}
            onChange={(e) => update('bhk', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Bath</label>
          <select
            value={data.bath}
            onChange={(e) => update('bath', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Balcony</label>
          <select
            value={data.balcony}
            onChange={(e) => update('balcony', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm font-semibold text-navy-950 focus:border-emerald-500 focus:outline-none"
          >
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex items-center gap-4 text-xs text-slate-700">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={data.is_ready_to_move}
            onChange={(e) => update('is_ready_to_move', e.target.checked)}
            className="accent-emerald-600"
          />
          Ready to Move
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={data.has_society}
            onChange={(e) => update('has_society', e.target.checked)}
            className="accent-emerald-600"
          />
          Named Society
        </label>
      </div>
    </div>
  );
}

export default function ComparePage({ metadata, prefillA }) {
  const [propA, setPropA] = useState(prefillA || DEFAULT_A);
  const [propB, setPropB] = useState(DEFAULT_B);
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

  useEffect(() => {
    if (prefillA) {
      setPropA(prefillA);
    }
  }, [prefillA]);

  const runCompare = async (a = propA, b = propB) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.compare(
        { ...a, save_history: false },
        { ...b, save_history: false }
      );
      setResult(res);
    } catch (err) {
      setError(err.message || 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCompare(prefillA || DEFAULT_A, DEFAULT_B);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const priceChartData = result
    ? [
        {
          metric: 'Estimated Price (₹ Lakhs)',
          'Property A': result.property_a.predicted_price_lakhs,
          'Property B': result.property_b.predicted_price_lakhs,
        },
        {
          metric: 'Range Low (₹ Lakhs)',
          'Property A': result.property_a.estimate_range.low_lakhs,
          'Property B': result.property_b.estimate_range.low_lakhs,
        },
        {
          metric: 'Range High (₹ Lakhs)',
          'Property A': result.property_a.estimate_range.high_lakhs,
          'Property B': result.property_b.estimate_range.high_lakhs,
        },
      ]
    : [];

  const ppsChartData = result
    ? [
        {
          metric: 'Estimated ₹/sq.ft.',
          'Property A': result.property_a.price_per_sqft_inr,
          'Property B': result.property_b.price_per_sqft_inr,
        },
        {
          metric: 'Locality Median ₹/sq.ft.',
          'Property A': result.property_a.location_market_stats?.median_pps || 0,
          'Property B': result.property_b.location_market_stats?.median_pps || 0,
        },
      ]
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-1">
            Side-by-Side Valuation
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
            Compare Two Properties
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Compare estimated market price, ₹/sq.ft. efficiency, and real locality benchmarks head-to-head.
          </p>
        </div>

        <button
          onClick={() => runCompare()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-glow hover:bg-emerald-500 disabled:opacity-60 transition-all"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Compare Now
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <PropertyFormBox
          title="Property A"
          tagColor="bg-navy-900"
          data={propA}
          onChange={setPropA}
          locations={locations}
          areaTypes={areaTypes}
        />
        <PropertyFormBox
          title="Property B"
          tagColor="bg-emerald-500"
          data={propB}
          onChange={setPropB}
          locations={locations}
          areaTypes={areaTypes}
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6 animate-fade-up">
          {/* Summary Banner */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-navy-950 text-white p-5 shadow-card">
              <div className="text-xs text-slate-300">Property A · {result.property_a.input_summary.location}</div>
              <div className="font-display text-3xl font-bold mt-1 tabular-nums">
                {result.property_a.predicted_price_formatted}
              </div>
              <div className="text-xs text-emerald-300 mt-1 tabular-nums">
                {result.property_a.price_per_sqft_formatted}/sq.ft. · {formatNumber(result.property_a.input_summary.total_sqft)} sf
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card flex flex-col justify-center items-center text-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 mb-2">
                <GitCompareArrows className="h-[18px] w-[18px]" />
              </div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Price Difference (B − A)</div>
              <div className="font-display text-2xl font-bold text-navy-950 mt-0.5 tabular-nums">
                {result.comparison.price_diff_lakhs >= 0 ? '+' : ''}
                {formatLakhs(result.comparison.price_diff_lakhs)}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <Award className="h-3 w-3" />
                Better ₹/sq.ft. value: Property {result.comparison.better_value_per_sqft}
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-700 text-white p-5 shadow-card">
              <div className="text-xs text-emerald-100">Property B · {result.property_b.input_summary.location}</div>
              <div className="font-display text-3xl font-bold mt-1 tabular-nums">
                {result.property_b.predicted_price_formatted}
              </div>
              <div className="text-xs text-emerald-100 mt-1 tabular-nums">
                {result.property_b.price_per_sqft_formatted}/sq.ft. · {formatNumber(result.property_b.input_summary.total_sqft)} sf
              </div>
            </div>
          </div>

          {/* Interactive Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
              <h3 className="font-display text-sm font-bold text-navy-950 mb-1">
                Valuation &amp; Confidence Range Comparison
              </h3>
              <p className="text-xs text-slate-500 mb-4">Estimated market price and real MAE/MAPE interval (₹ Lakhs)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priceChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${v}L`} />
                    <Tooltip formatter={(val) => [formatLakhs(val), '']} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Property A" fill="#0f2342" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Property B" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card">
              <h3 className="font-display text-sm font-bold text-navy-950 mb-1">
                Rate per Square Foot vs Locality Median
              </h3>
              <p className="text-xs text-slate-500 mb-4">Compare unit cost efficiency against real Bengaluru listings</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ppsChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip formatter={(val) => [formatINR(val), '']} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Property A" fill="#0f2342" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Property B" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
