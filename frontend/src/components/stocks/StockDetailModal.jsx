import React, { useState, useEffect, useCallback } from 'react';
import { marketApi, watchlistApi } from '../../utils/api';
import StockChart from '../charts/StockChart';
import TradeStockPanel from '../trading/TradeStockPanel';
import OptionsChainPanel from '../trading/OptionsChainPanel';
import toast from 'react-hot-toast';

function InfoRow({ label, value }) {
  if (value == null || value === '') return null;
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
      padding: '7px 0', borderBottom: '1px solid var(--border-subtle)', gap: 8,
    }}>
      <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
        {label}
      </span>
      <span style={{
        fontSize: 12, fontWeight: 600, color: 'var(--text-primary)',
        fontFamily: 'var(--font-mono)', textAlign: 'right', wordBreak: 'break-word',
      }}>
        {value}
      </span>
    </div>
  );
}

function fmtBig(n, pre = '', suf = '') {
  if (n == null) return null;
  const v = Number(n);
  if (v >= 1e12) return `${pre}${(v / 1e12).toFixed(2)}T${suf}`;
  if (v >= 1e9)  return `${pre}${(v / 1e9).toFixed(2)}B${suf}`;
  if (v >= 1e6)  return `${pre}${(v / 1e6).toFixed(2)}M${suf}`;
  return `${pre}${v.toLocaleString()}${suf}`;
}

export default function StockDetailModal({ stock, watchlists, onClose }) {
  const [info, setInfo]         = useState(null);
  const [infoError, setInfoError] = useState(false);
  const [addToList, setAddToList] = useState('');
  const [tab, setTab]           = useState('chart');

  // Fetch company info
  const fetchInfo = useCallback(() => {
    setInfoError(false);
    marketApi.getInfo(stock.symbol)
      .then(({ data }) => setInfo(data))
      .catch(() => setInfoError(true));
  }, [stock.symbol]);

  useEffect(() => { fetchInfo(); }, [fetchInfo]);

  // Escape key
  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // Prevent body scroll while modal open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const handleAdd = async () => {
    if (!addToList) { toast.error('Select a watchlist'); return; }
    try {
      await watchlistApi.addStock(addToList, { symbol: stock.symbol });
      toast.success(`${stock.symbol} added to watchlist`);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to add');
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="modal animate-in">
        {/* Drag handle (mobile) */}
        <div className="modal-handle" />

        {/* Header */}
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 17, fontWeight: 800 }}>{stock.symbol}</span>
              {stock.exchange && <span className="badge badge-gray" style={{ fontSize: 10 }}>{stock.exchange}</span>}
              {stock.sector  && <span className="badge badge-gray" style={{ fontSize: 10 }}>{stock.sector}</span>}
            </div>
            <div style={{
              fontSize: 12, color: 'var(--text-muted)', marginTop: 2,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {stock.companyName}
            </div>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon" style={{ fontSize: 16, flexShrink: 0 }}>
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="tabs" style={{ marginBottom: 14 }}>
          <button className={`tab ${tab === 'chart'  ? 'active' : ''}`} onClick={() => setTab('chart')}>
            📊 Chart
          </button>
          <button className={`tab ${tab === 'trade'  ? 'active' : ''}`} onClick={() => setTab('trade')}>
            💵 Trade
          </button>
          <button className={`tab ${tab === 'options' ? 'active' : ''}`} onClick={() => setTab('options')}>
            ⚡ Options
          </button>
          <button className={`tab ${tab === 'info'   ? 'active' : ''}`} onClick={() => setTab('info')}>
            ℹ Info
          </button>
          <button className={`tab ${tab === 'add'    ? 'active' : ''}`} onClick={() => setTab('add')}>
            ＋ Add to List
          </button>
        </div>

        {/* ── Chart Tab ── */}
        {tab === 'chart' && (
          <StockChart symbol={stock.symbol} companyName={stock.companyName} />
        )}

        {/* ── Trade Tab (paper) ── */}
        {tab === 'trade' && (
          <TradeStockPanel stock={stock} />
        )}

        {/* ── Options Tab (paper) ── */}
        {tab === 'options' && (
          <OptionsChainPanel symbol={stock.symbol} />
        )}

        {/* ── Info Tab ── */}
        {tab === 'info' && (
          <div>
            {/* Description */}
            {info?.description && (
              <div style={{
                background: 'var(--surface)', borderRadius: 'var(--radius)',
                padding: 12, marginBottom: 14,
                fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7,
              }}>
                {info.description}
              </div>
            )}

            {/* Loading */}
            {!info && !infoError && (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                <div style={{
                  width: 28, height: 28, border: '2px solid var(--border)',
                  borderTopColor: 'var(--accent)', borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite', margin: '0 auto 10px',
                }} />
                <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>Loading company data…</div>
              </div>
            )}

            {/* Error */}
            {infoError && (
              <div style={{
                background: 'var(--surface)', borderRadius: 'var(--radius)',
                padding: 16, textAlign: 'center', marginBottom: 14,
              }}>
                <div style={{ fontSize: 24, marginBottom: 8 }}>📡</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
                  Could not load company info
                </div>
                <button className="btn btn-ghost btn-sm" onClick={fetchInfo}>⟳ Retry</button>
              </div>
            )}

            {/* Data grid */}
            {info && (
              <div className="info-grid" style={{ display: 'grid', gap: 16 }}>
                <div>
                  <div style={{
                    fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
                    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8,
                  }}>Valuation</div>
                  <InfoRow label="Market Cap"   value={fmtBig(info.market_cap, '$')} />
                  <InfoRow label="P/E Ratio"    value={info.pe_ratio    != null ? Number(info.pe_ratio).toFixed(2)    : null} />
                  <InfoRow label="Forward P/E"  value={info.forward_pe  != null ? Number(info.forward_pe).toFixed(2)  : null} />
                  <InfoRow label="EPS"          value={info.eps         != null ? `$${Number(info.eps).toFixed(2)}`    : null} />
                  <InfoRow label="P/B Ratio"    value={info.price_to_book != null ? Number(info.price_to_book).toFixed(2) : null} />
                  <InfoRow label="Div Yield"    value={info.dividend_yield != null ? `${(Number(info.dividend_yield) * 100).toFixed(2)}%` : null} />
                </div>
                <div>
                  <div style={{
                    fontSize: 11, fontWeight: 700, color: 'var(--text-muted)',
                    textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8,
                  }}>Price Stats</div>
                  <InfoRow label="52W High"   value={info['52_week_high'] != null ? `$${Number(info['52_week_high']).toFixed(2)}` : null} />
                  <InfoRow label="52W Low"    value={info['52_week_low']  != null ? `$${Number(info['52_week_low']).toFixed(2)}`  : null} />
                  <InfoRow label="Avg Volume" value={fmtBig(info.avg_volume)} />
                  <InfoRow label="Beta"       value={info.beta != null ? Number(info.beta).toFixed(2) : null} />
                  <InfoRow label="Sector"     value={info.sector} />
                  <InfoRow label="Industry"   value={info.industry} />
                </div>
              </div>
            )}

            {info?.website && (
              <div style={{ marginTop: 12 }}>
                <a
                  href={info.website}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent)', fontSize: 12, fontFamily: 'var(--font-mono)', textDecoration: 'none' }}
                >
                  {info.website} ↗
                </a>
              </div>
            )}
          </div>
        )}

        {/* ── Add to List Tab ── */}
        {tab === 'add' && (
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 14, lineHeight: 1.5 }}>
              Add <strong style={{ color: 'var(--text-primary)' }}>{stock.symbol}</strong> to one of your watchlists:
            </p>

            {watchlists.length === 0 ? (
              <div style={{
                background: 'var(--surface)', borderRadius: 'var(--radius)',
                padding: 16, textAlign: 'center',
              }}>
                <div style={{ fontSize: 24, marginBottom: 8 }}>📋</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>No watchlists yet</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Create a watchlist from the sidebar first
                </div>
              </div>
            ) : (
              <>
                <select
                  className="form-input"
                  value={addToList}
                  onChange={e => setAddToList(e.target.value)}
                  style={{ marginBottom: 14 }}
                >
                  <option value="">Select a watchlist…</option>
                  {watchlists.map(wl => (
                    <option key={wl.id} value={wl.id}>
                      {wl.name} ({wl.stocks?.length || 0} stocks)
                    </option>
                  ))}
                </select>
                <button className="btn btn-primary" onClick={handleAdd} disabled={!addToList}>
                  Add to Watchlist
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
