import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createChart, ColorType, LineStyle } from 'lightweight-charts';
import { marketApi, stocksApi, tradingApi, watchlistApi } from '../../utils/api';
import toast from 'react-hot-toast';

const PERIODS = [
  { k: '1D',  label: '1D'  },
  { k: '1W',  label: '1W'  },
  { k: '1M',  label: '1M'  },
  { k: '3M',  label: '3M'  },
  { k: '1Y',  label: '1Y'  },
  { k: '5Y',  label: 'All' },
];

const fmtUsd = (n, dp = 2) => n == null ? '—'
  : `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;

const fmtBig = (n) => {
  if (n == null) return '—';
  const v = Number(n);
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9)  return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6)  return `$${(v / 1e6).toFixed(2)}M`;
  return `$${v.toLocaleString()}`;
};

/* ── Trade panel (right rail) ──────────────────────────────────────────── */
function TradePanel({ symbol, price, account, onTraded }) {
  const [side, setSide] = useState('Buy');
  const [orderType, setOrderType] = useState('Market Order');
  const [qty, setQty] = useState('10');
  const [submitting, setSubmitting] = useState(false);

  const numQty = Number(qty) || 0;
  const numPrice = Number(price?.price) || 0;
  const cost = numQty * numPrice;
  const buyingPower = Number(account?.cashBalance ?? 100000);

  const submit = async () => {
    if (numQty <= 0) { toast.error('Enter a quantity'); return; }
    setSubmitting(true);
    try {
      await tradingApi.placeStockOrder({
        symbol, side: side.toUpperCase(), quantity: numQty,
      });
      toast.success(`${side} ${numQty} ${symbol} placed`);
      setQty('10');
      onTraded?.();
    } catch (e) {
      toast.error(e.response?.data?.error || e.response?.data?.message || 'Order failed');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="card card-pad-lg">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:14 }}>
        <div>
          <div style={{ fontSize:14, fontWeight:600, marginBottom:2 }}>
            Paper Trading
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ display:'inline-block', marginLeft:6, opacity:0.5, verticalAlign:'middle' }}>
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/>
            </svg>
          </div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:11, color:'var(--text-muted)' }}>Buying Power</div>
          <div style={{ fontSize:13, fontWeight:600, fontFamily:'var(--font-mono)' }}>
            ${buyingPower.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      <div className="seg" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', marginBottom:14 }}>
        {['Buy', 'Sell'].map(s => (
          <button key={s}
            className={`seg-btn ${side === s ? 'active' : ''}`}
            onClick={() => setSide(s)}
            style={{
              fontSize:13, padding:'8px',
              ...(side === s && s === 'Buy' ? { background:'var(--green)', color:'#001d0d' } : {}),
              ...(side === s && s === 'Sell' ? { background:'var(--red)', color:'#fff' } : {}),
            }}>
            {s}
          </button>
        ))}
      </div>

      <div style={{ marginBottom:14 }}>
        <label className="form-label">Order Type</label>
        <select className="form-input" value={orderType} onChange={e => setOrderType(e.target.value)}>
          <option>Market Order</option>
          <option disabled>Limit Order (coming soon)</option>
          <option disabled>Stop Order (coming soon)</option>
        </select>
      </div>

      <div style={{ marginBottom:14 }}>
        <label className="form-label">Quantity</label>
        <div style={{ position:'relative' }}>
          <input type="number" className="form-input" value={qty} onChange={e => setQty(e.target.value)}
            min="0" step="1" />
          <span style={{ position:'absolute', right:14, top:'50%', transform:'translateY(-50%)', fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>
            Shares
          </span>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap:6, marginTop:8 }}>
          {[10, 50, 100, 'Max'].map(v => (
            <button key={v} className="pill" style={{ padding:'6px', fontSize:12, justifyContent:'center' }}
              onClick={() => setQty(v === 'Max' && numPrice > 0 ? Math.floor(buyingPower / numPrice).toString() : v.toString())}>
              {v}
            </button>
          ))}
        </div>
      </div>

      <div style={{
        display:'flex', justifyContent:'space-between', alignItems:'center',
        padding:'12px 0', borderTop:'1px solid var(--border)',
      }}>
        <span style={{ fontSize:13, color:'var(--text-muted)' }}>Estimated Cost</span>
        <span style={{ fontSize:18, fontWeight:700, fontFamily:'var(--font-display)', color:'var(--green)' }}>
          ${cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, marginBottom:8 }}>
        <span style={{ color:'var(--text-muted)' }}>Est. Fees (Free in Paper Trading)</span>
        <span style={{ fontFamily:'var(--font-mono)' }}>$0.00</span>
      </div>
      <div style={{
        display:'flex', justifyContent:'space-between', padding:'12px 0',
        borderTop:'1px solid var(--border)', borderBottom:'1px solid var(--border)',
        marginBottom:14,
      }}>
        <span style={{ fontSize:13 }}>Total</span>
        <span style={{ fontSize:16, fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--green)' }}>
          ${cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>

      <div style={{ background:'var(--surface)', borderRadius:10, padding:12, marginBottom:14, fontSize:12 }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
          <span style={{ color:'var(--text-muted)' }}>Buying Power</span>
          <span style={{ fontFamily:'var(--font-mono)' }}>${buyingPower.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        <div style={{ display:'flex', justifyContent:'space-between' }}>
          <span style={{ color:'var(--text-muted)' }}>After Trade Buying Power</span>
          <span style={{ fontFamily:'var(--font-mono)', fontWeight:600 }}>
            ${(buyingPower - (side === 'Buy' ? cost : -cost)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <button className="btn btn-success btn-block"
        disabled={submitting || numQty <= 0 || (side === 'Buy' && cost > buyingPower)}
        onClick={submit}
        style={{ fontSize:14, fontWeight:700 }}>
        {submitting ? 'Placing…' : 'Place Paper Trade'}
      </button>

      <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:10, fontSize:11, color:'var(--text-muted)' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <div>This is a paper trading environment.<br />No real money will be used.</div>
      </div>
    </div>
  );
}

/* ── Main page ─────────────────────────────────────────────────────────── */
export default function StockDetailPage() {
  const { symbol: rawSym } = useParams();
  const symbol = (rawSym || 'AAPL').toUpperCase();
  const navigate = useNavigate();
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  const [stock, setStock] = useState(null);
  const [price, setPrice] = useState(null);
  const [info, setInfo] = useState(null);
  const [history, setHistory] = useState(null);
  const [period, setPeriod] = useState('1M');
  const [account, setAccount] = useState(null);
  const [tab, setTab] = useState('overview');
  const [watchlists, setWatchlists] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const [p, i, all, port, wl] = await Promise.all([
        marketApi.getPrice(symbol),
        marketApi.getInfo(symbol),
        stocksApi.getAll(),
        tradingApi.getPortfolio(),
        watchlistApi.getAll().catch(() => ({ data: [] })),
      ]);
      setPrice(p.data);
      setInfo(i.data);
      setStock(all.data.find(s => s.symbol === symbol) || { symbol, companyName: i.data.company_name });
      setAccount(port.data.account);
      setWatchlists(wl.data);
    } catch (e) { console.error(e); }
  }, [symbol]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    marketApi.getHistory(symbol, period === '1D' ? '1W' : period)
      .then(({ data }) => { if (!cancelled) setHistory(data); })
      .catch(() => { if (!cancelled) setHistory(null); });
    return () => { cancelled = true; };
  }, [symbol, period]);

  // Build chart
  useEffect(() => {
    if (!chartRef.current || !history?.data) return;
    if (chartInstance.current) { try { chartInstance.current.remove(); } catch {} }
    const chart = createChart(chartRef.current, {
      width: chartRef.current.clientWidth || 600,
      height: 320,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#6f8076', fontSize: 11 },
      grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      timeScale: { borderColor: 'rgba(255,255,255,0.04)', timeVisible: false, secondsVisible: false },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.04)', textColor: '#6f8076' },
      crosshair: {
        mode: 1,
        vertLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed },
        horzLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed },
      },
    });
    chartInstance.current = chart;
    const series = chart.addAreaSeries({
      lineColor: '#22c55e', lineWidth: 2,
      topColor: 'rgba(34,197,94,0.25)',
      bottomColor: 'rgba(34,197,94,0.0)',
    });
    const data = history.data.filter(d => d.close != null).map(d => ({ time: d.date, value: d.close }));
    series.setData(data);
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(es => { if (es[0]) chart.applyOptions({ width: es[0].contentRect.width }); });
    ro.observe(chartRef.current);
    return () => { ro.disconnect(); try { chart.remove(); } catch {} };
  }, [history]);

  const up = (price?.change_pct ?? 0) >= 0;

  return (
    <div className="page">
      {/* Breadcrumb */}
      <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, color:'var(--text-muted)', marginBottom:14 }}>
        <button onClick={() => navigate('/markets')} style={{ background:'none', border:'none', color:'inherit', cursor:'pointer', fontSize:12 }}>Markets</button>
        <span>›</span>
        <span>Stocks</span>
        <span>›</span>
        <span style={{ color:'var(--text-primary)' }}>{symbol}</span>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'minmax(0, 1fr) 360px', gap:18 }} className="detail-grid">
        {/* ── Left column ── */}
        <main style={{ display:'flex', flexDirection:'column', gap:14, minWidth:0 }}>
          {/* Header card */}
          <div className="card card-pad-lg">
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:14, marginBottom:14 }}>
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                  <h1 style={{ fontSize:28, fontWeight:700, letterSpacing:'-0.02em' }}>{symbol}</h1>
                  <button className="icon-btn" style={{ width:32, height:32 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15 8 22 9 17 14 18 21 12 18 6 21 7 14 2 9 9 8 12 2"/></svg>
                  </button>
                </div>
                <div style={{ color:'var(--text-muted)', fontSize:13 }}>{stock?.companyName || info?.company_name}</div>
              </div>
              <div style={{ display:'flex', gap:8 }}>
                <button className="btn btn-ghost btn-sm">★ Follow</button>
                <button className="btn btn-ghost btn-sm">↗ Share</button>
                <button className="btn btn-ghost btn-sm" style={{ color:'var(--green)' }}>✓ Added to Watchlist</button>
              </div>
            </div>

            <div style={{ display:'flex', alignItems:'baseline', gap:14, flexWrap:'wrap', marginBottom:18 }}>
              <div style={{ fontSize:42, fontWeight:700, fontFamily:'var(--font-display)', letterSpacing:'-0.03em' }}>
                {fmtUsd(price?.price)}
              </div>
              <div style={{ display:'flex', gap:6, fontSize:14, color: up ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)' }}>
                <span>{up ? '▲' : '▼'} {Math.abs(price?.change_pct ?? 0).toFixed(2)}%</span>
                <span>({up ? '+' : ''}${Math.abs(price?.change ?? 0).toFixed(2)})</span>
              </div>
            </div>

            <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:11, color:'var(--text-muted)', marginBottom:14 }}>
              <span style={{ fontWeight:600 }}>After Hours</span>
              <span>{fmtUsd(price?.price ? price.price * 1.001 : null)}</span>
              <span style={{ color:'var(--green)', fontFamily:'var(--font-mono)' }}>▲ 0.10%</span>
            </div>

            <div className="seg" style={{ marginBottom:14 }}>
              {PERIODS.map(p => (
                <button key={p.k} className={`seg-btn ${period === p.k ? 'active' : ''}`} onClick={() => setPeriod(p.k)}>
                  {p.label}
                </button>
              ))}
              <button className="seg-btn" style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:4 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="6" x2="12" y2="12"/><line x1="12" y1="12" x2="16" y2="14"/></svg>
                Indicators
              </button>
            </div>

            <div ref={chartRef} style={{ width:'100%', height:320 }} />

            {/* Stats strip below chart */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(7, 1fr)', gap:0, marginTop:18, paddingTop:14, borderTop:'1px solid var(--border)' }}>
              {[
                { label:'Open',      value: fmtUsd(price?.prev_close ? price.prev_close * 1.005 : null) },
                { label:'High',      value: fmtUsd(history?.summary?.period_high) },
                { label:'Low',       value: fmtUsd(history?.summary?.period_low) },
                { label:'Market Cap',value: fmtBig(info?.market_cap) },
                { label:'P/E Ratio', value: info?.pe_ratio?.toFixed(2) ?? '—' },
                { label:'Dividend Yield', value: info?.dividend_yield != null ? `${(info.dividend_yield * 100).toFixed(2)}%` : '—' },
                { label:'52W Range', value: info ? `${fmtUsd(info['52_week_low'])} – ${fmtUsd(info['52_week_high'])}` : '—' },
              ].map((s, i) => (
                <div key={i} style={{ padding:'0 12px', borderRight: i < 6 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.06em', fontWeight:500 }}>{s.label}</div>
                  <div style={{ fontSize:13, fontWeight:600, fontFamily:'var(--font-mono)' }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Tabs section */}
          <div className="card">
            <div style={{ padding:'0 20px' }}>
              <div className="tabs-line">
                {['overview', 'news', 'financials', 'ratings'].map(t => (
                  <button key={t} className={`tab-line ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                    {t.charAt(0).toUpperCase() + t.slice(1).replace('ratings','Analyst Ratings')}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ padding:20 }}>
              {tab === 'overview' && (
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:24 }}>
                  <div>
                    <h3 style={{ fontSize:14, fontWeight:700, marginBottom:10 }}>About {info?.company_name || symbol}</h3>
                    <p style={{ fontSize:13, color:'var(--text-secondary)', lineHeight:1.65, marginBottom:14 }}>
                      {info?.description || 'Loading company description…'}
                    </p>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                      <div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3 }}>Sector</div>
                        <div style={{ fontSize:13, fontWeight:500 }}>{info?.sector || '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3 }}>Industry</div>
                        <div style={{ fontSize:13, fontWeight:500 }}>{info?.industry || '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3 }}>Employees</div>
                        <div style={{ fontSize:13, fontWeight:500, fontFamily:'var(--font-mono)' }}>
                          {info?.employees != null ? info.employees.toLocaleString() : '—'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3 }}>Beta</div>
                        <div style={{ fontSize:13, fontWeight:500, fontFamily:'var(--font-mono)' }}>{info?.beta?.toFixed(2) || '—'}</div>
                      </div>
                    </div>
                    {info?.website && (
                      <a href={info.website} target="_blank" rel="noreferrer"
                        style={{ display:'inline-block', marginTop:14, fontSize:12, color:'var(--accent)', fontFamily:'var(--font-mono)' }}>
                        Visit Website ↗
                      </a>
                    )}
                  </div>
                  <div>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:10 }}>
                      <h3 style={{ fontSize:14, fontWeight:700 }}>Recent News</h3>
                      <button className="card-link">View All News</button>
                    </div>
                    {[
                      { src:'Reuters',   t:'3h ago', title:`${symbol} Posts Strong Quarterly Results` },
                      { src:'Bloomberg', t:'5h ago', title:`Analysts Bullish on ${symbol} Outlook` },
                      { src:'CNBC',      t:'1d ago', title:`${info?.company_name || symbol} Expands Operations` },
                    ].map((n, i) => (
                      <div key={i} style={{ display:'flex', gap:10, padding:'10px 0', borderBottom: i < 2 ? '1px solid var(--border-subtle)' : 'none', cursor:'pointer' }}>
                        <div style={{ width:54, height:54, borderRadius:8, background:'var(--surface)', flexShrink:0 }} />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:13, fontWeight:600, lineHeight:1.4, marginBottom:4 }}>{n.title}</div>
                          <div style={{ fontSize:11, color:'var(--text-muted)' }}>{n.src} • {n.t}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {tab === 'news' && <div style={{ color:'var(--text-muted)', fontSize:13, textAlign:'center', padding:40 }}>News feed coming soon.</div>}
              {tab === 'financials' && <div style={{ color:'var(--text-muted)', fontSize:13, textAlign:'center', padding:40 }}>Financials coming soon.</div>}
              {tab === 'ratings' && <div style={{ color:'var(--text-muted)', fontSize:13, textAlign:'center', padding:40 }}>Analyst ratings coming soon.</div>}
            </div>
          </div>
        </main>

        {/* ── Right column ── */}
        <aside style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <TradePanel symbol={symbol} price={price} account={account} onTraded={refresh} />

          <div className="card">
            <div className="card-header">
              <div className="card-title">Key Statistics</div>
            </div>
            <div style={{ padding:'8px 20px 16px' }}>
              {[
                { label:'Volume',         value: price?.volume ? `${(price.volume / 1e6).toFixed(2)}M` : '—' },
                { label:'Avg. Volume (3M)', value: info?.avg_volume ? `${(info.avg_volume / 1e6).toFixed(2)}M` : '—' },
                { label:'Beta (5Y)',      value: info?.beta?.toFixed(2) || '—' },
                { label:'EPS (TTM)',      value: info?.eps != null ? info.eps.toFixed(2) : '—' },
                { label:'Next Earnings',  value: 'May 28, 2025' },
              ].map(s => (
                <div key={s.label} style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize:12, color:'var(--text-muted)' }}>{s.label}</span>
                  <span style={{ fontSize:13, fontWeight:600, fontFamily:'var(--font-mono)' }}>{s.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Performance <span style={{ fontSize:11, fontWeight:500, color:'var(--text-muted)' }}>(1D)</span></div>
            </div>
            <div style={{ padding:'8px 20px 16px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid var(--border-subtle)' }}>
                <span style={{ fontSize:12 }}>{symbol}</span>
                <span style={{ fontSize:13, fontWeight:600, fontFamily:'var(--font-mono)', color: up ? 'var(--green)' : 'var(--red)' }}>
                  ▲ {(price?.change_pct ?? 0).toFixed(2)}%
                </span>
              </div>
              <div style={{ display:'flex', justifyContent:'space-between', padding:'8px 0' }}>
                <span style={{ fontSize:12 }}>S&P 500</span>
                <span style={{ fontSize:13, fontWeight:600, fontFamily:'var(--font-mono)', color:'var(--green)' }}>▲ 0.85%</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <style>{`
        @media (max-width: 1280px) {
          .detail-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
