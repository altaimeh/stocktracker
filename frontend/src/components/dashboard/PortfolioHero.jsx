import React from 'react';
import { useAuthStore } from '../../context/authStore';

/** Greeting + portfolio value + sparkline. Equity curve points come in as [{date, totalValue}]. */
export default function PortfolioHero({ account, equity }) {
  const { user } = useAuthStore();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const total = Number(account?.totalEquity ?? 0);
  const start = Number(account?.startingBalance ?? 100000);
  const todayChange = Number(account?.unrealizedPnl ?? 0);
  const todayPct = start > 0 ? (total - start) / start * 100 : 0;
  const up = todayChange >= 0;

  // Sparkline path from snapshot data
  const points = (equity || []).slice(-30).map((p, i, arr) => {
    const min = Math.min(...arr.map(x => Number(x.totalValue)));
    const max = Math.max(...arr.map(x => Number(x.totalValue)));
    const range = max - min || 1;
    const x = (i / Math.max(1, arr.length - 1)) * 100;
    const y = 100 - ((Number(p.totalValue) - min) / range) * 90 - 5;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="hero">
      <svg className="hero-spark" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id="hero-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
          </linearGradient>
        </defs>
        {points && (
          <>
            <polyline points={points} fill="none" stroke="#22c55e" strokeWidth="0.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <polygon points={`0,100 ${points} 100,100`} fill="url(#hero-grad)" />
          </>
        )}
      </svg>

      <div style={{ position:'relative', zIndex:1 }}>
        <div className="hero-greet">
          {greeting}, {user?.firstName || 'there'}
          <span style={{ fontSize:14 }}>{hour < 18 ? '☀️' : '🌙'}</span>
        </div>
        <div className="hero-label">Your portfolio value</div>
        <div className="hero-value">
          ${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <div className="hero-change" style={{ color: up ? 'var(--green)' : 'var(--red)' }}>
          <span>{up ? '▲' : '▼'}</span>
          <span>{up ? '+' : '-'}${Math.abs(todayChange).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <span>({up ? '+' : ''}{todayPct.toFixed(2)}%)</span>
          <span style={{ color:'var(--text-muted)', fontWeight:400 }}>Today</span>
        </div>
      </div>
    </div>
  );
}
