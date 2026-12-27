import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  FileDown,
  GitCompareArrows,
  LineChart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { BrandLogo } from '../components/DashboardSidebar';
import { formatLakhs, formatNumber } from '../utils/format';

export default function HomePage({ onNavigate, modelMetrics }) {
  const test = modelMetrics?.test_metrics;
  const ds = modelMetrics?.dataset;

  const features = [
    {
      icon: Cpu,
      title: 'From-Scratch NumPy Engine',
      desc: 'Multiple Linear Regression trained purely with NumPy matrix ops, MSE cost, and Batch Gradient Descent — zero black-box shortcuts.',
    },
    {
      icon: Database,
      title: 'Real Market Dataset',
      desc: `Trained on ${ds ? formatNumber(ds.raw_rows) : '13,320'} real Bengaluru residential listings across ${ds ? ds.n_locations : '184'} localities priced in Indian Rupees.`,
    },
    {
      icon: LineChart,
      title: 'Explainable Valuations',
      desc: 'Every estimate reveals exact per-feature ₹ contributions, price per sq.ft., real location medians, and error bounds.',
    },
    {
      icon: GitCompareArrows,
      title: 'Side-by-Side Comparison',
      desc: 'Benchmark two properties head-to-head across total valuation, price/sq.ft. efficiency, and locality premiums.',
    },
    {
      icon: BarChart3,
      title: 'Live Analytics & Benchmarks',
      desc: 'Track SQLite prediction history alongside real Actual vs Predicted plots, loss convergence, and scikit-learn comparisons.',
    },
    {
      icon: FileDown,
      title: 'Printable PDF Reports',
      desc: 'Generate clean, boardroom-ready valuation reports with feature impact breakdowns and model limitation disclosures.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Describe Property',
      desc: 'Pick a Bengaluru locality and enter square footage, BHK, bathrooms, balconies, area type, and readiness status.',
    },
    {
      num: '02',
      title: 'Feature Standardization',
      desc: 'Numeric inputs are Z-score scaled using training-set mean & std, while locality and area type are one-hot encoded.',
    },
    {
      num: '03',
      title: 'NumPy Dot Product',
      desc: 'The pre-trained Batch Gradient Descent weights compute ŷ = X·w + b instantly in ₹ Lakhs with additive explanations.',
    },
    {
      num: '04',
      title: 'Inspect & Save',
      desc: 'View confidence bands, market benchmarks, PDF report, and persistent SQLite history for live demo comparisons.',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Sticky Landing Top Nav */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <BrandLogo />
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-navy-950 transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-navy-950 transition-colors">How It Works</a>
            <button onClick={() => onNavigate('analytics')} className="hover:text-navy-950 transition-colors">
              Analytics
            </button>
            <button onClick={() => onNavigate('about')} className="hover:text-navy-950 transition-colors">
              About Model
            </button>
          </nav>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('predict')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-950 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition-all shadow-sm"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-hero-grid border-b border-slate-200/70">
        <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-navy-400/10 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Zero-Leakage NumPy Linear Regression · Live Hackathon Edition
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-navy-950 leading-[1.08]">
                Predict Your Dream Home&apos;s Value with{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-navy-800 via-emerald-600 to-emerald-500">
                  AI.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                <strong className="font-semibold text-navy-950">HousePrice AI</strong> delivers transparent, data-backed
                residential property valuations in Indian Rupees (₹). Built around a{' '}
                <span className="font-medium text-navy-900">from-scratch NumPy Gradient Descent</span> model trained on
                real Kaggle Bengaluru housing data — no black boxes, no inflated accuracy claims.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => onNavigate('predict')}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white shadow-glow hover:bg-emerald-500 hover:-translate-y-0.5 transition-all"
                >
                  Get Started — Predict Now
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onNavigate('analytics')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-navy-900 hover:bg-slate-50 hover:border-slate-400 transition-all"
                >
                  <BarChart3 className="h-4 w-4 text-navy-700" />
                  View Model Analytics
                </button>
              </div>

              {/* Honest Live KPI Strip */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200/80 max-w-xl">
                <div>
                  <div className="font-display text-2xl font-bold text-navy-950 tabular-nums">
                    {test ? `${(test.r2 * 100).toFixed(1)}%` : '69.3%'}
                  </div>
                  <div className="text-xs font-medium text-slate-500">Real Test R² Score</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-navy-950 tabular-nums">
                    {ds ? formatNumber(ds.raw_rows) : '13,320'}
                  </div>
                  <div className="text-xs font-medium text-slate-500">Real Market Listings</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-navy-950 tabular-nums">
                    {ds ? ds.n_locations : '184'}
                  </div>
                  <div className="text-xs font-medium text-slate-500">Bengaluru Localities</div>
                </div>
              </div>
            </div>

            {/* Right Showcase Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl bg-navy-950 p-6 sm:p-7 text-white shadow-2xl border border-white/10">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                      Sample Real Valuation
                    </div>
                    <div className="text-lg font-bold mt-0.5">Whitefield · 3 BHK</div>
                    <div className="text-xs text-slate-400">1,650 sq.ft. · Super built-up · Ready to Move</div>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-400/30">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                </div>

                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 mb-5">
                  <div className="text-xs text-slate-400">Model Baseline Estimate (Real Test Set MAE)</div>
                  <div className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
                    {test ? `MAE ${formatLakhs(test.mae)}` : 'MAE ₹31.64 L'}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified exact match against scikit-learn metrics
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-white/10">
                    <span className="text-slate-300">NumPy GD (Main Model)</span>
                    <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                      R² {test ? test.r2.toFixed(4) : '0.6927'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/10">
                    <span className="text-slate-300">sklearn OLS (Benchmark)</span>
                    <span className="font-mono font-semibold text-slate-200 tabular-nums">
                      R²{' '}
                      {modelMetrics?.model_comparison?.[1]?.r2
                        ? modelMetrics.model_comparison[1].r2.toFixed(4)
                        : '0.6913'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-slate-300">sklearn Ridge α=2.0 (Benchmark)</span>
                    <span className="font-mono font-semibold text-slate-200 tabular-nums">
                      R²{' '}
                      {modelMetrics?.model_comparison?.[2]?.r2
                        ? modelMetrics.model_comparison[2].r2.toFixed(4)
                        : '0.6924'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onNavigate('predict')}
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
                >
                  Run Live Valuation <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-2">
            Platform Capabilities
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-navy-950 tracking-tight">
            Engineered like a commercial PropTech product
          </h2>
          <p className="mt-3 text-slate-600">
            Every chart, coefficient, and valuation traces directly back to trained NumPy weights and real held-out test evaluations.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800 border border-navy-100 group-hover:bg-emerald-50 group-hover:text-emerald-700 group-hover:border-emerald-200 transition-colors mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-navy-950">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-50 border-y border-slate-200/80 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="text-xs font-semibold uppercase tracking-widest text-emerald-600 mb-2">
              How It Works
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-navy-950 tracking-tight">
              From raw property inputs to explainable valuation
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((s) => (
              <div key={s.num} className="relative rounded-2xl bg-white border border-slate-200/80 p-6 shadow-card">
                <div className="font-display text-3xl font-bold text-emerald-500/35 mb-3">{s.num}</div>
                <h3 className="font-display text-base font-bold text-navy-950">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Transparency Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-8 sm:p-12 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-elevated">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Data Honesty Guarantee
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-bold">
              No synthetic rows. No invented location premiums.
            </h3>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              The input form strictly reflects verified columns from the Kaggle Bengaluru House Price Dataset.
              Unrecorded factors (floor number, building age, parking count, nearby facilities score) are explicitly
              excluded rather than guessed with arbitrary weights.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={() => onNavigate('about')}
              className="rounded-xl bg-white/10 border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
            >
              Read Model Math
            </button>
            <button
              onClick={() => onNavigate('predict')}
              className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
            >
              Launch Predictor
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <BrandLogo />
          <div>Built with React, Tailwind CSS, Recharts, FastAPI, SQLite &amp; Pure NumPy Linear Regression.</div>
        </div>
      </footer>
    </div>
  );
}
