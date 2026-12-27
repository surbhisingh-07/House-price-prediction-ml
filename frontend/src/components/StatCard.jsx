import React from 'react';

export default function StatCard({ label, value, subtext, icon: Icon, accent = 'navy', trend }) {
  const accentStyles = {
    navy: 'bg-navy-50 text-navy-800 border-navy-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    sky: 'bg-sky-50 text-sky-700 border-sky-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
  };

  return (
    <div className="group rounded-2xl bg-white border border-slate-200/80 p-5 shadow-card hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
          <div className="mt-2 font-display text-2xl sm:text-[26px] font-bold text-navy-950 tabular-nums truncate">
            {value}
          </div>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              accentStyles[accent] || accentStyles.navy
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(subtext || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">{subtext}</span>
          {trend && (
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              {trend}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
