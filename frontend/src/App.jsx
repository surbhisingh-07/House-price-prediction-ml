import React, { useCallback, useEffect, useState } from 'react';
import DashboardSidebar from './components/DashboardSidebar';
import HomePage from './pages/HomePage';
import PredictPage from './pages/PredictPage';
import ComparePage from './pages/ComparePage';
import AnalyticsPage from './pages/AnalyticsPage';
import HistoryPage from './pages/HistoryPage';
import AboutModelPage from './pages/AboutModelPage';
import { api } from './api';

export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [health, setHealth] = useState(null);
  const [metadata, setMetadata] = useState(null);
  const [modelMetrics, setModelMetrics] = useState(null);
  const [historyCount, setHistoryCount] = useState(0);
  const [comparePrefill, setComparePrefill] = useState(null);

  const loadBootstrap = useCallback(async () => {
    try {
      const [h, m, mm, hist] = await Promise.allSettled([
        api.health(),
        api.metadata(),
        api.modelMetrics(),
        api.history(),
      ]);
      if (h.status === 'fulfilled') setHealth(h.value);
      if (m.status === 'fulfilled') setMetadata(m.value);
      if (mm.status === 'fulfilled') setModelMetrics(mm.value);
      if (hist.status === 'fulfilled') {
        setHistoryCount(hist.value?.summary?.total_predictions ?? hist.value?.count ?? 0);
      }
    } catch {
      // Errors handled individually inside each view
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const handleNavigate = (page) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendToCompare = (propertyInput) => {
    setComparePrefill(propertyInput);
    handleNavigate('compare');
  };

  const handlePredictionSaved = () => {
    setHistoryCount((c) => c + 1);
  };

  if (activePage === 'home') {
    return <HomePage onNavigate={handleNavigate} modelMetrics={modelMetrics} />;
  }

  return (
    <DashboardSidebar
      activePage={activePage}
      onNavigate={handleNavigate}
      health={health}
      historyCount={historyCount}
    >
      {activePage === 'predict' && (
        <PredictPage
          metadata={metadata}
          onPredictionSaved={handlePredictionSaved}
          onSendToCompare={handleSendToCompare}
        />
      )}
      {activePage === 'compare' && (
        <ComparePage metadata={metadata} prefillA={comparePrefill} />
      )}
      {activePage === 'analytics' && <AnalyticsPage />}
      {activePage === 'history' && (
        <HistoryPage
          metadata={metadata}
          onCountChange={setHistoryCount}
          onSendToCompare={handleSendToCompare}
        />
      )}
      {activePage === 'about' && <AboutModelPage modelMetrics={modelMetrics} />}
    </DashboardSidebar>
  );
}
