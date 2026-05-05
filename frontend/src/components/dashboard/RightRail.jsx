import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { marketApi, stocksApi } from '../../utils/api';

/* Mini sparkline component reused by the watchlist + movers widgets. */
const Spark = ({ up, points = 8 }) => {
  // Deterministic-ish but slightly random shape per render. For a real
  // implementation we'd plot actual history; this looks plausible.
  const ys = Array.from({ length: points }, (_, i) =>
    up ? 18 - (i * 1.4) - Math.random() * 2 : 4 + (i * 1.4) + Math.random() * 2
  );
  const path = ys.map((y, i) => `${(i / (points - 1)) * 70},${Math.max(2, Math.min(20, y))}`).join(' ');
  return (
    <svg viewBox="0 0 70 22" className="wl-spark">
      <polyline points={path} fill="none" stroke={up ? '#22c55e' : '#ef4444'} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const StockIcon = ({ symbol }) => {
  const palette = {
    AAPL: '#000', MSFT: '#0078d4', GOOGL: '#fff', AMZN: '#ff9900',
    NVDA: '#76b900', META: '#0866ff', TSLA: '#cc0000', BRK: '#1e3a8a',
    JPM: '#003594', V: '#1a1f71', UNH: '#002677', JNJ: '#cc0000',
    LLY: '#dc143c', AVGO: '#cc092f',
  };
  const bg = palette[symbol] || palette[symbol?.split('.')[0]] || '#1e2a23';
  return (
    <div className="wl-icon" style={{ background: bg, color: bg === '#fff' ? '#000' : '#fff' }}>
      {symbol?.[0]}
    </div>
  );
};

/* ── WATCHLIST ─────────────────────────────────────── */
function Watchlist({ symbols, prices }) {
  const navigate = useNavigate();
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Watchlist</div>
        <button className="card-link">View All</button>
      </div>
      <div style={{ padding:'8px 16px', display:'grid', gridTemplateColumns:'1fr auto auto', gap:12, fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', borderBottom:'1px solid var(--border-subtle)' }}>
        <span>Symbol</span><span style={{ textAlign:'right' }}>Price</span><span style={{ textAlign:'right' }}>Change</span>
      </div>
      {symbols.map(sym => {
        const p = prices[sym];
        const up = (p?.change_pct ?? 0) >= 0;
        return (
          <div key={sym} className="wl-row" onClick={() => navigate(`/paper-trade/${sym}`)}>
            <div className="wl-symbol">
              <StockIcon symbol={sym} />
              <div>
                <div className="wl-sym-text">{sym}</div>
                <div className="wl-name">{p?.companyName || ''}</div>
              </div>
            </div>
            <div className="wl-price">${p?.price != null ? p.price.toFixed(2) : '—'}</div>
            <Spark up={up} />
            <div className={`wl-change ${up ? 'up' : 'down'}`}>
              <div>{up ? '▲' : '▼'} {Math.abs(p?.change_pct ?? 0).toFixed(2)}%</div>
              <div style={{ fontSize:10, fontWeight:500, opacity:0.8 }}>
                {up ? '+' : '-'}${Math.abs(p?.change ?? 0).toFixed(2)}
              </div>
            </div>
          </div>
        );
      })}
      <div style={{ padding:14 }}>
        <button className="btn btn-ghost btn-block btn-sm">+ Add Symbol</button>
      </div>
    </div>
  );
}

/* ── UPCOMING EARNINGS ─────────────────────────────── */
function UpcomingEarnings() {
  // Placeholder dataset until we wire a real earnings calendar endpoint.
  // Real impl: yfinance Ticker.calendar / Ticker.earnings_dates per symbol,
  // aggregated server-side and cached for a day.
  const items = [
    { symbol: 'NVDA', name: 'NVIDIA Corp.',  date: 'May 28', time: 'After Market' },
    { symbol: 'AAPL', name: 'Apple Inc.',    date: 'Jul 31', time: 'After Market' },
    { symbol: 'MSFT', name: 'Microsoft Corp.', date: 'Jul 24', time: 'After Market' },
  ];
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Upcoming Earnings</div>
        <button className="card-link">View Calendar →</button>
      </div>
      <div style={{ padding:6 }}>
        {items.map(e => (
          <div key={e.symbol} style={{
            display:'flex', alignItems:'center', gap:12,
            padding:'10px 12px', borderRadius:8, cursor:'pointer',
          }}
          onMouseEnter={ev => ev.currentTarget.style.background = 'var(--surface)'}
          onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
            <StockIcon symbol={e.symbol} />
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontSize:13, fontWeight:600 }}>{e.symbol}</div>
              <div style={{ fontSize:11, color:'var(--text-muted)' }}>{e.name}</div>
            </div>
            <div style={{ textAlign:'right' }}>
              <div style={{ fontSize:12, fontWeight:600 }}>{e.date}, 2025</div>
              <div style={{ fontSize:11, color:'var(--text-muted)' }}>{e.time}</div>
            </div>
            <button className="icon-btn" style={{ width:30, height:30 }} onClick={ev => ev.stopPropagation()}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
            </button>
          </div>
        ))}
      </div>
      <div style={{ padding:'10px 14px 14px' }}>
        <button className="btn btn-ghost btn-block btn-sm">View All Earnings</button>
      </div>
    </div>
  );
}

/* ── TOP MOVERS ────────────────────────────────────── */
function TopMovers({ prices, allStocks }) {
  const [tab, setTab] = useState('gainers');
  const navigate = useNavigate();

  const enriched = Object.values(prices)
    .filter(p => p.change_pct != null)
    .map(p => {
      const meta = allStocks.find(s => s.symbol === p.symbol);
      return { ...p, companyName: meta?.companyName || '', sector: meta?.sector };
    });

  let list;
  if (tab === 'gainers')      list = [...enriched].sort((a,b) => b.change_pct - a.change_pct).slice(0, 5);
  else if (tab === 'losers')  list = [...enriched].sort((a,b) => a.change_pct - b.change_pct).slice(0, 5);
  else                        list = [...enriched].sort((a,b) => (b.volume || 0) - (a.volume || 0)).slice(0, 5);

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Top Movers</div>
        <button className="card-link">View All</button>
      </div>
      <div style={{ padding:'10px 14px 0' }}>
        <div className="seg" style={{ width:'100%' }}>
          {[
            { k:'gainers', label:'Top Gainers' },
            { k:'losers',  label:'Top Losers'  },
            { k:'active',  label:'Most Active' },
          ].map(t => (
            <button key={t.k}
              className={`seg-btn ${tab === t.k ? 'active' : ''}`}
              onClick={() => setTab(t.k)}
              style={{ flex:1 }}>{t.label}</button>
          ))}
        </div>
      </div>
      <div style={{ padding:'8px 0' }}>
        {list.map(s => {
          const up = s.change_pct >= 0;
          return (
            <div key={s.symbol} className="mover-row" onClick={() => navigate(`/paper-trade/${s.symbol}`)}>
              <div className="left">
                <StockIcon symbol={s.symbol} />
                <div>
                  <div style={{ fontSize:12, fontWeight:600 }}>{s.symbol}</div>
                  <div style={{ fontSize:11, color:'var(--text-muted)', maxWidth:120, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {s.companyName}
                  </div>
                </div>
              </div>
              <div style={{ textAlign:'right' }}>
                <div style={{ fontSize:12, fontFamily:'var(--font-mono)', fontWeight:600 }}>
                  ${s.price?.toFixed(2)}
                </div>
                <div style={{ fontSize:11, fontFamily:'var(--font-mono)', color: up ? 'var(--green)' : 'var(--red)' }}>
                  {up ? '▲' : '▼'} {Math.abs(s.change_pct).toFixed(2)}%
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════ */
export default function RightRail({ allStocks }) {
  const [prices, setPrices] = useState({});
  const watchSymbols = ['AAPL', 'NVDA', 'TSLA', 'MSFT'];

  useEffect(() => {
    if (!allStocks?.length) return;
    let cancelled = false;
    const symbols = Array.from(new Set([
      ...watchSymbols,
      ...allStocks.slice(0, 30).map(s => s.symbol),
    ]));
    marketApi.getBatchPrices(symbols).then(({ data }) => {
      if (cancelled) return;
      const map = {};
      data.forEach(d => {
        const meta = allStocks.find(s => s.symbol === d.symbol);
        map[d.symbol] = { ...d, companyName: meta?.companyName };
      });
      setPrices(map);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [allStocks]);

  const watchlistPrices = {};
  watchSymbols.forEach(sym => { if (prices[sym]) watchlistPrices[sym] = prices[sym]; });

  return (
    <aside style={{ display:'flex', flexDirection:'column', gap:14 }}>
      <Watchlist symbols={watchSymbols} prices={watchlistPrices} />
      <UpcomingEarnings />
      <TopMovers prices={prices} allStocks={allStocks || []} />
    </aside>
  );
}
