import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  GitCompareArrows,
  History,
  Home,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'home', label: 'Overview', icon: Home, badge: null },
  { id: 'predict', label: 'Price Predictor', icon: Calculator, badge: 'AI' },
  { id: 'compare', label: 'Compare Homes', icon: GitCompareArrows, badge: null },
  { id: 'analytics', label: 'Analytics Dashboard', icon: BarChart3, badge: null },
  { id: 'history', label: 'Prediction History', icon: History, badge: null },
  { id: 'about', label: 'About Model', icon: BookOpen, badge: 'Math' },
];

export function BrandLogo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-sm ${
          dark
            ? 'bg-emerald-500 text-white'
            : 'bg-gradient-to-br from-navy-900 to-navy-700 text-emerald-400'
        }`}
      >
        <Building2 className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <div
          className={`font-display text-base font-bold tracking-tight ${
            dark ? 'text-white' : 'text-navy-950'
          }`}
        >
          HousePrice <span className="text-emerald-500">AI</span>
        </div>
        <div className={`text-[10.5px] font-medium ${dark ? 'text-slate-300' : 'text-slate-500'}`}>
          Smart Valuation Engine
        </div>
      </div>
    </div>
  );
}

export default function DashboardSidebar({
  activePage,
  onNavigate,
  health,
  historyCount,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const isHealthy = health?.status === 'ok';

  return (
    <div className="flex min-h-screen bg-[#f6f8fb]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-navy-950 text-white border-r border-navy-800/80 z-30">
        <div className="flex h-16 items-center px-5 border-b border-white/10">
          <button onClick={() => handleNav('home')} className="text-left focus:outline-none">
            <BrandLogo dark />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <div className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-widest text-slate-400">
            Workspace
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`group w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25 shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      active ? 'text-emerald-400' : 'text-slate-400 group-hover:text-white'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'history' && historyCount > 0 ? (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200 tabular-nums">
                    {historyCount}
                  </span>
                ) : item.badge ? (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${
                      active
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Live Model Status Card */}
        <div className="p-3.5 border-t border-white/10">
          <div className="rounded-xl bg-navy-900/90 border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Activity className="h-3.5 w-3.5 text-emerald-400" />
                Model Engine
              </span>
              {isHealthy ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-amber-300">
                  <AlertCircle className="h-3 w-3" /> Offline
                </span>
              )}
            </div>
            <div className="text-[11px] leading-relaxed text-slate-400">
              NumPy Linear Regression (Batch GD)
            </div>
            {health?.test_r2 !== undefined && health?.test_r2 !== null && (
              <div className="flex items-center justify-between pt-1.5 border-t border-white/10 text-[11px]">
                <span className="text-slate-400">Held-out Test R²</span>
                <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                  {Number(health.test_r2).toFixed(4)}
                </span>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <div className="no-print lg:hidden fixed top-0 inset-x-0 h-14 bg-white/95 backdrop-blur border-b border-slate-200 z-40 flex items-center justify-between px-4">
        <button onClick={() => handleNav('home')}>
          <BrandLogo />
        </button>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="p-2 rounded-lg text-navy-900 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[82vw] bg-navy-950 text-white h-full flex flex-col shadow-2xl">
            <div className="flex h-14 items-center justify-between px-4 border-b border-white/10">
              <BrandLogo dark />
              <button onClick={() => setMobileOpen(false)} className="p-1.5 text-slate-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/25'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <main className="flex-1 pt-16 lg:pt-0">{children}</main>
      </div>
    </div>
  );
}
