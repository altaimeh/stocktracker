import React, { useState, useEffect } from 'react';
import { tradingApi, marketApi } from '../../utils/api';
import toast from 'react-hot-toast';

/**
 * Buy/sell market-order panel for a single stock. Reads current price from
 * Python so the user sees the fill price BEFORE confirming. The actual fill
 * is whatever Java-side fetches at submit time, which can drift slightly —
 * we mention that in fine print.
 */
export default function TradeStockPanel({ stock, onTraded }) {
  const [side, setSide] = useState('BUY');
  const [qty, setQty]   = useState('1');
  const [price, setPrice] = useState(null);
  const [account, setAccount] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      marketApi.getPrice(stock.symbol),
      tradingApi.getPortfolio(),
    ]).then(([p, port]) => {
      if (cancelled) return;
      setPrice(p.data);
      setAccount(port.data.account);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [stock.symbol]);

  const numQty   = Number(qty) || 0;
  const numPrice = Number(price?.price) || 0;
  const cost     = numQty * numPrice;
  const cash     = Number(account?.cashBalance ?? 0);

  // For sell, find existing position to show the user how many they hold
  const heldPosition = account ? null : null; // PortfolioPage refreshes this; we approximate via API on submit

  const submit = async () => {
    if (numQty <= 0) { toast.error('Enter a quantity'); return; }
    setSubmitting(true);
    try {
      const { data } = await tradingApi.placeStockOrder({
        symbol: stock.symbol, side, quantity: numQty,
      });
      toast.success(`${side} ${data.quantity} ${data.symbol} @ $${Number(data.price).toFixed(2)}`);
      setQty('1');
      onTraded?.();
      // Refresh local cash display
      tradingApi.getPortfolio().then(p => setAccount(p.data.account)).catch(() => {});
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Order failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {['BUY', 'SELL'].map(s => (
          <button key={s}
            className={`btn ${side === s ? (s === 'BUY' ? 'btn-primary' : 'btn-danger') : 'btn-ghost'}`}
            onClick={() => setSide(s)}
            style={{ flex: 1, fontSize: 13 }}>
            {s}
          </button>
        ))}
      </div>

      <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 12, marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Last price</span>
          <span style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
            {price?.price != null ? `$${Number(price.price).toFixed(2)}` : '—'}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Available cash</span>
          <span style={{ fontSize: 13, fontFamily: 'var(--font-mono)' }}>${cash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
      </div>

      <label style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1 }}>
        Quantity (shares)
      </label>
      <input className="form-input" type="number" min="0" step="0.01" value={qty}
        onChange={e => setQty(e.target.value)} style={{ marginTop: 4, marginBottom: 14 }} />

      <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 12, marginBottom: 14, fontSize: 13 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ color: 'var(--text-muted)' }}>{side === 'BUY' ? 'Estimated cost' : 'Estimated proceeds'}</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
            ${cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        {side === 'BUY' && (
          <div style={{ fontSize: 11, color: cost > cash ? 'var(--red)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            {cost > cash ? '⚠ Exceeds cash balance' : `Remaining cash: $${(cash - cost).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </div>
        )}
      </div>

      <button
        className={`btn ${side === 'BUY' ? 'btn-primary' : 'btn-danger'}`}
        onClick={submit}
        disabled={submitting || numQty <= 0 || (side === 'BUY' && cost > cash)}
        style={{ width: '100%', fontSize: 14, fontWeight: 700 }}>
        {submitting ? 'Submitting…' : `${side} ${qty || 0} ${stock.symbol}`}
      </button>

      <p style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 10, lineHeight: 1.5 }}>
        Market order. Fills at the live yfinance price at the moment your order is processed —
        the displayed price above is a recent quote and may drift by a few cents on submit.
        Practice only — no real money involved.
      </p>
    </div>
  );
}
