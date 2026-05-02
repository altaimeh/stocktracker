import React, { useState, useEffect, useCallback, useRef } from 'react';
import { tradingApi } from '../../utils/api';
import { createChart, ColorType, LineStyle } from 'lightweight-charts';
import toast from 'react-hot-toast';

/* ──────────────────────────────────────────────────────────────────────
   Helpers
   ────────────────────────────────────────────────────────────────── */
const fmtUsd = (n) => {
  if (n == null) return '—';
  const v = Number(n);
  const sign = v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const fmtPct = (n) => (n == null ? '—' : `${Number(n) >= 0 ? '+' : ''}${Number(n).toFixed(2)}%`);
const fmtSigned = (n) => {
  if (n == null) return '—';
  const v = Number(n);
  return `${v >= 0 ? '+' : '-'}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/* ──────────────────────────────────────────────────────────────────────
   Equity curve chart — uses lightweight-charts, same library as StockChart
   ────────────────────────────────────────────────────────────────── */
function EquityCurve({ snapshots }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !snapshots || snapshots.length === 0) return;
    if (chartRef.current) { try { chartRef.current.remove(); } catch {} chartRef.current = null; }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth || 600,
      height: 240,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: isDark ? '#4a7a5a' : '#6b8f76', fontSize: 11 },
      grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      timeScale: { timeVisible: false, secondsVisible: false, borderColor: 'rgba(255,255,255,0.04)' },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.04)' },
      crosshair: {
        mode: 1,
        vertLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed, labelBackgroundColor: '#16a34a' },
        horzLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed, labelBackgroundColor: '#16a34a' },
      },
    });
    chartRef.current = chart;

    const series = chart.addAreaSeries({
      topColor: 'rgba(34,197,94,0.25)',
      bottomColor: 'rgba(34,197,94,0.02)',
      lineColor: '#22c55e',
      lineWidth: 2,
    });
    series.setData(snapshots.map(s => ({ time: s.date, value: Number(s.totalValue) })));
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(es => { if (es[0] && chartRef.current) chartRef.current.applyOptions({ width: es[0].contentRect.width }); });
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); try { chart.remove(); } catch {} };
  }, [snapshots]);

  if (!snapshots || snapshots.length < 2) {
    return (
      <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>📈</div>
        <div>Equity curve will appear after a couple of daily snapshots are recorded.</div>
        <div style={{ marginTop: 4, opacity: 0.7 }}>Snapshots run automatically each weekday at 9pm ET.</div>
      </div>
    );
  }
  return <div ref={containerRef} style={{ height: 240, width: '100%' }} />;
}

/* ──────────────────────────────────────────────────────────────────────
   Stock positions table
   ────────────────────────────────────────────────────────────────── */
function StockPositionsTable({ positions, onClose, busy }) {
  if (!positions?.length) {
    return (
      <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>📦</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>No stock positions yet</div>
        <div style={{ fontSize: 12, marginTop: 4 }}>Open the Trade tab on any stock to buy.</div>
      </div>
    );
  }
  return (
    <div className="table-wrapper">
      <table className="stock-table">
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Qty</th>
            <th>Avg Cost</th>
            <th>Price</th>
            <th>Mkt Value</th>
            <th>Unrealized</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {positions.map(p => {
            const up = (p.unrealizedPnl ?? 0) >= 0;
            return (
              <tr key={p.id}>
                <td>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{p.symbol}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.companyName}
                  </div>
                </td>
                <td className="mono">{Number(p.quantity).toLocaleString()}</td>
                <td className="mono">{fmtUsd(p.avgCost)}</td>
                <td className="mono">{fmtUsd(p.currentPrice)}</td>
                <td className="mono" style={{ fontWeight: 600 }}>{fmtUsd(p.marketValue)}</td>
                <td>
                  <div className="mono" style={{ color: up ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
                    {fmtSigned(p.unrealizedPnl)}
                  </div>
                  <div style={{ fontSize: 10, color: up ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)' }}>
                    {fmtPct(p.unrealizedPnlPct)}
                  </div>
                </td>
                <td>
                  <button className="btn btn-danger btn-sm"
                    onClick={() => onClose(p, 'STOCK')}
                    disabled={busy}
                    style={{ fontSize: 11, padding: '4px 10px' }}>
                    Close
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────
   Option positions table
   ────────────────────────────────────────────────────────────────── */
function OptionPositionsTable({ positions, onClose, busy }) {
  if (!positions?.length) {
    return (
      <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>📜</div>
        <div style={{ fontSize: 13, fontWeight: 600 }}>No option positions yet</div>
        <div style={{ fontSize: 12, marginTop: 4 }}>Open Stock → Options to trade calls and puts.</div>
      </div>
    );
  }
  return (
    <div className="table-wrapper">
      <table className="stock-table">
        <thead>
          <tr>
            <th>Contract</th>
            <th>Qty</th>
            <th>Avg Premium</th>
            <th>Current</th>
            <th>Mkt Value</th>
            <th>Unrealized</th>
            <th>DTE</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {positions.map(p => {
            const up = (p.unrealizedPnl ?? 0) >= 0;
            const isCall = p.optionType === 'CALL';
            return (
              <tr key={p.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className={`badge ${isCall ? 'badge-green' : 'badge-red'}`} style={{ fontSize: 10 }}>
                      {p.optionType}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{p.underlying}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    ${Number(p.strike).toFixed(2)} · {p.expiration}
                  </div>
                </td>
                <td className="mono">{p.contracts}</td>
                <td className="mono">${Number(p.avgPremium).toFixed(2)}</td>
                <td className="mono">{p.currentPremium != null ? `$${Number(p.currentPremium).toFixed(2)}` : '—'}</td>
                <td className="mono" style={{ fontWeight: 600 }}>{fmtUsd(p.marketValue)}</td>
                <td>
                  <div className="mono" style={{ color: up ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
                    {fmtSigned(p.unrealizedPnl)}
                  </div>
                  <div style={{ fontSize: 10, color: up ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)' }}>
                    {fmtPct(p.unrealizedPnlPct)}
                  </div>
                </td>
                <td>
                  <span className={`badge ${p.daysToExpiry <= 7 ? 'badge-red' : 'badge-gray'}`} style={{ fontSize: 10 }}>
                    {p.daysToExpiry}d
                  </span>
                </td>
                <td>
                  <button className="btn btn-danger btn-sm"
                    onClick={() => onClose(p, 'OPTION')}
                    disabled={busy}
                    style={{ fontSize: 11, padding: '4px 10px' }}>
                    Close
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────
   Order history (last 50)
   ────────────────────────────────────────────────────────────────── */
function OrderHistory({ orders }) {
  if (!orders?.length) {
    return (
      <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
        Trade history will appear here.
      </div>
    );
  }
  return (
    <div className="table-wrapper">
      <table className="stock-table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Side</th>
            <th>Symbol</th>
            <th>Qty</th>
            <th>Price</th>
            <th>Total</th>
            <th>Realized P&amp;L</th>
          </tr>
        </thead>
        <tbody>
          {orders.map(o => {
            const isBuy = o.side === 'BUY';
            return (
              <tr key={o.id}>
                <td className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {new Date(o.createdAt).toLocaleString()}
                </td>
                <td>
                  <span className={`badge ${isBuy ? 'badge-green' : 'badge-red'}`} style={{ fontSize: 10 }}>
                    {o.side}
                  </span>
                </td>
                <td>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{o.symbol}</div>
                  {o.instrumentType === 'OPTION' && (
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      {o.optionType} ${Number(o.strike).toFixed(2)} {o.expiration}
                    </div>
                  )}
                </td>
                <td className="mono">{Number(o.quantity)}</td>
                <td className="mono">${Number(o.price).toFixed(2)}</td>
                <td className="mono" style={{ fontWeight: 600, color: Number(o.total) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                  {fmtSigned(o.total)}
                </td>
                <td className="mono" style={{ color: Number(o.realizedPnl ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                  {o.realizedPnl != null ? fmtSigned(o.realizedPnl) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   Main page
   ══════════════════════════════════════════════════════════════════════ */
export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState(null);
  const [orders, setOrders] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [tab, setTab] = useState('positions');

  const refresh = useCallback(async () => {
    try {
      const [p, o, e] = await Promise.all([
        tradingApi.getPortfolio(),
        tradingApi.getOrders(),
        tradingApi.getEquityCurve(),
      ]);
      setPortfolio(p.data);
      setOrders(o.data);
      setSnapshots(e.data);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to load portfolio');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30000);
    return () => clearInterval(id);
  }, [refresh]);

  const closePosition = async (pos, kind) => {
    if (!window.confirm(`Close this ${kind === 'OPTION' ? 'option' : 'stock'} position at the current market price?`)) return;
    setClosing(true);
    try {
      if (kind === 'STOCK') {
        await tradingApi.placeStockOrder({ symbol: pos.symbol, side: 'SELL', quantity: pos.quantity });
      } else {
        await tradingApi.placeOptionOrder({
          underlying: pos.underlying,
          expiration: pos.expiration,
          strike: pos.strike,
          optionType: pos.optionType,
          side: 'SELL',
          contracts: pos.contracts,
        });
      }
      toast.success('Position closed');
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to close');
    } finally {
      setClosing(false);
    }
  };

  const resetAccount = async () => {
    if (!window.confirm('Reset your paper-trading account? This wipes all positions and orders, restoring $100,000 cash. This cannot be undone.')) return;
    try {
      await tradingApi.resetAccount();
      toast.success('Account reset');
      refresh();
    } catch (err) {
      toast.error('Reset failed');
    }
  };

  if (loading) {
    return (
      <div className="page-padding" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 60 }}>
        <div style={{ width: 32, height: 32, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
        Loading portfolio…
      </div>
    );
  }

  const acc = portfolio?.account;
  const upTotal = (acc?.totalReturnPct ?? 0) >= 0;

  return (
    <div className="page-padding">
      {/* ── Header KPIs ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, marginBottom: 2 }}>Paper Portfolio</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Practice trading with simulated cash · refreshes every 30s</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={resetAccount} style={{ fontSize: 11 }}>⟲ Reset to $100k</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 22 }}>
        <KpiCard label="Total Equity" value={fmtUsd(acc?.totalEquity)} accent={upTotal ? 'green' : 'red'} sub={fmtPct(acc?.totalReturnPct)} />
        <KpiCard label="Cash" value={fmtUsd(acc?.cashBalance)} />
        <KpiCard label="Stock Value" value={fmtUsd(acc?.stockValue)} />
        <KpiCard label="Option Value" value={fmtUsd(acc?.optionValue)} />
        <KpiCard label="Unrealized P&L" value={fmtSigned(acc?.unrealizedPnl)} accent={(acc?.unrealizedPnl ?? 0) >= 0 ? 'green' : 'red'} />
        <KpiCard label="Realized P&L" value={fmtSigned(acc?.realizedPnl)} accent={(acc?.realizedPnl ?? 0) >= 0 ? 'green' : 'red'} />
      </div>

      {/* ── Equity curve ── */}
      <div className="card" style={{ padding: 16, marginBottom: 22 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10, fontFamily: 'var(--font-mono)' }}>
          Equity Curve
        </div>
        <EquityCurve snapshots={snapshots} />
      </div>

      {/* ── Tabs ── */}
      <div className="tabs" style={{ marginBottom: 14 }}>
        <button className={`tab ${tab === 'positions' ? 'active' : ''}`} onClick={() => setTab('positions')}>
          Positions ({(portfolio?.stockPositions?.length || 0) + (portfolio?.optionPositions?.length || 0)})
        </button>
        <button className={`tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
          Order History ({orders.length})
        </button>
      </div>

      {tab === 'positions' && (
        <>
          <div className="section-label" style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1, margin: '8px 0' }}>Stocks</div>
          <div className="card" style={{ overflow: 'hidden', marginBottom: 16 }}>
            <StockPositionsTable positions={portfolio?.stockPositions} onClose={closePosition} busy={closing} />
          </div>
          <div className="section-label" style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1, margin: '8px 0' }}>Options</div>
          <div className="card" style={{ overflow: 'hidden' }}>
            <OptionPositionsTable positions={portfolio?.optionPositions} onClose={closePosition} busy={closing} />
          </div>
        </>
      )}
      {tab === 'orders' && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <OrderHistory orders={orders} />
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, accent }) {
  const accentColor = accent === 'green' ? 'var(--green)' : accent === 'red' ? 'var(--red)' : 'var(--text-primary)';
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, fontFamily: 'var(--font-mono)', marginBottom: 6 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'var(--font-mono)', color: accentColor }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: accentColor, fontFamily: 'var(--font-mono)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}
