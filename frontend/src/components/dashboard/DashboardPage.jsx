import React, { useEffect, useState, useCallback } from 'react';
import { tradingApi, stocksApi } from '../../utils/api';
import PortfolioHero from './PortfolioHero';
import PortfolioChart from './PortfolioChart';
import QuickActions from './QuickActions';
import MarketNews from './MarketNews';
import RightRail from './RightRail';

/**
 * Main dashboard. Two-column layout on desktop:
 *
 *   ┌──────────────────────────────────────────┬──────────────┐
 *   │ Hero  →  Performance chart  →  Quick     │  Watchlist   │
 *   │ actions  →  Market News                  │  Earnings    │
 *   │                                          │  Top Movers  │
 *   └──────────────────────────────────────────┴──────────────┘
 */
export default function DashboardPage() {
  const [account, setAccount] = useState(null);
  const [equity, setEquity] = useState([]);
  const [allStocks, setAllStocks] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const [p, e, s] = await Promise.all([
        tradingApi.getPortfolio(),
        tradingApi.getEquityCurve(),
        stocksApi.getAll(),
      ]);
      setAccount(p.data.account);
      setEquity(e.data);
      setAllStocks(s.data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="page" style={{ display:'grid', gridTemplateColumns: '1fr', gap:0 }}>
      <div className="dashboard-grid" style={{
        display:'grid',
        gridTemplateColumns:'minmax(0, 1fr) minmax(280px, 360px)',
        gap:18,
      }}>
        <main style={{ display:'flex', flexDirection:'column', gap:18, minWidth:0 }}>
          <PortfolioHero account={account} equity={equity} />
          <PortfolioChart account={account} equity={equity} />
          <QuickActions />
          <MarketNews />
        </main>
        <RightRail allStocks={allStocks} />
      </div>

      <style>{`
        @media (max-width: 1280px) {
          .dashboard-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
