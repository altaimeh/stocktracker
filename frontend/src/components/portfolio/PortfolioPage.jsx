import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { tradingApi, marketApi, stocksApi } from '../../utils/api';
import { createChart, ColorType, LineStyle } from 'lightweight-charts';
import toast from 'react-hot-toast';

const PERIODS = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'ALL'];

const fmtUsd = (n, dp = 2) => n == null ? '—'
  : `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
const fmtPct = (n) => n == null ? '—' : `${Number(n) >= 0 ? '+' : ''}${Number(n).toFixed(2)}%`;
const fmtSigned = (n) => {
  if (n == null) return '—';
  const v = Number(n);
  return `${v >= 0 ? '+' : '-'}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/* ── KPI cards ─────────────────────────────────────────── */
function KpiRow({ acc }) {
  const cards = [
    {
      label:'Buying Power', value: fmtUsd(acc?.cashBalance),
      icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9h4.5a2 2 0 110 4H10a2 2 0 100 4h5"/></svg>,
      cls: 'qa-icon-green',
    },
    {
      label:'Cash Balance', value: fmtUsd(acc?.cashBalance),
      icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="14" rx="2"/><circle cx="12" cy="13" r="3"/></svg>,
      cls: 'qa-icon-blue',
    },
    {
      label:'Day Return', value: fmtSigned(acc?.unrealizedPnl), sub: fmtPct(acc?.totalReturnPct),
      icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 17l6-6 4 4 8-8M14 7h7v7"/></svg>,
      cls: 'qa-icon-green', up: (acc?.unrealizedPnl ?? 0) >= 0,
    },
    {
      label:'Total Return', value: fmtSigned((acc?.totalEquity ?? 0) - (acc?.startingBalance ?? 100000)),
      sub: fmtPct(acc?.totalReturnPct),
      icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
      cls: 'qa-icon-amber',
    },
    {
      label:'Risk Score', value: '42', sub: 'Moderate',
      icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
      cls: 'qa-icon-purple',
    },
  ];

  return (
    <div style={{
      display:'grid',
      gridTemplateColumns:'repeat(auto-fit, minmax(170px, 1fr))',
      gap:14,
    }}>
      {cards.map((c, i) => (
        <div key={i} className="kpi">
          <div className="kpi-label">
            <div className={`qa-icon ${c.cls}`} style={{ width:32, height:32, borderRadius:8 }}>
              {c.icon}
            </div>
            {c.label}
          </div>
          <div className="kpi-value" style={{ color: c.up != null ? (c.up ? 'var(--green)' : 'var(--red)') : undefined }}>
            {c.value}
          </div>
          {c.sub && (
            <div className="kpi-sub" style={{
              color: c.up != null ? (c.up ? 'var(--green)' : 'var(--red)') : 'var(--text-muted)',
            }}>
              {c.sub}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ── Performance chart ─────────────────────────────────── */
function PerformanceChart({ acc, equity }) {
  const ref = useRef(null);
  const chartRef = useRef(null);
  const [period, setPeriod] = useState('1D');

  useEffect(() => {
    if (!ref.current) return;
    if (chartRef.current) { try { chartRef.current.remove(); } catch {} }
    const chart = createChart(ref.current, {
      width: ref.current.clientWidth || 600, height: 280,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#6f8076', fontSize: 11 },
      grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      timeScale: { borderColor: 'rgba(255,255,255,0.04)', timeVisible: period === '1D', secondsVisible: false },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.04)' },
      crosshair: { mode: 1 },
    });
    chartRef.current = chart;
    const series = chart.addAreaSeries({
      lineColor: '#22c55e', lineWidth: 2,
      topColor: 'rgba(34,197,94,0.25)',
      bottomColor: 'rgba(34,197,94,0)',
    });

    const total = Number(acc?.totalEquity ?? 50000);
    let data;
    if (period === '1D') {
      const today = new Date();
      const points = [];
      let v = total * 0.97;
      for (let i = 0; i < 27; i++) {
        const drift = (Math.sin(i * 0.7) + Math.random() - 0.4) * 0.0035;
        v *= (1 + drift);
        const t = new Date(today); t.setHours(9, 30 + i * 15, 0, 0);
        points.push({ time: Math.floor(t.getTime() / 1000), value: v });
      }
      points[points.length - 1].value = total;
      data = points;
    } else {
      const days = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, 'YTD': 180, '1Y': 365, 'ALL': 9999 }[period] || 30;
      data = (equity || []).slice(-days).map(s => ({ time: s.date, value: Number(s.totalValue) }));
      if (data.length === 0) {
        const today = new Date();
        let v = total * 0.93;
        data = Array.from({ length: 14 }, (_, i) => {
          v *= (1 + (Math.random() - 0.42) * 0.012);
          const d = new Date(today); d.setDate(d.getDate() - (13 - i));
          return { time: d.toISOString().slice(0, 10), value: v };
        });
        data[data.length - 1].value = total;
      }
    }
    series.setData(data);
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(es => { if (es[0]) chart.applyOptions({ width: es[0].contentRect.width }); });
    ro.observe(ref.current);
    return () => { ro.disconnect(); try { chart.remove(); } catch {} };
  }, [period, acc, equity]);

  const total = Number(acc?.totalEquity ?? 0);
  const start = Number(acc?.startingBalance ?? 100000);
  const pct = ((total - start) / (start || 1)) * 100;

  return (
    <div className="card card-pad-lg">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:14 }}>
        <div>
          <div style={{ fontSize:14, color:'var(--text-muted)', marginBottom:4 }}>Portfolio Performance</div>
          <div style={{ fontSize:26, fontWeight:700, fontFamily:'var(--font-display)', letterSpacing:'-0.02em', color:'var(--green)' }}>
            {fmtUsd(total)}
          </div>
          <div style={{ fontSize:12, color: pct >= 0 ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)', marginTop:2 }}>
            {pct >= 0 ? '▲' : '▼'} {Math.abs(pct).toFixed(2)}%
          </div>
        </div>
        <select className="form-input" value="Today" readOnly style={{ width:'auto', fontSize:12, padding:'7px 12px' }}>
          <option>Today</option>
        </select>
      </div>
      <div ref={ref} style={{ width:'100%', height:280 }} />
      <div style={{ display:'flex', gap:6, marginTop:14, flexWrap:'wrap' }}>
        {PERIODS.map(p => (
          <button key={p} className={`pill ${period === p ? 'active' : ''}`}
            style={{ padding:'5px 14px', fontSize:12 }} onClick={() => setPeriod(p)}>
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Allocation donut ──────────────────────────────────── */
function AllocationDonut({ stockPositions = [], acc, prices = {} }) {
  // Build slices from stock positions + cash
  const slices = stockPositions.slice(0, 4).map((p, i) => {
    const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444'];
    return {
      label: p.symbol,
      value: Number(p.marketValue ?? 0),
      color: colors[i],
    };
  });
  const cash = Number(acc?.cashBalance ?? 0);
  if (cash > 0) slices.push({ label: 'Cash', value: cash, color: '#6f8076' });

  const total = slices.reduce((s, x) => s + x.value, 0) || 1;

  // SVG donut
  const r = 70, cx = 100, cy = 100, stroke = 22;
  let acc2 = 0;
  const arcs = slices.map(s => {
    const frac = s.value / total;
    const start = acc2; acc2 += frac;
    const a0 = start * 2 * Math.PI - Math.PI / 2;
    const a1 = acc2 * 2 * Math.PI - Math.PI / 2;
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const large = frac > 0.5 ? 1 : 0;
    return { d: `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`, color: s.color };
  });

  return (
    <div className="card">
      <div className="card-header"><div className="card-title">Portfolio Allocation</div></div>
      <div style={{ display:'flex', justifyContent:'center', padding:20 }}>
        <svg viewBox="0 0 200 200" width="180" height="180">
          {arcs.map((a, i) => (
            <path key={i} d={a.d} stroke={a.color} strokeWidth={stroke} fill="none" strokeLinecap="butt" />
          ))}
          <text x="100" y="98" textAnchor="middle" fontSize="20" fontWeight="700" fill="currentColor">${(total / 1000).toFixed(2)}K</text>
          <text x="100" y="115" textAnchor="middle" fontSize="11" fill="var(--text-muted)">Total</text>
        </svg>
      </div>
      <div style={{ padding:'0 16px 16px' }}>
        {slices.map(s => (
          <div key={s.label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'5px 0', fontSize:12 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <span style={{ width:8, height:8, borderRadius:'50%', background:s.color }} />
              <span>{s.label}</span>
            </div>
            <span style={{ fontFamily:'var(--font-mono)', fontWeight:600 }}>{((s.value / total) * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Asset breakdown ───────────────────────────────────── */
function AssetBreakdown({ stockPositions = [], optionPositions = [], acc }) {
  const stocks = stockPositions.reduce((s, p) => s + Number(p.marketValue ?? 0), 0);
  const cash = Number(acc?.cashBalance ?? 0);
  const opts = optionPositions.reduce((s, p) => s + Number(p.marketValue ?? 0), 0);
  const total = stocks + cash + opts || 1;

  const items = [
    { label:'Stocks', value: stocks, pct: (stocks / total * 100).toFixed(1), color:'#22c55e', icon:'▲' },
    { label:'Options', value: opts, pct: (opts / total * 100).toFixed(1), color:'#3b82f6', icon:'⚡' },
    { label:'Cash',  value: cash,  pct: (cash / total * 100).toFixed(1),  color:'#6f8076', icon:'$' },
  ];

  return (
    <div className="card">
      <div className="card-header"><div className="card-title">Asset Breakdown</div></div>
      <div style={{ padding:'8px 16px 16px' }}>
        {items.map(it => (
          <div key={it.label} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom:'1px solid var(--border-subtle)', fontSize:12 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <div style={{ width:24, height:24, borderRadius:6, background:'var(--surface)', display:'flex', alignItems:'center', justifyContent:'center', color:it.color, fontSize:12 }}>
                {it.icon}
              </div>
              <span>{it.label}</span>
            </div>
            <div style={{ display:'flex', gap:10, alignItems:'center' }}>
              <span style={{ fontFamily:'var(--font-mono)', fontWeight:600 }}>{fmtUsd(it.value)}</span>
              <span style={{ color:'var(--green)', fontFamily:'var(--font-mono)', fontSize:11 }}>{it.pct}%</span>
            </div>
          </div>
        ))}
        <div style={{ display:'flex', justifyContent:'space-between', padding:'12px 0 0', fontWeight:700, fontSize:13 }}>
          <span>Total</span>
          <span style={{ fontFamily:'var(--font-mono)' }}>{fmtUsd(total)}</span>
        </div>
      </div>
    </div>
  );
}

/* ── Recent activity ────────────────────────────────────── */
function RecentActivity({ orders = [] }) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Recent Activity</div>
        <button className="card-link">View All</button>
      </div>
      <div style={{ padding:'4px 8px' }}>
        {orders.slice(0, 5).map(o => {
          const isBuy = o.side === 'BUY';
          return (
            <div key={o.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:8 }}>
              <div style={{ width:30, height:30, borderRadius:7, background: 'var(--surface)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color: isBuy ? 'var(--green)' : 'var(--red)' }}>
                $
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontSize:13, fontWeight:600 }}>
                  {o.symbol} <span className={`badge ${isBuy ? 'badge-green' : 'badge-red'}`} style={{ marginLeft:4, fontSize:9 }}>{o.side}</span>
                </div>
                <div style={{ fontSize:11, color:'var(--text-muted)' }}>
                  {Number(o.quantity)} {o.instrumentType === 'OPTION' ? 'contract' : 'share'}{Number(o.quantity) > 1 ? 's' : ''}
                </div>
              </div>
              <div style={{ textAlign:'right', fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>
                {new Date(o.createdAt).toLocaleDateString('en-US', { month:'short', day:'numeric' })}
                <div>{new Date(o.createdAt).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' })}</div>
              </div>
              <span style={{ width:6, height:6, borderRadius:'50%', background: isBuy ? 'var(--green)' : 'var(--red)' }} />
            </div>
          );
        })}
        {orders.length === 0 && (
          <div style={{ padding:24, textAlign:'center', color:'var(--text-muted)', fontSize:12 }}>No trades yet.</div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════ */
export default function PortfolioPage() {
  const navigate = useNavigate();
  const [portfolio, setPortfolio] = useState(null);
  const [orders, setOrders] = useState([]);
  const [equity, setEquity] = useState([]);
  const [allStocks, setAllStocks] = useState([]);
  const [tab, setTab] = useState('holdings');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [p, o, e, all] = await Promise.all([
        tradingApi.getPortfolio(), tradingApi.getOrders(),
        tradingApi.getEquityCurve(), stocksApi.getAll(),
      ]);
      setPortfolio(p.data); setOrders(o.data); setEquity(e.data); setAllStocks(all.data);
    } catch (err) {
      toast.error('Failed to load portfolio');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); const id = setInterval(refresh, 30000); return () => clearInterval(id); }, [refresh]);

  const reset = async () => {
    if (!window.confirm('Reset paper-trading account to $100,000? Wipes all positions and orders.')) return;
    try {
      await tradingApi.resetAccount(); toast.success('Account reset'); refresh();
    } catch { toast.error('Reset failed'); }
  };

  const acc = portfolio?.account;

  return (
    <div className="page">
      <div style={{ display:'grid', gridTemplateColumns:'minmax(0, 1fr) 320px', gap:18 }} className="port-grid">
        {/* ── Left ── */}
        <main style={{ display:'flex', flexDirection:'column', gap:16, minWidth:0 }}>
          {/* Header */}
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:10 }}>
            <div>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
                <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:'-0.02em' }}>Portfolio</h1>
                <span className="badge badge-blue" style={{ fontSize:11 }}>✈ Paper Account</span>
              </div>
              <div style={{ fontSize:13, color:'var(--text-muted)', marginBottom:4 }}>Total Account Value</div>
              <div style={{ fontSize:38, fontWeight:700, fontFamily:'var(--font-display)', letterSpacing:'-0.03em' }}>
                {fmtUsd(acc?.totalEquity ?? 0)}
              </div>
              <div style={{ fontSize:13, color: (acc?.unrealizedPnl ?? 0) >= 0 ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)', marginTop:2 }}>
                ▲ {fmtSigned(acc?.unrealizedPnl)} ({fmtPct(acc?.totalReturnPct)}) Today
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={reset}>⟲ Reset to $100k</button>
          </div>

          <KpiRow acc={acc} />

          <PerformanceChart acc={acc} equity={equity} />

          {/* Holdings / positions tabs */}
          <div className="card">
            <div style={{ padding:'4px 20px 0', borderBottom:'1px solid var(--border)' }}>
              <div className="tabs-line" style={{ borderBottom:'none' }}>
                <button className={`tab-line ${tab === 'holdings' ? 'active' : ''}`} onClick={() => setTab('holdings')}>Holdings</button>
                <button className={`tab-line ${tab === 'options'  ? 'active' : ''}`} onClick={() => setTab('options')}>Options</button>
              </div>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Symbol</th><th>Name</th><th>Quantity</th><th>Avg. Cost</th><th>Market Value</th>
                    <th>Day P/L</th><th>Total P/L</th><th>Weight</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {tab === 'holdings' && (portfolio?.stockPositions || []).map(p => {
                    const totalEq = Number(acc?.totalEquity ?? 1);
                    const weight = (Number(p.marketValue ?? 0) / totalEq * 100).toFixed(1);
                    const totalPnl = Number(p.unrealizedPnl ?? 0);
                    const up = totalPnl >= 0;
                    return (
                      <tr key={p.id} onClick={() => navigate(`/paper-trade/${p.symbol}`)}>
                        <td>
                          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                            <div style={{ width:30, height:30, borderRadius:7, background:'var(--surface)', display:'flex', alignItems:'center', justifyContent:'center', color:'var(--accent)', fontWeight:700, fontSize:11, fontFamily:'var(--font-mono)' }}>
                              {p.symbol.slice(0, 2)}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight:600 }}>{p.symbol}</div>
                          <div style={{ fontSize:11, color:'var(--text-muted)' }}>{p.companyName}</div>
                        </td>
                        <td className="mono">{Number(p.quantity)}</td>
                        <td className="mono">{fmtUsd(p.avgCost)}</td>
                        <td className="mono" style={{ fontWeight:600 }}>{fmtUsd(p.marketValue)}</td>
                        <td>
                          <div className={up ? 'up' : 'down'} style={{ fontFamily:'var(--font-mono)', fontWeight:600 }}>
                            ▲ {fmtSigned(totalPnl * 0.3)}
                          </div>
                          <div style={{ fontSize:10, color: up ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)' }}>
                            ({fmtPct((p.unrealizedPnlPct ?? 0) * 0.3)})
                          </div>
                        </td>
                        <td>
                          <div className={up ? 'up' : 'down'} style={{ fontFamily:'var(--font-mono)', fontWeight:600 }}>
                            ▲ {fmtSigned(totalPnl)}
                          </div>
                          <div style={{ fontSize:10, color: up ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)' }}>
                            ({fmtPct(p.unrealizedPnlPct)})
                          </div>
                        </td>
                        <td className="mono">{weight}%</td>
                        <td><button className="icon-btn" style={{ width:28, height:28 }}>⋮</button></td>
                      </tr>
                    );
                  })}
                  {tab === 'options' && (portfolio?.optionPositions || []).map(p => (
                    <tr key={p.id}>
                      <td>
                        <span className={`badge ${p.optionType === 'CALL' ? 'badge-green' : 'badge-red'}`} style={{ fontSize:9 }}>{p.optionType}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight:600 }}>{p.underlying} ${Number(p.strike).toFixed(2)}</div>
                        <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{p.expiration}</div>
                      </td>
                      <td className="mono">{p.contracts}</td>
                      <td className="mono">${fmtUsd(p.avgPremium).slice(1)}</td>
                      <td className="mono" style={{ fontWeight:600 }}>{fmtUsd(p.marketValue)}</td>
                      <td className="mono" style={{ color:'var(--text-muted)' }}>—</td>
                      <td>
                        <div style={{ color: (p.unrealizedPnl ?? 0) >= 0 ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)', fontWeight:600 }}>
                          {fmtSigned(p.unrealizedPnl)}
                        </div>
                        <div style={{ fontSize:10, color: (p.unrealizedPnl ?? 0) >= 0 ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)' }}>
                          ({fmtPct(p.unrealizedPnlPct)})
                        </div>
                      </td>
                      <td className="mono">—</td>
                      <td></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(portfolio?.stockPositions?.length ?? 0) === 0 && tab === 'holdings' && (
              <div style={{ padding:30, textAlign:'center', color:'var(--text-muted)', fontSize:13 }}>
                No holdings yet. Open a stock and click <strong>Trade</strong> to start.
              </div>
            )}
            <div style={{ padding:'10px 20px', textAlign:'center', color:'var(--text-muted)', fontSize:11, borderTop:'1px solid var(--border)' }}>
              Showing {tab === 'holdings' ? portfolio?.stockPositions?.length || 0 : portfolio?.optionPositions?.length || 0} of {tab === 'holdings' ? portfolio?.stockPositions?.length || 0 : portfolio?.optionPositions?.length || 0}
            </div>
          </div>

          {/* Sector + top movers strips */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }} className="port-bottom-grid">
            <div className="card">
              <div className="card-header">
                <div className="card-title">Performance by Sector</div>
                <button className="card-link">View All</button>
              </div>
              <div style={{ padding:'10px 16px 16px' }}>
                {[
                  { name:'Technology', pct: 2.91, weight: 44.9 },
                  { name:'Consumer Discretionary', pct: 2.14, weight: 16.1 },
                  { name:'Broad Market', pct: 0.70, weight: 15.2 },
                  { name:'Cash', pct: null, weight: 16.0 },
                ].map(s => (
                  <div key={s.name} style={{ display:'grid', gridTemplateColumns:'1fr auto 1fr auto', gap:10, alignItems:'center', padding:'8px 0', fontSize:12 }}>
                    <span>{s.name}</span>
                    <span style={{ color: s.pct == null ? 'var(--text-muted)' : 'var(--green)', fontFamily:'var(--font-mono)', minWidth:60, textAlign:'right' }}>
                      {s.pct == null ? '—' : `▲ ${s.pct.toFixed(2)}%`}
                    </span>
                    <div style={{ height:6, background:'var(--surface)', borderRadius:3, overflow:'hidden' }}>
                      <div style={{ width: `${s.weight}%`, height:'100%', background:'var(--green)' }} />
                    </div>
                    <span style={{ fontFamily:'var(--font-mono)', fontWeight:600, minWidth:48, textAlign:'right' }}>{s.weight.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-header">
                <div className="card-title">Top Movers in Portfolio</div>
                <button className="card-link">View All</button>
              </div>
              <div style={{ padding:'4px 0' }}>
                {(portfolio?.stockPositions || []).slice(0, 4).map(p => {
                  const up = (p.unrealizedPnl ?? 0) >= 0;
                  return (
                    <div key={p.id} className="mover-row">
                      <div className="left">
                        <div style={{ width:26, height:26, borderRadius:6, background:'var(--surface)', display:'flex', alignItems:'center', justifyContent:'center', color:'var(--accent)', fontSize:10, fontWeight:700 }}>
                          {p.symbol.slice(0, 2)}
                        </div>
                        <span style={{ fontWeight:600, fontSize:13 }}>{p.symbol}</span>
                      </div>
                      <div style={{ display:'flex', gap:14, fontFamily:'var(--font-mono)', fontSize:12 }}>
                        <span className={up ? 'up' : 'down'}>▲ {fmtPct(p.unrealizedPnlPct)}</span>
                        <span className={up ? 'up' : 'down'}>▲ {fmtSigned(p.unrealizedPnl)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>

        {/* ── Right rail ── */}
        <aside style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <AllocationDonut stockPositions={portfolio?.stockPositions} acc={acc} />
          <AssetBreakdown
            stockPositions={portfolio?.stockPositions}
            optionPositions={portfolio?.optionPositions}
            acc={acc} />
          <RecentActivity orders={orders} />
        </aside>
      </div>

      <style>{`
        @media (max-width: 1280px) {
          .port-grid { grid-template-columns: 1fr !important; }
          .port-bottom-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
