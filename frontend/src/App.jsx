import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './context/authStore';
import { useMarketStatus } from './hooks/useMarketStatus';
import LoginPage from './components/auth/LoginPage';
import RegisterPage from './components/auth/RegisterPage';
import ActivatePage from './components/auth/ActivatePage';

import AppShell from './components/layout/AppShell';
import DashboardPage from './components/dashboard/DashboardPage';
import DiscoverPage from './components/discover/DiscoverPage';
import MarketsPage from './components/markets/MarketsPage';
import StockDetailPage from './components/stocks/StockDetailPage';
import OptionsPage from './components/options/OptionsPage';
import PortfolioPage from './components/portfolio/PortfolioPage';
import NewsPage from './components/news/NewsPage';
import AccountPage from './components/account/AccountPage';
import './styles/globals.css';

/* Gate that redirects unauthenticated visitors to /login. */
function ProtectedRoute({ children }) {
  const { token } = useAuthStore();
  if (!token) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

function AppWithTheme() {
  const { isOpen } = useMarketStatus();

  // Lock to dark for the new Stonks aesthetic. Light mode coming soon.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  }, [isOpen]);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--toast-bg)',
            color: 'var(--toast-text)',
            border: '1px solid var(--border)',
            fontFamily: 'var(--font-sans)',
            fontSize: '13px',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }}
      />
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/activate" element={<ActivatePage />} />

        {/* Authenticated, wrapped by AppShell */}
        <Route path="/"            element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/discover"    element={<ProtectedRoute><DiscoverPage /></ProtectedRoute>} />
        <Route path="/markets"     element={<ProtectedRoute><MarketsPage /></ProtectedRoute>} />
        <Route path="/paper-trade" element={<ProtectedRoute><StockDetailPage /></ProtectedRoute>} />
        <Route path="/paper-trade/:symbol" element={<ProtectedRoute><StockDetailPage /></ProtectedRoute>} />
        <Route path="/options"     element={<ProtectedRoute><OptionsPage /></ProtectedRoute>} />
        <Route path="/options/:symbol" element={<ProtectedRoute><OptionsPage /></ProtectedRoute>} />
        <Route path="/portfolio"   element={<ProtectedRoute><PortfolioPage /></ProtectedRoute>} />
        <Route path="/news"        element={<ProtectedRoute><NewsPage /></ProtectedRoute>} />
        <Route path="/account"     element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return <BrowserRouter><AppWithTheme /></BrowserRouter>;
}
