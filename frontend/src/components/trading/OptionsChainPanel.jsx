import React, { useState, useEffect, useMemo } from 'react';
import { optionsApi, tradingApi } from '../../utils/api';
import toast from 'react-hot-toast';

/**
 * Options chain explorer + single-leg paper trader for one underlying.
 *
 *   1. User picks an expiration date (loaded once per symbol)
 *   2. Chain is fetched and shown side-by-side: calls on the left, puts on the right,
 *      sorted around the at-the-money strike
 *   3. Click a row → trade ticket appears with bid/ask/mid quote and contract count input
 */
export default function OptionsChainPanel({ symbol, onTraded }) {
  const [expirations, setExpirations] = useState([]);
  const [expiration, setExpiration] = useState(null);
  const [chain, setChain] = useState(null);
  const [loadingChain, setLoadingChain] = useState(false);
  const [err, setErr] = useState(null);

  // Trade ticket state
  const [selected, setSelected] = useState(null); // { strike, type, mid, bid, ask, ... }
  const [side, setSide] = useState('BUY');
  const [contracts, setContracts] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [account, setAccount] = useState(null);

  // ── Load expirations for this symbol ─────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setErr(null);
    optionsApi.getExpirations(symbol)
      .then(({ data }) => {
        if (cancelled) return;
        setExpirations(data.expirations || []);
        // Default to the first expiration ≥ 7 days out (front-week is too noisy for a teaching app)
        const today = new Date();
        const future = (data.expirations || []).find(d => {
          const diff = (new Date(d) - today) / 86400000;
          return diff >= 7;
        });
        setExpiration(future || data.expirations?.[0] || null);
      })
      .catch(() => { if (!cancelled) setErr('Could not load option expirations'); });
    return () => { cancelled = true; };
  }, [symbol]);

  // ── Load chain for selected expiration ───────────────────────────
  useEffect(() => {
    if (!expiration) return;
    let cancelled = false;
    setLoadingChain(true);
    setSelected(null);
    optionsApi.getChain(symbol, expiration)
      .then(({ data }) => { if (!cancelled) setChain(data); })
      .catch(e => { if (!cancelled) setErr(e.response?.data?.detail || 'Failed to load chain'); })
      .finally(() => { if (!cancelled) setLoadingChain(false); });
    return () => { cancelled = true; };
  }, [symbol, expiration]);

  // ── Load cash balance for affordability check ────────────────────
  useEffect(() => {
    tradingApi.getPortfolio().then(p => setAccount(p.data.account)).catch(() => {});
  }, []);

  // Sort + trim chain rows around ATM
  const visibleRows = useMemo(() => {
    if (!chain) return { calls: [], puts: [] };
    const under = chain.underlyingPrice ?? 0;
    const sortedCalls = [...chain.calls].sort((a, b) => a.strike - b.strike);
    const sortedPuts  = [...chain.puts].sort((a, b) => a.strike - b.strike);
    const atmIdxC = sortedCalls.findIndex(c => c.strike >= under);
    const atmIdxP = sortedPuts.findIndex(p => p.strike >= under);
    // Show 6 strikes either side of ATM (fits cleanly on a phone)
    const slice = (arr, atm) => arr.slice(Math.max(0, atm - 6), Math.min(arr.length, atm + 7));
    return { calls: slice(sortedCalls, atmIdxC), puts: slice(sortedPuts, atmIdxP), under };
  }, [chain]);

  const cost = (selected && contracts) ? Number(selected.mid ?? selected.lastPrice ?? 0) * 100 * Number(contracts) : 0;
  const cash = Number(account?.cashBalance ?? 0);

  const submit = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const { data } = await tradingApi.placeOptionOrder({
        underlying: symbol,
        expiration,
        strike: selected.strike,
        optionType: selected.type.toUpperCase(),
        side,
        contracts: Number(contracts),
      });
      toast.success(`${side} ${data.quantity} ${data.optionType} ${symbol} $${Number(data.strike).toFixed(2)} ${expiration}`);
      setSelected(null);
      setContracts(1);
      onTraded?.();
      tradingApi.getPortfolio().then(p => setAccount(p.data.account)).catch(() => {});
    } catch (e) {
      toast.error(e.response?.data?.error || e.response?.data?.message || 'Order failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (err) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>📡</div>
        <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{err}</div>
      </div>
    );
  }
  if (!expirations.length) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
        Loading expirations…
      </div>
    );
  }

  return (
    <div>
      {/* Expiration picker */}
      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1 }}>
          Expiration ({expirations.length} dates)
        </label>
        <select className="form-input" value={expiration || ''} onChange={e => setExpiration(e.target.value)}
          style={{ marginTop: 4 }}>
          {expirations.map(d => {
            const days = Math.round((new Date(d) - new Date()) / 86400000);
            return <option key={d} value={d}>{d} · {days}d</option>;
          })}
        </select>
      </div>

      {/* Underlying price banner */}
      {chain?.underlyingPrice != null && (
        <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: '8px 12px', marginBottom: 12, fontSize: 12, fontFamily: 'var(--font-mono)', display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--text-muted)' }}>{symbol} spot</span>
          <span style={{ fontWeight: 700 }}>${Number(chain.underlyingPrice).toFixed(2)}</span>
        </div>
      )}

      {/* Chain table — calls | strike | puts */}
      <div className="card" style={{ overflow: 'hidden', marginBottom: 16 }}>
        {loadingChain && <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>Loading chain…</div>}
        {!loadingChain && chain && (
          <div className="table-wrapper">
            <table className="stock-table" style={{ fontSize: 11 }}>
              <thead>
                <tr>
                  <th colSpan="3" style={{ textAlign: 'center', color: 'var(--green)' }}>CALLS</th>
                  <th style={{ textAlign: 'center', background: 'var(--surface)' }}>Strike</th>
                  <th colSpan="3" style={{ textAlign: 'center', color: 'var(--red)' }}>PUTS</th>
                </tr>
                <tr>
                  <th>Bid</th><th>Ask</th><th>Mid</th>
                  <th style={{ background: 'var(--surface)' }}></th>
                  <th>Bid</th><th>Ask</th><th>Mid</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.calls.map((c, i) => {
                  const p = visibleRows.puts.find(x => x.strike === c.strike);
                  const itmCall = c.inTheMoney;
                  const itmPut  = p?.inTheMoney;
                  const isSelectedCall = selected?.strike === c.strike && selected?.type === 'call';
                  const isSelectedPut  = p && selected?.strike === p.strike && selected?.type === 'put';
                  return (
                    <tr key={c.strike}>
                      <td className="mono"
                          onClick={() => setSelected(c)}
                          style={{ cursor: 'pointer', background: isSelectedCall ? 'var(--accent-dim)' : (itmCall ? 'rgba(34,197,94,0.04)' : undefined) }}>
                        {c.bid != null ? c.bid.toFixed(2) : '—'}
                      </td>
                      <td className="mono" onClick={() => setSelected(c)}
                          style={{ cursor: 'pointer', background: isSelectedCall ? 'var(--accent-dim)' : (itmCall ? 'rgba(34,197,94,0.04)' : undefined) }}>
                        {c.ask != null ? c.ask.toFixed(2) : '—'}
                      </td>
                      <td className="mono" onClick={() => setSelected(c)}
                          style={{ cursor: 'pointer', background: isSelectedCall ? 'var(--accent-dim)' : (itmCall ? 'rgba(34,197,94,0.04)' : undefined), fontWeight: 600 }}>
                        {c.mid != null ? c.mid.toFixed(2) : '—'}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700, background: 'var(--surface)' }}>
                        ${Number(c.strike).toFixed(2)}
                      </td>
                      {p ? (
                        <>
                          <td className="mono" onClick={() => setSelected(p)}
                              style={{ cursor: 'pointer', background: isSelectedPut ? 'var(--accent-dim)' : (itmPut ? 'rgba(239,68,68,0.04)' : undefined) }}>
                            {p.bid != null ? p.bid.toFixed(2) : '—'}
                          </td>
                          <td className="mono" onClick={() => setSelected(p)}
                              style={{ cursor: 'pointer', background: isSelectedPut ? 'var(--accent-dim)' : (itmPut ? 'rgba(239,68,68,0.04)' : undefined) }}>
                            {p.ask != null ? p.ask.toFixed(2) : '—'}
                          </td>
                          <td className="mono" onClick={() => setSelected(p)}
                              style={{ cursor: 'pointer', background: isSelectedPut ? 'var(--accent-dim)' : (itmPut ? 'rgba(239,68,68,0.04)' : undefined), fontWeight: 600 }}>
                            {p.mid != null ? p.mid.toFixed(2) : '—'}
                          </td>
                        </>
                      ) : (
                        <td colSpan="3" style={{ color: 'var(--text-muted)', textAlign: 'center' }}>—</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Trade ticket (appears once a strike is selected) */}
      {selected && (
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>
                <span className={`badge ${selected.type === 'call' ? 'badge-green' : 'badge-red'}`} style={{ marginRight: 6, fontSize: 10 }}>
                  {selected.type.toUpperCase()}
                </span>
                {symbol} ${Number(selected.strike).toFixed(2)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Exp {expiration} · IV {selected.impliedVolatility != null ? (selected.impliedVolatility * 100).toFixed(1) + '%' : '—'} · OI {selected.openInterest ?? '—'}
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)} style={{ fontSize: 14, padding: '4px 8px' }}>✕</button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            {['BUY', 'SELL'].map(s => (
              <button key={s}
                className={`btn ${side === s ? (s === 'BUY' ? 'btn-primary' : 'btn-danger') : 'btn-ghost'}`}
                onClick={() => setSide(s)}
                style={{ flex: 1, fontSize: 12 }}>
                {s === 'BUY' ? 'BUY TO OPEN' : 'SELL TO CLOSE'}
              </button>
            ))}
          </div>

          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1 }}>
            Contracts (× 100 shares)
          </label>
          <input className="form-input" type="number" min="1" step="1" value={contracts}
            onChange={e => setContracts(e.target.value)} style={{ marginTop: 4, marginBottom: 12 }} />

          <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 10, marginBottom: 12, fontSize: 12, display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Mid premium</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>${selected.mid != null ? selected.mid.toFixed(2) : '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>{side === 'BUY' ? 'Estimated cost' : 'Estimated proceeds'}</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>${cost.toFixed(2)}</span>
            </div>
            {side === 'BUY' && (
              <div style={{ fontSize: 11, color: cost > cash ? 'var(--red)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                {cost > cash ? '⚠ Exceeds cash balance' : `Available cash: $${cash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </div>
            )}
          </div>

          <button
            className={`btn ${side === 'BUY' ? 'btn-primary' : 'btn-danger'}`}
            onClick={submit}
            disabled={submitting || Number(contracts) < 1 || (side === 'BUY' && cost > cash)}
            style={{ width: '100%', fontSize: 13, fontWeight: 700 }}>
            {submitting ? 'Submitting…' : `${side === 'BUY' ? 'BUY' : 'SELL'} ${contracts} contract${contracts > 1 ? 's' : ''}`}
          </button>
        </div>
      )}
    </div>
  );
}
