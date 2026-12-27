import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpDown,
  GitCompareArrows,
  History,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import { formatDateTime, formatINR, formatLakhs, formatNumber } from '../utils/format';

export default function HistoryPage({ metadata, onCountChange, onSendToCompare }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [areaType, setAreaType] = useState('All');
  const [bhk, setBhk] = useState('All');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');
  const [deletingId, setDeletingId] = useState(null);
  const [selected, setSelected] = useState(null);

  const areaTypes = metadata?.area_types || [
    'Super built-up Area',
    'Built-up Area',
    'Plot Area',
    'Carpet Area',
  ];

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.history({ search, area_type: areaType, bhk, sort_by: sortBy, sort_dir: sortDir });
      setItems(res.items || []);
      if (onCountChange) onCountChange(res.summary?.total_predictions ?? res.count ?? 0);
    } catch (err) {
      setError(err.message || 'Failed to load history.');
    } finally {
      setLoading(false);
    }
  }, [search, areaType, bhk, sortBy, sortDir, onCountChange]);

  useEffect(() => {
    const timer = setTimeout(loadHistory, 200);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await api.deleteHistory(id);
      if (selected?.id === id) setSelected(null);
      await loadHistory();
    } catch (err) {
      setError(err.message || 'Failed to delete record.');
    } finally {
      setDeletingId(null);
    }
  };

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-1">
          SQLite Storage
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
          Prediction History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Search, filter, inspect, compare, or delete past property valuations stored in SQLite.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-card grid sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-5 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by locality or area type..."
            className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={areaType}
            onChange={(e) => setAreaType(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-navy-950 focus:border-emerald-500 focus:outline-none"
          >
            <option value="All">All Area Types</option>
            {areaTypes.map((at) => (
              <option key={at} value={at}>{at}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <select
            value={bhk}
            onChange={(e) => setBhk(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-navy-950 focus:border-emerald-500 focus:outline-none"
          >
            <option value="All">All BHK</option>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={String(n)}>{n} BHK</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 text-right text-xs font-semibold text-slate-500 tabular-nums">
          {items.length} record{items.length === 1 ? '' : 's'}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Table Card */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" /> Loading history...
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <History className="h-6 w-6" />
            </div>
            <div className="font-display text-base font-bold text-navy-950">No predictions found</div>
            <p className="text-xs text-slate-500">
              Try adjusting your filters or run a new property valuation on the Price Predictor page.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10.5px]">
                <tr>
                  <th className="py-3 px-4">Locality</th>
                  <th className="py-3 px-3">Config</th>
                  <th className="py-3 px-3">
                    <button onClick={() => toggleSort('sqft')} className="inline-flex items-center gap-1 hover:text-navy-950">
                      Area <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button onClick={() => toggleSort('price')} className="inline-flex items-center gap-1 hover:text-navy-950">
                      Estimated Price <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button onClick={() => toggleSort('pps')} className="inline-flex items-center gap-1 hover:text-navy-950">
                      ₹/sq.ft. <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button onClick={() => toggleSort('created_at')} className="inline-flex items-center gap-1 hover:text-navy-950">
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelected(row)}
                    className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-navy-950">{row.location}</div>
                      <div className="text-[11px] text-slate-500">{row.area_type}</div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700 font-medium">
                      {row.bhk} BHK · {row.bath} Bath
                    </td>
                    <td className="py-3.5 px-3 font-medium text-slate-700 tabular-nums">
                      {formatNumber(row.total_sqft)} sf
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="font-display font-bold text-emerald-700 text-sm tabular-nums">
                        {formatLakhs(row.predicted_price_lakhs)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 font-mono tabular-nums">
                      {formatINR(row.price_per_sqft_inr)}
                    </td>
                    <td className="py-3.5 px-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(row.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {onSendToCompare && (
                          <button
                            onClick={() =>
                              onSendToCompare({
                                location: row.location,
                                area_type: row.area_type,
                                total_sqft: row.total_sqft,
                                bhk: row.bhk,
                                bath: row.bath,
                                balcony: row.balcony,
                                is_ready_to_move: row.is_ready_to_move,
                                has_society: row.has_society,
                              })
                            }
                            title="Load into Compare"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                          >
                            <GitCompareArrows className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          disabled={deletingId === row.id}
                          onClick={() => handleDelete(row.id)}
                          title="Delete prediction"
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50"
                        >
                          {deletingId === row.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspection Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 p-6 space-y-4 animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">
                  Prediction Record #{selected.id}
                </div>
                <h3 className="font-display text-xl font-bold text-navy-950 mt-0.5">
                  {selected.location}
                </h3>
                <p className="text-xs text-slate-500">{formatDateTime(selected.created_at)}</p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-navy-950 text-white p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-300">Estimated Price</div>
                <div className="font-display text-3xl font-bold tabular-nums">
                  {formatLakhs(selected.predicted_price_lakhs)}
                </div>
                <div className="text-xs font-mono text-emerald-300">
                  {formatINR(selected.predicted_price_inr)}
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="text-slate-400">Rate / sq.ft.</div>
                <div className="font-bold text-base tabular-nums">
                  {formatINR(selected.price_per_sqft_inr)}
                </div>
                <div className="text-emerald-300 mt-1">
                  {formatLakhs(selected.range_low_lakhs)} – {formatLakhs(selected.range_high_lakhs)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="text-slate-500">Area</div>
                <div className="font-semibold text-navy-950">{formatNumber(selected.total_sqft)} sf</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="text-slate-500">Layout</div>
                <div className="font-semibold text-navy-950">
                  {selected.bhk} BHK · {selected.bath} Bath
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <div className="text-slate-500">Area Type</div>
                <div className="font-semibold text-navy-950 truncate">{selected.area_type}</div>
              </div>
            </div>

            {selected.feature_breakdown?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">Feature Contributions</div>
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {selected.feature_breakdown.map((b, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs rounded-lg bg-slate-50 px-3 py-1.5"
                    >
                      <span className="text-slate-700 truncate pr-2">{b.label}</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          b.direction === 'increase' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {b.contribution_formatted}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
