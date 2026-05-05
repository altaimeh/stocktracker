import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { stocksApi, marketApi } from '../../utils/api';

const FILTERS = ['All', 'Stocks', 'ETFs', 'Crypto', 'Trending'];

const Spark = ({ up }) => (
  <svg viewBox="0 0 100 30" style={{ width:'100%', height:32 }} preserveAspectRatio="none">
    <defs>
      <linearGradient id="sp1" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={up ? '#22c55e' : '#ef4444'} stopOpacity="0.25" />
        <stop offset="100%" stopColor={up ? '#22c55e' : '#ef4444'} stopOpacity="0" />
      </linearGradient>
    </defs>
    <polyline
      points={up ? '0,22 12,18 25,20 38,15 50,12 63,8 75,10 87,5 100,2' : '0,5 12,8 25,6 38,12 50,15 63,18 75,16 87,22 100,25'}
      fill="none"
      stroke={up ? '#22c55e' : '#ef4444'}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round" />
  </svg>
);

function IndexCard({ name, value, change }) {
  const up = change >= 0;
  return (
    <div className="card card-pad" style={{ minWidth:200 }}>
      <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:4 }}>{name}</div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline', marginBottom:4 }}>
        <div style={{ fontSize:20, fontWeight:700, fontFamily:'var(--font-display)' }}>{value}</div>
        <div style={{ fontSize:12, color: up ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)' }}>
          {up ? '+' : ''}{change.toFixed(2)}%
        </div>
      </div>
      <Spark up={up} />
    </div>
  );
}

function TrendingCard({ symbol, name, price, pct }) {
  const navigate = useNavigate();
  const up = pct >= 0;
  return (
    <button className="card card-pad" onClick={() => navigate(`/paper-trade/${symbol}`)}
      style={{ textAlign:'left', cursor:'pointer', minWidth:160, font:'inherit', color:'inherit' }}>
      <div style={{ width:36, height:36, borderRadius:8, background:'var(--surface)', display:'flex', alignItems:'center', justifyContent:'center', marginBottom:10, fontSize:14, fontWeight:700, color:'var(--accent)', fontFamily:'var(--font-mono)' }}>
        {symbol[0]}
      </div>
      <div style={{ fontSize:13, fontWeight:700 }}>{symbol}</div>
      <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:8, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{name}</div>
      <div style={{ fontSize:14, fontWeight:600, fontFamily:'var(--font-mono)' }}>${price?.toFixed(2) || '—'}</div>
      <div style={{ fontSize:11, color: up ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)', marginBottom:6 }}>
        {up ? '▲' : '▼'} {Math.abs(pct).toFixed(2)}%
      </div>
      <Spark up={up} />
    </button>
  );
}

export default function DiscoverPage() {
  const [filter, setFilter] = useState('All');
  const [allStocks, setAllStocks] = useState([]);
  const [prices, setPrices] = useState({});
  const [search, setSearch] = useState('');
  const [sector, setSector] = useState('All Sectors');
  const [sort, setSort] = useState('volume');
  const navigate = useNavigate();

  useEffect(() => {
    stocksApi.getAll().then(({ data }) => setAllStocks(data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!allStocks.length) return;
    marketApi.getBatchPrices(allStocks.map(s => s.symbol)).then(({ data }) => {
      const map = {};
      data.forEach(d => { map[d.symbol] = d; });
      setPrices(map);
    }).catch(() => {});
  }, [allStocks]);

  const enriched = useMemo(() => allStocks.map(s => ({ ...s, ...(prices[s.symbol] || {}) })), [allStocks, prices]);

  const filtered = useMemo(() => {
    let xs = enriched;
    if (search) xs = xs.filter(s => s.symbol.toLowerCase().includes(search.toLowerCase()) || s.companyName?.toLowerCase().includes(search.toLowerCase()));
    if (sector !== 'All Sectors') xs = xs.filter(s => s.sector === sector);
    if (sort === 'volume')   xs = [...xs].sort((a, b) => (b.volume || 0) - (a.volume || 0));
    if (sort === 'price')    xs = [...xs].sort((a, b) => (b.price || 0) - (a.price || 0));
    if (sort === 'change')   xs = [...xs].sort((a, b) => (b.change_pct || 0) - (a.change_pct || 0));
    return xs;
  }, [enriched, search, sector, sort]);

  const trending = enriched.slice(0, 5);
  const gainers  = [...enriched].filter(e => e.change_pct != null).sort((a, b) => b.change_pct - a.change_pct).slice(0, 5);

  const sectors = ['All Sectors', ...Array.from(new Set(allStocks.map(s => s.sector).filter(Boolean)))];

  return (
    <div className="page">
      <h1 style={{ fontSize:24, fontWeight:700, marginBottom:14, letterSpacing:'-0.02em' }}>Discover</h1>

      <div className="topbar-search" style={{ background:'var(--bg-card)', marginBottom:14, padding:'12px 16px' }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input placeholder="Search stocks, ETFs, and crypto..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div style={{ display:'flex', gap:8, marginBottom:18, flexWrap:'wrap' }}>
        {FILTERS.map(f => (
          <button key={f} className={`pill ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'Trending' && '🔥 '}{f}
          </button>
        ))}
      </div>

      {/* Index cards row */}
      <div style={{ display:'flex', gap:14, marginBottom:24, overflowX:'auto', paddingBottom:4 }}>
        <IndexCard name="S&P 500"     value="5,275.70"  change={1.23} />
        <IndexCard name="Nasdaq"      value="16,808.67" change={1.74} />
        <IndexCard name="Dow Jones"   value="39,870.99" change={0.98} />
        <IndexCard name="Russell 2000" value="2,082.45" change={1.48} />
      </div>

      {/* Trending + gainers grid */}
      <div style={{ display:'grid', gridTemplateColumns:'1.4fr 1fr', gap:14, marginBottom:18 }} className="disc-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">🔥 Trending</div>
            <button className="card-link">View All</button>
          </div>
          <div style={{ padding:14, display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:10 }}>
            {trending.map(s => (
              <TrendingCard key={s.symbol} symbol={s.symbol} name={s.companyName} price={s.price} pct={s.change_pct ?? 0} />
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Top Gainers</div>
            <button className="card-link">View All</button>
          </div>
          <table className="data-table" style={{ fontSize:12 }}>
            <thead>
              <tr>
                <th>Symbol</th><th>Company</th><th style={{ textAlign:'right' }}>Price</th><th style={{ textAlign:'right' }}>Change</th><th style={{ textAlign:'right' }}>%</th>
              </tr>
            </thead>
            <tbody>
              {gainers.map(s => (
                <tr key={s.symbol} onClick={() => navigate(`/paper-trade/${s.symbol}`)}>
                  <td style={{ fontWeight:700 }}>{s.symbol}</td>
                  <td style={{ color:'var(--text-muted)', maxWidth:120, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.companyName}</td>
                  <td style={{ textAlign:'right', fontFamily:'var(--font-mono)' }}>${s.price?.toFixed(2)}</td>
                  <td style={{ textAlign:'right', fontFamily:'var(--font-mono)', color:'var(--green)' }}>+{s.change?.toFixed(2)}</td>
                  <td style={{ textAlign:'right', fontFamily:'var(--font-mono)', color:'var(--green)' }}>▲ {s.change_pct?.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* All Stocks table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">All Stocks</div>
          <div style={{ display:'flex', gap:10, alignItems:'center' }}>
            <div className="topbar-search" style={{ background:'var(--surface)', padding:'6px 10px', maxWidth:200 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
              <input placeholder="Filter symbols..." style={{ fontSize:12 }} value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="form-input" value={sector} onChange={e => setSector(e.target.value)} style={{ width:'auto', padding:'6px 28px 6px 12px', fontSize:12 }}>
              {sectors.map(s => <option key={s}>{s}</option>)}
            </select>
            <select className="form-input" value={sort} onChange={e => setSort(e.target.value)} style={{ width:'auto', padding:'6px 28px 6px 12px', fontSize:12 }}>
              <option value="volume">Sort: Volume</option>
              <option value="price">Sort: Price</option>
              <option value="change">Sort: % Change</option>
            </select>
          </div>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th></th>
              <th>Symbol</th>
              <th>Company</th>
              <th>Price</th>
              <th>Day Change</th>
              <th>Market Cap</th>
              <th>Volume</th>
              <th>Chart</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 50).map(s => {
              const up = (s.change_pct ?? 0) >= 0;
              return (
                <tr key={s.symbol} onClick={() => navigate(`/paper-trade/${s.symbol}`)}>
                  <td>
                    <button onClick={e => e.stopPropagation()} className="icon-btn" style={{ width:24, height:24, background:'transparent', border:'none' }}>☆</button>
                  </td>
                  <td>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:30, height:30, borderRadius:7, background:'var(--surface)', display:'flex', alignItems:'center', justifyContent:'center', color:'var(--accent)', fontWeight:700, fontFamily:'var(--font-mono)', fontSize:11 }}>
                        {s.symbol.slice(0, 2)}
                      </div>
                      <span style={{ fontWeight:700 }}>{s.symbol}</span>
                    </div>
                  </td>
                  <td style={{ color:'var(--text-secondary)' }}>{s.companyName}</td>
                  <td className="mono" style={{ fontWeight:600 }}>${s.price?.toFixed(2) || '—'}</td>
                  <td>
                    <span className={`badge ${up ? 'badge-green' : 'badge-red'}`} style={{ fontSize:11 }}>
                      {up ? '▲' : '▼'} {Math.abs(s.change_pct ?? 0).toFixed(2)}%
                    </span>
                  </td>
                  <td className="mono" style={{ color:'var(--text-muted)' }}>—</td>
                  <td className="mono" style={{ color:'var(--text-muted)' }}>{s.volume ? `${(s.volume / 1e6).toFixed(2)}M` : '—'}</td>
                  <td style={{ width:100 }}><Spark up={up} /></td>
                  <td><button onClick={e => e.stopPropagation()} className="icon-btn" style={{ width:24, height:24, background:'transparent', border:'none' }}>⋮</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <style>{`@media (max-width:1024px){.disc-grid{grid-template-columns:1fr !important;}}`}</style>
    </div>
  );
}
