import React, { useState, useEffect, useRef } from 'react';
import { marketApi } from '../../utils/api';

function fmt(p) {
  if (p == null) return '—';
  const n = Number(p);
  return n < 10 ? n.toFixed(3) : n.toFixed(2);
}

export default function StockRow({ stock, onClick, showRemove, onRemove }) {
  const [price, setPrice]   = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ok' | 'error'
  const [flash, setFlash]   = useState(null);
  const prevRef = useRef(null);
  const retryRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const fetchPrice = async (isRetry = false) => {
      try {
        const { data } = await marketApi.getPrice(stock.symbol);
        if (cancelled) return;

        // Flash animation on price change
        if (prevRef.current != null && prevRef.current !== data.price) {
          setFlash(data.price > prevRef.current ? 'up' : 'down');
          setTimeout(() => setFlash(null), 800);
        }
        prevRef.current = data.price;
        setPrice(data);
        setStatus('ok');

        // Schedule next refresh in 30s
        retryRef.current = setTimeout(() => { if (!cancelled) fetchPrice(); }, 30000);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        // Retry after 60s on error (don't hammer a failing service)
        retryRef.current = setTimeout(() => { if (!cancelled) fetchPrice(true); }, 60000);
      }
    };

    fetchPrice();
    return () => {
      cancelled = true;
      clearTimeout(retryRef.current);
    };
  }, [stock.symbol]);

  const isUp = (price?.change ?? 0) >= 0;

  // ── Cells ──────────────────────────────────────────────────────────
  const priceCell = () => {
    if (status === 'loading') return (
      <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
        <span style={{ display: 'inline-block', animation: 'pulse 1.5s ease infinite' }}>···</span>
      </span>
    );
    if (status === 'error') return (
      <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }} title="Price unavailable">—</span>
    );
    if (price?.price == null) return <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>—</span>;
    return (
      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: 14 }}>
        ${fmt(price.price)}
      </span>
    );
  };

  const changeCell = () => {
    if (status !== 'ok' || price?.change == null) return <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>—</span>;
    return (
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: isUp ? 'var(--green)' : 'var(--red)' }}>
        {isUp ? '+' : ''}{fmt(price.change)}
      </span>
    );
  };

  const pctCell = () => {
    if (status !== 'ok' || price?.change_pct == null) return <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>;
    return (
      <span className={`badge ${isUp ? 'badge-green' : 'badge-red'}`}>
        {isUp ? '▲' : '▼'} {Math.abs(price.change_pct).toFixed(2)}%
      </span>
    );
  };

  return (
    <tr
      onClick={onClick}
      style={{
        transition: 'background 0.3s ease',
        background:
          flash === 'up'   ? 'rgba(34,197,94,0.08)' :
          flash === 'down' ? 'rgba(239,68,68,0.08)'  :
          undefined,
        cursor: 'pointer',
      }}
    >
      {/* Symbol + name */}
      <td style={{ minWidth: 130 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: 'linear-gradient(135deg, var(--accent-dim), var(--surface))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 11, fontWeight: 700, color: 'var(--accent)',
            fontFamily: 'var(--font-mono)',
          }}>
            {stock.symbol.slice(0, 2)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{stock.symbol}</div>
            <div style={{
              fontSize: 11, color: 'var(--text-muted)',
              overflow: 'hidden', textOverflow: 'ellipsis',
              whiteSpace: 'nowrap', maxWidth: 110,
            }}>
              {stock.companyName}
            </div>
          </div>
        </div>
      </td>

      {/* Sector — hidden on mobile */}
      <td className="col-sector">
        <span className="badge badge-gray" style={{ fontSize: 10 }}>{stock.sector || '—'}</span>
      </td>

      {/* Price */}
      <td>{priceCell()}</td>

      {/* Change $ */}
      <td>{changeCell()}</td>

      {/* Change % */}
      <td>{pctCell()}</td>

      {/* Volume — hidden on mobile */}
      <td className="col-volume" style={{
        fontFamily: 'var(--font-mono)', fontSize: 11,
        color: 'var(--text-muted)', whiteSpace: 'nowrap',
      }}>
        {status === 'ok' && price?.volume ? `${(price.volume / 1e6).toFixed(1)}M` : '—'}
      </td>

      {/* Actions */}
      <td style={{ textAlign: 'right' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, justifyContent: 'flex-end' }}>
          <button
            className="btn btn-ghost btn-sm"
            style={{ fontSize: 11, padding: '4px 8px' }}
            onClick={e => { e.stopPropagation(); onClick(); }}
          >
            Chart
          </button>
          {showRemove && (
            <button
              className="btn btn-danger btn-sm"
              style={{ fontSize: 11, padding: '4px 8px' }}
              onClick={e => { e.stopPropagation(); onRemove(stock.id); }}
            >✕</button>
          )}
        </div>
      </td>
    </tr>
  );
}
