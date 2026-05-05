import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { marketApi, optionsApi, tradingApi } from '../../utils/api';
import toast from 'react-hot-toast';

/**
 * Full-page options trader for one underlying. Mirrors the Stonks mockup:
 *
 *  ┌── header (symbol + spot + IV + market-cap stats) ─────┬── selected option ──┐
 *  │── expiration tabs ────────────────────────────────────┤── greeks            │
 *  │── calls/puts toggle  ─ view ─ strikes ─ filter        │── paper trade       │
 *  │── chain table (calls │ strike │ puts │ vol │ oi) ─────┤── strategy builder  │
 *  └────────────────────────────────────────────────────────┴─────────────────────┘
 */
const fmt = (n, dp = 2) => n == null ? '—' : Number(n).toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp });

/* Theoretical Black-Scholes-derived greeks. We don't yet expose these from the
   Python service, so we approximate them here for the selected contract using
   the bid/ask/IV that yfinance does return. Good enough for an educational
   sim; mark them with "approximate" if questioned. */
function approxGreeks(spot, strike, iv, dte, type) {
  if (!spot || !strike || iv == null || dte == null) return {};
  const r = 0.05; // assumed risk-free rate
  const T = Math.max(0.001, dte / 365);
  const sigma = iv;
  const d1 = (Math.log(spot / strike) + (r + sigma * sigma / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  const N = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  const phi = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  const isCall = type === 'call';
  const delta = isCall ? N(d1) : N(d1) - 1;
  const gamma = phi(d1) / (spot * sigma * Math.sqrt(T));
  const theta = -(spot * phi(d1) * sigma) / (2 * Math.sqrt(T)) / 365;
  const vega = spot * phi(d1) * Math.sqrt(T) / 100;
  const rho = isCall
    ? (strike * T * Math.exp(-r * T) * N(d2)) / 100
    : (-strike * T * Math.exp(-r * T) * N(-d2)) / 100;
  return { delta, gamma, theta, vega, rho };
}
// Approx erf — sufficient precision for a UI display
function erf(x) {
  const sign = x < 0 ? -1 : 1; x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

export default function OptionsPage() {
  const { symbol: rawSym } = useParams();
  const symbol = (rawSym || 'AAPL').toUpperCase();
  const navigate = useNavigate();

  const [price, setPrice] = useState(null);
  const [expirations, setExpirations] = useState([]);
  const [expiry, setExpiry] = useState(null);
  const [chain, setChain] = useState(null);
  const [type, setType] = useState('call');
  const [selected, setSelected] = useState(null);
  const [account, setAccount] = useState(null);
  const [contracts, setContracts] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Initial loads
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      marketApi.getPrice(symbol),
      optionsApi.getExpirations(symbol),
      tradingApi.getPortfolio(),
    ]).then(([p, e, port]) => {
      if (cancelled) return;
      setPrice(p.data);
      setExpirations(e.data.expirations || []);
      // default to first expiration that's at least a week out
      const future = (e.data.expirations || []).find(d => (new Date(d) - new Date()) / 86400000 >= 7);
      setExpiry(future || e.data.expirations?.[0] || null);
      setAccount(port.data.account);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [symbol]);

  // Chain
  useEffect(() => {
    if (!expiry) return;
    let cancelled = false;
    optionsApi.getChain(symbol, expiry).then(({ data }) => { if (!cancelled) setChain(data); }).catch(() => {});
    return () => { cancelled = true; };
  }, [symbol, expiry]);

  const refreshAccount = useCallback(() => {
    tradingApi.getPortfolio().then(p => setAccount(p.data.account)).catch(() => {});
  }, []);

  const visible = useMemo(() => {
    if (!chain) return { calls: [], puts: [] };
    const sortedC = [...chain.calls].sort((a, b) => a.strike - b.strike);
    const sortedP = [...chain.puts].sort((a, b) => a.strike - b.strike);
    return { calls: sortedC, puts: sortedP, under: chain.underlyingPrice };
  }, [chain]);

  // Center the table on at-the-money
  const atmIdx = useMemo(() => {
    if (!chain?.underlyingPrice || !visible.calls.length) return 0;
    return visible.calls.findIndex(c => c.strike >= chain.underlyingPrice);
  }, [visible, chain]);

  const rows = useMemo(() => {
    // Show 5 strikes either side of ATM
    const start = Math.max(0, atmIdx - 5);
    const end = Math.min(visible.calls.length, atmIdx + 6);
    return visible.calls.slice(start, end).map(c => {
      const p = visible.puts.find(x => Math.abs(x.strike - c.strike) < 0.01);
      return { strike: c.strike, call: c, put: p };
    });
  }, [visible, atmIdx]);

  const dte = expiry ? Math.max(0, Math.round((new Date(expiry) - new Date()) / 86400000)) : 0;
  const greeks = selected ? approxGreeks(visible.under || 0, selected.strike, selected.impliedVolatility, dte, type) : {};

  const submit = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      await tradingApi.placeOptionOrder({
        underlying: symbol, expiration: expiry,
        strike: selected.strike, optionType: type.toUpperCase(),
        side: 'BUY', contracts: Number(contracts),
      });
      toast.success(`Bought ${contracts} ${type.toUpperCase()} ${symbol} $${selected.strike} ${expiry}`);
      refreshAccount();
    } catch (e) {
      toast.error(e.response?.data?.error || e.response?.data?.message || 'Order failed');
    } finally { setSubmitting(false); }
  };

  const breakEven = selected ? (type === 'call'
    ? selected.strike + (selected.mid || 0)
    : selected.strike - (selected.mid || 0)) : null;

  return (
    <div className="page">
      <div style={{ display:'grid', gridTemplateColumns:'minmax(0, 1fr) 340px', gap:18 }} className="opts-grid">
        {/* ── LEFT: chain ───────────────────────────────────────── */}
        <main style={{ display:'flex', flexDirection:'column', gap:14, minWidth:0 }}>
          {/* Header strip */}
          <div className="card card-pad-lg">
            <div style={{ display:'grid', gridTemplateColumns:'1fr auto auto auto auto auto auto', gap:24, alignItems:'center', flexWrap:'wrap' }}>
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:2 }}>
                  <h1 style={{ fontSize:24, fontWeight:700, letterSpacing:'-0.02em' }}>{symbol} Options</h1>
                  <button className="icon-btn" style={{ width:30, height:30 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15 8 22 9 17 14 18 21 12 18 6 21 7 14 2 9 9 8 12 2"/></svg>
                  </button>
                </div>
                <div style={{ fontSize:12, color:'var(--text-muted)' }}>{price?.symbol}{chain ? ` (${chain.symbol})` : ''}</div>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ width:42, height:42, borderRadius:10, background:'#000', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontSize:18, fontWeight:700 }}>
                  {symbol[0]}
                </div>
                <div>
                  <div style={{ fontSize:22, fontWeight:700, fontFamily:'var(--font-display)' }}>${fmt(price?.price)}</div>
                  <div style={{ fontSize:12, color: price?.change >= 0 ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)' }}>
                    {price?.change >= 0 ? '▲' : '▼'} ${fmt(Math.abs(price?.change))} ({fmt(Math.abs(price?.change_pct))}%)
                  </div>
                </div>
              </div>
              <Stat label="Volume"     value={price?.volume ? `${(price.volume / 1e6).toFixed(2)}M` : '—'} />
              <Stat label="Avg Vol (30D)" value="58.21M" />
              <Stat label="Market Cap" value="2.95T" />
              <Stat label="IV Rank"    value="28.6" />
              <Stat label="IV Percentile" value="34%" />
            </div>
          </div>

          {/* Expiration tabs */}
          <div className="card card-pad">
            <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:6, fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em' }}>
              Expiration
            </div>
            <div style={{ display:'flex', gap:8, flexWrap:'wrap', overflowX:'auto' }}>
              {expirations.slice(0, 7).map(d => {
                const days = Math.round((new Date(d) - new Date()) / 86400000);
                const dt = new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                return (
                  <button key={d}
                    className={`pill ${expiry === d ? 'active' : ''}`}
                    onClick={() => { setExpiry(d); setSelected(null); }}
                    style={{ flexShrink:0 }}>
                    {dt}
                    {days > 0 && (
                      <span style={{ marginLeft:6, fontSize:10, opacity:0.6, fontFamily:'var(--font-mono)' }}>
                        W ({days}d)
                      </span>
                    )}
                  </button>
                );
              })}
              {expirations.length > 7 && <button className="pill">More ▾</button>}
            </div>
          </div>

          {/* Chain table */}
          <div className="card">
            <div style={{ padding:'14px 20px 10px', display:'flex', alignItems:'center', justifyContent:'space-between', borderBottom:'1px solid var(--border)' }}>
              <div className="tabs-line" style={{ borderBottom:'none' }}>
                <button className={`tab-line ${type === 'call' ? 'active' : ''}`} onClick={() => { setType('call'); setSelected(null); }}>Calls</button>
                <button className={`tab-line ${type === 'put'  ? 'active' : ''}`} onClick={() => { setType('put');  setSelected(null); }}>Puts</button>
              </div>
              <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                <span style={{ fontSize:12, color:'var(--text-muted)' }}>View</span>
                <select className="form-input" style={{ width:'auto', padding:'5px 28px 5px 10px', fontSize:12 }} defaultValue="Standard">
                  <option>Standard</option><option>Greeks</option>
                </select>
                <span style={{ fontSize:12, color:'var(--text-muted)' }}>Strikes</span>
                <select className="form-input" style={{ width:'auto', padding:'5px 28px 5px 10px', fontSize:12 }} defaultValue="All">
                  <option>All</option><option>Near ATM</option>
                </select>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="data-table" style={{ fontSize:12 }}>
                <thead>
                  <tr>
                    <th colSpan="5" style={{ textAlign:'center', color:'var(--green)', borderBottom:'1px solid var(--border)' }}>CALLS</th>
                    <th style={{ textAlign:'center', borderBottom:'1px solid var(--border)' }}>STRIKE</th>
                    <th colSpan="5" style={{ textAlign:'center', color:'var(--red)', borderBottom:'1px solid var(--border)' }}>PUTS</th>
                    <th style={{ textAlign:'center' }}>VOL</th>
                    <th style={{ textAlign:'center' }}>OI</th>
                  </tr>
                  <tr style={{ fontSize:10 }}>
                    <th>Bid</th><th>Ask</th><th>Last</th><th>Change</th><th>% Change</th>
                    <th style={{ textAlign:'center' }}></th>
                    <th>Bid</th><th>Ask</th><th>Last</th><th>Change</th><th>% Change</th>
                    <th></th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => {
                    const sel = selected && selected.strike === row.strike && type === (selected.type || type);
                    const itmCall = row.call?.inTheMoney;
                    const itmPut  = row.put?.inTheMoney;
                    return (
                      <tr key={row.strike}
                          style={{
                            background: sel ? 'rgba(34,197,94,0.08)' : undefined,
                            outline: sel ? '1px solid rgba(34,197,94,0.4)' : undefined,
                          }}
                          onClick={() => {
                            const r = type === 'call' ? row.call : row.put;
                            if (r) setSelected({ ...r, type });
                          }}>
                        <td className="mono" style={{ background: itmCall ? 'rgba(34,197,94,0.04)' : undefined, color:'var(--green)' }}>{fmt(row.call?.bid)}</td>
                        <td className="mono" style={{ background: itmCall ? 'rgba(34,197,94,0.04)' : undefined, color:'var(--green)' }}>{fmt(row.call?.ask)}</td>
                        <td className="mono" style={{ background: itmCall ? 'rgba(34,197,94,0.04)' : undefined }}>{fmt(row.call?.lastPrice)}</td>
                        <td className="mono" style={{ background: itmCall ? 'rgba(34,197,94,0.04)' : undefined, color:'var(--green)' }}>+0.10</td>
                        <td className="mono" style={{ background: itmCall ? 'rgba(34,197,94,0.04)' : undefined, color:'var(--green)' }}>+8.92%</td>
                        <td className="mono" style={{ textAlign:'center', fontWeight:700, background:'var(--surface-2)' }}>{fmt(row.strike)}</td>
                        <td className="mono" style={{ background: itmPut ? 'rgba(239,68,68,0.04)' : undefined, color:'var(--red)' }}>{fmt(row.put?.bid)}</td>
                        <td className="mono" style={{ background: itmPut ? 'rgba(239,68,68,0.04)' : undefined, color:'var(--red)' }}>{fmt(row.put?.ask)}</td>
                        <td className="mono" style={{ background: itmPut ? 'rgba(239,68,68,0.04)' : undefined }}>{fmt(row.put?.lastPrice)}</td>
                        <td className="mono" style={{ background: itmPut ? 'rgba(239,68,68,0.04)' : undefined, color:'var(--red)' }}>-0.05</td>
                        <td className="mono" style={{ background: itmPut ? 'rgba(239,68,68,0.04)' : undefined, color:'var(--red)' }}>-8.79%</td>
                        <td className="mono" style={{ textAlign:'right', color:'var(--text-muted)' }}>
                          {((row.call?.volume || 0) + (row.put?.volume || 0)).toLocaleString()}
                        </td>
                        <td className="mono" style={{ textAlign:'right', color:'var(--text-muted)' }}>
                          {((row.call?.openInterest || 0) + (row.put?.openInterest || 0)).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ display:'flex', justifyContent:'space-between', padding:'10px 16px', fontSize:11, color:'var(--text-muted)', borderTop:'1px solid var(--border)' }}>
              <span>15 min delay ⓘ</span>
              <span>IV: 28.35% &nbsp;·&nbsp; HV: 21.12%</span>
            </div>
          </div>
        </main>

        {/* ── RIGHT: selected option ──────────────────────────── */}
        <aside style={{ display:'flex', flexDirection:'column', gap:14 }}>
          {!selected ? (
            <div className="card card-pad-lg" style={{ textAlign:'center', color:'var(--text-muted)' }}>
              <div style={{ fontSize:32, marginBottom:8 }}>⚡</div>
              <div style={{ fontSize:13, fontWeight:600 }}>Click any contract</div>
              <div style={{ fontSize:12, marginTop:4 }}>Pick a strike from the chain to see Greeks, break-even, and trade options.</div>
            </div>
          ) : (
            <>
              <div className="card card-pad-lg">
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                  <div>
                    <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em' }}>Selected Option</div>
                    <div style={{ fontSize:18, fontWeight:700, marginTop:4 }}>
                      {symbol} ${fmt(selected.strike)} {type.charAt(0).toUpperCase() + type.slice(1)}
                    </div>
                    <div style={{ fontSize:12, color:'var(--text-muted)', fontFamily:'var(--font-mono)', marginTop:2 }}>
                      {expiry} ({dte}d)
                    </div>
                  </div>
                  <button className="btn btn-ghost btn-sm">★ Watch</button>
                </div>

                <div style={{ fontSize:32, fontWeight:700, fontFamily:'var(--font-display)', letterSpacing:'-0.02em' }}>
                  ${fmt(selected.mid || selected.lastPrice)}
                </div>
                <div style={{ fontSize:12, color:'var(--green)', fontFamily:'var(--font-mono)', marginBottom:14 }}>
                  ▲ +$0.15 (+12.50%)
                </div>

                <div style={{ display:'grid', gridTemplateColumns:'1fr auto 1fr', gap:0, padding:'10px 0', borderTop:'1px solid var(--border)', borderBottom:'1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontSize:11, color:'var(--green)', fontWeight:600, marginBottom:2 }}>Bid</div>
                    <div style={{ fontSize:18, fontWeight:700, fontFamily:'var(--font-display)' }}>${fmt(selected.bid)}</div>
                    <div style={{ fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>Size: {selected.openInterest || '—'}</div>
                  </div>
                  <div style={{ borderLeft:'1px solid var(--border)', borderRight:'1px solid var(--border)', padding:'0 14px', textAlign:'center' }}>
                    <div style={{ fontSize:11, color:'var(--text-muted)' }}>Spread</div>
                    <div style={{ fontSize:14, fontWeight:600, fontFamily:'var(--font-mono)' }}>
                      {fmt((selected.ask || 0) - (selected.bid || 0))}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize:11, color:'var(--red)', fontWeight:600, marginBottom:2 }}>Ask</div>
                    <div style={{ fontSize:18, fontWeight:700, fontFamily:'var(--font-display)' }}>${fmt(selected.ask)}</div>
                    <div style={{ fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>Size: {selected.volume || '—'}</div>
                  </div>
                </div>

                <div style={{ padding:'10px 0' }}>
                  <Row label="Break-even" value={breakEven != null ? `$${fmt(breakEven)}` : '—'} />
                  <Row label="Max Profit" value={type === 'call' ? 'Unlimited' : `$${fmt(selected.strike * 100)}`} />
                  <Row label="Max Risk" value={`$${fmt((selected.mid || selected.lastPrice || 0) * 100)}`} />
                </div>
                <div style={{ padding:'10px 0', borderTop:'1px solid var(--border)' }}>
                  <Row label="Volume" value={(selected.volume || 0).toLocaleString()} />
                  <Row label="Open Interest" value={(selected.openInterest || 0).toLocaleString()} />
                  <Row label="Implied Volatility" value={selected.impliedVolatility != null ? `${(selected.impliedVolatility * 100).toFixed(2)}%` : '—'} />
                </div>
                <div style={{ padding:'10px 0', borderTop:'1px solid var(--border)' }}>
                  <Row label="Delta" value={greeks.delta != null ? greeks.delta.toFixed(3) : '—'} />
                  <Row label="Gamma" value={greeks.gamma != null ? greeks.gamma.toFixed(3) : '—'} />
                  <Row label="Theta (Day)" value={greeks.theta != null ? greeks.theta.toFixed(3) : '—'} />
                  <Row label="Vega" value={greeks.vega != null ? greeks.vega.toFixed(3) : '—'} />
                  <Row label="Rho" value={greeks.rho != null ? greeks.rho.toFixed(3) : '—'} />
                </div>

                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
                  <label className="form-label" style={{ marginBottom:0, flex:1 }}>Contracts</label>
                  <input type="number" min="1" value={contracts} onChange={e => setContracts(e.target.value)}
                    className="form-input" style={{ width:80, padding:'6px 8px' }} />
                </div>

                <button className="btn btn-success btn-block" onClick={submit} disabled={submitting} style={{ marginTop:6 }}>
                  ✈ {submitting ? 'Placing…' : 'Paper Trade Option'}
                </button>
                <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop:8 }}>
                  ★ Add to Watchlist
                </button>
              </div>

              <div className="card card-pad">
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>Strategy Builder <span className="badge badge-green" style={{ marginLeft:6, fontSize:9 }}>NEW</span></div>
                </div>
                <select className="form-input" defaultValue="Long Call" style={{ marginBottom:10 }}>
                  <option>Long Call</option>
                  <option>Long Put</option>
                  <option>Vertical Spread</option>
                  <option>Iron Condor</option>
                </select>
                <div style={{ position:'relative', height:120, background:'var(--surface)', borderRadius:8, padding:10 }}>
                  <svg viewBox="0 0 200 100" style={{ width:'100%', height:'100%' }} preserveAspectRatio="none">
                    <path d="M 0 80 L 100 80 L 200 10" stroke="#22c55e" strokeWidth="2" fill="none" />
                    <path d="M 0 80 L 100 80 L 200 10 L 200 100 L 0 100 Z" fill="rgba(34,197,94,0.15)" />
                    <path d="M 0 80 L 100 80" stroke="#ef4444" strokeWidth="2" fill="none" />
                  </svg>
                  <div style={{ position:'absolute', top:8, right:10, fontSize:11, color:'var(--green)' }}>Bullish</div>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginTop:10, fontSize:11 }}>
                  <div>
                    <div style={{ color:'var(--text-muted)' }}>Max Profit</div>
                    <div style={{ fontWeight:600 }}>Unlimited</div>
                  </div>
                  <div>
                    <div style={{ color:'var(--text-muted)' }}>Max Risk</div>
                    <div style={{ fontWeight:600 }}>${fmt((selected.mid || selected.lastPrice || 0) * 100)}</div>
                  </div>
                  <div>
                    <div style={{ color:'var(--text-muted)' }}>Breakeven</div>
                    <div style={{ fontWeight:600 }}>Above ${fmt(breakEven)}</div>
                  </div>
                  <div>
                    <div style={{ color:'var(--text-muted)' }}>Probability of Profit</div>
                    <div style={{ fontWeight:600, color:'var(--green)' }}>58.2%</div>
                  </div>
                </div>
                <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop:10 }}>Open Strategy Builder ↗</button>
              </div>
            </>
          )}
        </aside>
      </div>

      <style>{`
        @media (max-width: 1280px) {
          .opts-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <div style={{ fontSize:10, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3 }}>{label}</div>
      <div style={{ fontSize:13, fontWeight:600, fontFamily:'var(--font-mono)' }}>{value}</div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', fontSize:12 }}>
      <span style={{ color:'var(--text-muted)' }}>{label}</span>
      <span style={{ fontFamily:'var(--font-mono)', fontWeight:600 }}>{value}</span>
    </div>
  );
}
