import React, { useState, useEffect, useCallback } from 'react';
import { watchlistApi, groupApi, stocksApi, marketApi } from '../../utils/api';
import { useMarketStatus } from '../../hooks/useMarketStatus';
import { useServiceStatus } from '../../hooks/useServiceStatus';
import { useAuthStore } from '../../context/authStore';
import Sidebar from '../layout/Sidebar';
import StockRow from '../stocks/StockRow';
import StockDetailModal from '../stocks/StockDetailModal';
import StockChart from '../charts/StockChart';
import PortfolioPage from '../portfolio/PortfolioPage';
import toast from 'react-hot-toast';

/* ── Service offline banner ── */
function ServiceBanner({ online, retry }) {
  if (online) return null;
  return (
    <div style={{
      background: 'rgba(239,68,68,0.08)',
      borderBottom: '1px solid rgba(239,68,68,0.25)',
      padding: '10px 16px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 12, flexWrap: 'wrap', flexShrink: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 16 }}>📡</span>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--red)' }}>
            Market data service unreachable
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            Charts and live prices are unavailable. Ensure the Python service is running on port 8000.
          </div>
        </div>
      </div>
      <button className="btn btn-ghost btn-sm" onClick={retry} style={{ flexShrink: 0, fontSize: 12 }}>
        ⟳ Retry
      </button>
    </div>
  );
}

/* ── Stock table wrapper ── */
function StockTable({ stocks, watchlists, onStockClick, showRemove, onRemove }) {
  if (!stocks.length) return (
    <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
      <div style={{ fontSize: 36, marginBottom: 10 }}>📋</div>
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>No stocks here yet</div>
      <div style={{ fontSize: 12 }}>Use Search or All Stocks to add</div>
    </div>
  );
  return (
    <div className="table-wrapper">
      <table className="stock-table">
        <thead>
          <tr>
            <th>Stock</th>
            <th className="col-sector">Sector</th>
            <th>Price</th>
            <th>Change</th>
            <th>%</th>
            <th className="col-volume">Volume</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {stocks.map(s => (
            <StockRow key={s.id} stock={s} onClick={() => onStockClick(s)}
              showRemove={showRemove} onRemove={onRemove} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── Search View ── */
function SearchView({ allStocks, watchlists, onStockClick }) {
  const [query, setQuery] = useState('');
  const results = query.trim()
    ? allStocks.filter(s => s.symbol.toLowerCase().includes(query.toLowerCase()) || s.companyName.toLowerCase().includes(query.toLowerCase())).slice(0, 15)
    : [];

  return (
    <div className="page-padding">
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Search Stocks</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Searching {allStocks.length} stocks</p>
      </div>
      <div className="search-bar" style={{ marginBottom: 16 }}>
        <span style={{ color: 'var(--text-muted)', fontSize: 16, flexShrink: 0 }}>⌕</span>
        <input placeholder="Ticker or company name…" value={query} onChange={e => setQuery(e.target.value)} autoFocus />
        {query && <button onClick={() => setQuery('')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, padding: 2 }}>✕</button>}
      </div>
      {results.length > 0 && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <StockTable stocks={results} watchlists={watchlists} onStockClick={onStockClick} />
        </div>
      )}
      {query && !results.length && (
        <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
          <div>No results for "{query}"</div>
        </div>
      )}
    </div>
  );
}

/* ── All Stocks View ── */
function AllStocksView({ allStocks, watchlists, onStockClick }) {
  const [sector, setSector] = useState('All');
  const sectors = ['All', ...new Set(allStocks.map(s => s.sector).filter(Boolean))].sort();
  const filtered = sector === 'All' ? allStocks : allStocks.filter(s => s.sector === sector);

  return (
    <div className="page-padding">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>All Stocks</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{allStocks.length}/50 tracked</p>
        </div>
        <div className="tabs" style={{ maxWidth: '100%' }}>
          {sectors.slice(0, 6).map(s => (
            <button key={s} className={`tab ${sector === s ? 'active' : ''}`} onClick={() => setSector(s)} style={{ fontSize: 11 }}>{s}</button>
          ))}
        </div>
      </div>
      <div className="card" style={{ overflow: 'hidden' }}>
        <StockTable stocks={filtered} watchlists={watchlists} onStockClick={onStockClick} />
      </div>
    </div>
  );
}

/* ── Watchlist View ── */
function WatchlistView({ watchlist, watchlists, onStockClick, onRefresh }) {
  const removeStock = async (stockId) => {
    try { await watchlistApi.removeStock(watchlist.id, stockId); onRefresh(); toast.success('Removed'); }
    catch { toast.error('Failed to remove'); }
  };
  return (
    <div className="page-padding">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <span style={{ width: 12, height: 12, borderRadius: '50%', background: watchlist.color, display: 'inline-block', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{watchlist.name}</h2>
          {watchlist.description && <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{watchlist.description}</p>}
        </div>
        <span className="badge badge-gray">{watchlist.stocks?.length || 0} stocks</span>
      </div>
      <div className="card" style={{ overflow: 'hidden' }}>
        <StockTable stocks={watchlist.stocks || []} watchlists={watchlists} onStockClick={onStockClick} showRemove onRemove={removeStock} />
      </div>
    </div>
  );
}

/* ── Dashboard Home ── */
function DashboardHome({ allStocks, watchlists, onStockClick }) {
  const { isOpen } = useMarketStatus();
  const [movers, setMovers] = useState({ gainers: [], losers: [] });
  const [loadingMovers, setLoadingMovers] = useState(true);

  useEffect(() => {
    if (!allStocks.length) return;
    marketApi.getBatchPrices(allStocks.slice(0, 20).map(s => s.symbol))
      .then(({ data }) => {
        const sorted = data.filter(d => d.change_pct != null).sort((a, b) => b.change_pct - a.change_pct);
        const enrich = arr => arr.map(d => ({ ...d, ...allStocks.find(s => s.symbol === d.symbol) }));
        setMovers({ gainers: enrich(sorted.slice(0, 5)), losers: enrich(sorted.slice(-5).reverse()) });
        setLoadingMovers(false);
      }).catch(() => setLoadingMovers(false));
  }, [allStocks]);

  return (
    <div className="page-padding">
      {/* Title */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Market Dashboard</h1>
          <span className={`badge ${isOpen ? 'badge-green' : 'badge-red'}`}>
            <span style={{ marginRight: 4, animation: isOpen ? 'blink 1s infinite' : 'none' }}>●</span>
            {isOpen ? 'LIVE' : 'CLOSED'}
          </span>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
          {isOpen ? 'Markets open · prices refresh every 30s' : 'Markets closed · showing last close'}
        </p>
      </div>

      {/* Movers */}
      <div className="movers-grid" style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
        {['gainers', 'losers'].map(type => (
          <div key={type} className="card" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>{type === 'gainers' ? '📈' : '📉'}</span>
              <span style={{ fontWeight: 700, fontSize: 13 }}>{type === 'gainers' ? 'Top Gainers' : 'Top Losers'}</span>
            </div>
            {loadingMovers
              ? <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}><span className="animate-spin" style={{ display: 'inline-block' }}>⟳</span></div>
              : movers[type].map(s => (
                <div key={s.symbol} onClick={() => onStockClick(s)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 14px', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--surface)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{s.symbol}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>{s.companyName}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>${s.price?.toFixed(2)}</div>
                    <span className={`badge ${type === 'gainers' ? 'badge-green' : 'badge-red'}`}>{type === 'gainers' ? '▲' : '▼'} {Math.abs(s.change_pct ?? 0).toFixed(2)}%</span>
                  </div>
                </div>
              ))
            }
          </div>
        ))}
      </div>

      {/* Watchlist cards */}
      {watchlists.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <h3 style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Your Watchlists</h3>
          <div className="watchlist-overview-grid" style={{ display: 'grid', gap: 10 }}>
            {watchlists.map(wl => (
              <div key={wl.id} className="card" style={{ padding: 12, cursor: 'pointer' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: wl.color, display: 'inline-block' }} />
                  <span style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{wl.name}</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>{wl.stocks?.length || 0} stocks</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {wl.stocks?.slice(0, 4).map(s => <span key={s.id} className="badge badge-gray" style={{ fontSize: 10 }}>{s.symbol}</span>)}
                  {(wl.stocks?.length || 0) > 4 && <span className="badge badge-gray" style={{ fontSize: 10 }}>+{wl.stocks.length - 4}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Featured charts */}
      {allStocks.length > 0 && (
        <div>
          <h3 style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Featured Charts</h3>
          <div className="featured-charts-grid" style={{ display: 'grid', gap: 14 }}>
            {allStocks.slice(0, 2).map(s => <StockChart key={s.symbol} symbol={s.symbol} companyName={s.companyName} />)}
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════
   MAIN DASHBOARD PAGE
══════════════════════════════════════════ */
export default function DashboardPage() {
  const { logout } = useAuthStore();
  const { online: serviceOnline, retry: retryService } = useServiceStatus();
  const [view, setView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [watchlists, setWatchlists] = useState([]);
  const [groups, setGroups] = useState([]);
  const [allStocks, setAllStocks] = useState([]);
  const [selectedWatchlist, setSelectedWatchlist] = useState(null);
  const [selectedStock, setSelectedStock] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [wl, gr, st] = await Promise.all([watchlistApi.getAll(), groupApi.getAll(), stocksApi.getAll()]);
      setWatchlists(wl.data);
      setGroups(gr.data);
      setAllStocks(st.data);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Sync selected watchlist
  useEffect(() => {
    if (selectedWatchlist) {
      const updated = watchlists.find(w => w.id === selectedWatchlist.id);
      if (updated) setSelectedWatchlist(updated);
    }
  }, [watchlists]);

  // Close sidebar when navigating on mobile
  const handleSetView = (v) => { setView(v); setSidebarOpen(false); };

  // Bottom nav items
  const navItems = [
    { key: 'dashboard', icon: '◈', label: 'Home' },
    { key: 'portfolio', icon: '$', label: 'Portfolio' },
    { key: 'search',    icon: '⌕', label: 'Search' },
    { key: 'all-stocks',icon: '≡', label: 'Stocks' },
    { key: 'watchlist', icon: '☰', label: 'Lists' },
  ];

  return (
    <div className="app-layout">
      {/* Desktop + slide-in mobile sidebar */}
      <Sidebar
        view={view} setView={handleSetView}
        watchlists={watchlists} groups={groups}
        selectedWatchlist={selectedWatchlist} setSelectedWatchlist={setSelectedWatchlist}
        onRefresh={refresh}
        isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)}
      />

      {/* Main area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

        {/* Service status banner */}
        <ServiceBanner online={serviceOnline} retry={retryService} />

        {/* Mobile top header */}
        <header className="mobile-header">
          <div className="mobile-header-logo">
            <div className="mobile-header-logo-mark">📈</div>
            <div className="mobile-header-title">Stock<span>Tracker</span></div>
          </div>
          <div className="mobile-header-right">
            <button className="hamburger-btn" onClick={() => setSidebarOpen(true)}>☰</button>
          </div>
        </header>

        {/* Scrollable content */}
        <main className="main-content">
          {view === 'dashboard' && <DashboardHome allStocks={allStocks} watchlists={watchlists} onStockClick={setSelectedStock} />}
          {view === 'portfolio' && <PortfolioPage />}
          {view === 'search' && <SearchView allStocks={allStocks} watchlists={watchlists} onStockClick={setSelectedStock} />}
          {view === 'all-stocks' && <AllStocksView allStocks={allStocks} watchlists={watchlists} onStockClick={setSelectedStock} />}
          {view === 'watchlist' && selectedWatchlist && (
            <WatchlistView watchlist={selectedWatchlist} watchlists={watchlists} onStockClick={setSelectedStock} onRefresh={refresh} />
          )}
          {view === 'watchlist' && !selectedWatchlist && (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>📋</div>
              <div style={{ fontSize: 14 }}>Select a watchlist from the menu</div>
            </div>
          )}
        </main>

        {/* Mobile bottom nav */}
        <nav className="bottom-nav">
          <div className="bottom-nav-inner">
            {navItems.map(item => (
              <button key={item.key}
                className={`bottom-nav-item ${view === item.key || (item.key === 'watchlist' && view === 'watchlist') ? 'active' : ''}`}
                onClick={() => {
                  if (item.key === 'watchlist' && watchlists.length > 0 && !selectedWatchlist) {
                    setSelectedWatchlist(watchlists[0]);
                  }
                  handleSetView(item.key);
                }}>
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </nav>
      </div>

      {/* Stock detail modal */}
      {selectedStock && (
        <StockDetailModal
          stock={selectedStock}
          watchlists={watchlists}
          onClose={() => setSelectedStock(null)}
        />
      )}
    </div>
  );
}
