import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createChart, CrosshairMode, ColorType, LineStyle } from 'lightweight-charts';
import { marketApi } from '../../utils/api';

const PERIODS = ['1W', '1M', '3M', 'YTD', '1Y', '5Y'];
const CHART_HEIGHT = 300;

function fmtPrice(p) {
  if (p == null) return '—';
  return Number(p) < 10 ? Number(p).toFixed(3) : Number(p).toFixed(2);
}
function fmtPct(p) {
  if (p == null) return '';
  return `${Number(p) >= 0 ? '+' : ''}${Number(p).toFixed(2)}%`;
}
function fmtChange(c) {
  if (c == null) return '';
  const n = Number(c);
  return `${n >= 0 ? '+' : ''}${fmtPrice(Math.abs(n))}`;
}

export default function StockChart({ symbol, companyName }) {
  const containerRef = useRef(null);  // outer div for sizing
  const chartDivRef = useRef(null);   // inner div passed to createChart
  const chartRef = useRef(null);      // chart instance
  const cleanupRef = useRef(null);    // cleanup fn

  const [period, setPeriod] = useState('1M');
  const [chartType, setChartType] = useState('line');
  const [histData, setHistData] = useState(null);
  const [price, setPrice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hoveredCandle, setHoveredCandle] = useState(null);

  // ── Fetch current price ──────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    marketApi.getPrice(symbol)
      .then(({ data }) => { if (!cancelled) setPrice(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [symbol]);

  // ── Fetch historical data ─────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setHistData(null);

    marketApi.getHistory(symbol, period)
      .then(({ data }) => {
        if (cancelled) return;
        if (!data?.data || data.data.length === 0) {
          setError(`No chart data available for ${symbol} (${period})`);
          setLoading(false);
          return;
        }
        setHistData(data);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err.response?.data?.detail || err.message || 'Failed to load chart data';
        setError(`Could not load ${symbol} chart: ${msg}`);
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [symbol, period]);

  // ── Build chart ────────────────────────────────────────────────────
  const buildChart = useCallback(() => {
    if (!chartDivRef.current || !histData) return;

    // Destroy previous chart instance
    if (cleanupRef.current) { cleanupRef.current(); cleanupRef.current = null; }
    if (chartRef.current) { try { chartRef.current.remove(); } catch {} chartRef.current = null; }

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const bgColor   = isDark ? '#0f1812' : '#ffffff';
    const textColor = isDark ? '#4a7a5a' : '#6b8f76';
    const gridColor = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';

    const chart = createChart(chartDivRef.current, {
      width: chartDivRef.current.clientWidth || 400,
      height: CHART_HEIGHT,
      layout: {
        background: { type: ColorType.Solid, color: bgColor },
        textColor,
        fontSize: 11,
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed, labelBackgroundColor: '#16a34a' },
        horzLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed, labelBackgroundColor: '#16a34a' },
      },
      rightPriceScale: {
        borderColor: gridColor,
        textColor,
      },
      timeScale: {
        borderColor: gridColor,
        timeVisible: true,
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
    });

    chartRef.current = chart;

    const valid = histData.data.filter(d => d.close != null && d.date);

    if (valid.length === 0) {
      setError(`No valid data points for ${symbol}`);
      return;
    }

    if (chartType === 'line') {
      const areaSeries = chart.addAreaSeries({
        topColor: 'rgba(34,197,94,0.25)',
        bottomColor: 'rgba(34,197,94,0.02)',
        lineColor: '#22c55e',
        lineWidth: 2,
        priceLineVisible: true,
        priceLineColor: '#22c55e',
        lastValueVisible: true,
        crosshairMarkerVisible: true,
        crosshairMarkerRadius: 5,
        crosshairMarkerBorderColor: '#ffffff',
        crosshairMarkerBackgroundColor: '#22c55e',
      });

      areaSeries.setData(valid.map(d => ({ time: d.date, value: d.close })));

      chart.subscribeCrosshairMove(param => {
        if (param.time) {
          const v = param.seriesData.get(areaSeries);
          setHoveredCandle(v ? { close: v.value, time: param.time } : null);
        } else {
          setHoveredCandle(null);
        }
      });
    } else {
      const candleSeries = chart.addCandlestickSeries({
        upColor: '#22c55e',
        downColor: '#ef4444',
        borderUpColor: '#16a34a',
        borderDownColor: '#dc2626',
        wickUpColor: '#22c55e',
        wickDownColor: '#ef4444',
      });

      const candleData = valid
        .filter(d => d.open != null && d.high != null && d.low != null)
        .map(d => ({ time: d.date, open: d.open, high: d.high, low: d.low, close: d.close }));

      if (candleData.length === 0) {
        setError(`No OHLC data available for ${symbol}`);
        return;
      }

      candleSeries.setData(candleData);

      chart.subscribeCrosshairMove(param => {
        if (param.time) {
          const v = param.seriesData.get(candleSeries);
          setHoveredCandle(v ? { ...v, time: param.time } : null);
        } else {
          setHoveredCandle(null);
        }
      });
    }

    chart.timeScale().fitContent();

    // Resize observer
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && chartRef.current) {
        const width = entry.contentRect.width;
        if (width > 0) {
          chartRef.current.applyOptions({ width });
        }
      }
    });
    ro.observe(chartDivRef.current);

    cleanupRef.current = () => {
      ro.disconnect();
      try { chart.remove(); } catch {}
      chartRef.current = null;
    };
  }, [histData, chartType, symbol]);

  // Rebuild chart when data or type changes
  useEffect(() => {
    if (!loading && histData) {
      // Small timeout to ensure DOM is fully painted and has dimensions
      const t = setTimeout(buildChart, 50);
      return () => clearTimeout(t);
    }
  }, [buildChart, loading, histData]);

  // Cleanup on unmount
  useEffect(() => {
    return () => { if (cleanupRef.current) cleanupRef.current(); };
  }, []);

  const summary = histData?.summary;
  const isUp = (price?.change ?? summary?.period_change ?? 0) >= 0;

  return (
    <div className="card" style={{ overflow: 'hidden' }} ref={containerRef}>

      {/* ── Header ── */}
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 18, fontWeight: 800 }}>{symbol}</span>
              {(price?.change_pct ?? summary?.period_change_pct) != null && (
                <span className={`badge ${isUp ? 'badge-green' : 'badge-red'}`}>
                  {fmtPct(price?.change_pct ?? summary?.period_change_pct)}
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {companyName}
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'var(--font-mono)', color: isUp ? 'var(--green)' : 'var(--red)' }}>
              {price?.price != null ? `$${fmtPrice(price.price)}` : summary?.last_close != null ? `$${fmtPrice(summary.last_close)}` : '—'}
            </div>
            {price?.change != null && (
              <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: isUp ? 'var(--green)' : 'var(--red)' }}>
                {fmtChange(price.change)} {fmtPct(price.change_pct)}
              </div>
            )}
          </div>
        </div>

        {/* Hover OHLC tooltip */}
        {hoveredCandle && chartType === 'candle' && (
          <div style={{ display: 'flex', gap: 12, marginTop: 10, fontFamily: 'var(--font-mono)', fontSize: 11, flexWrap: 'wrap' }}>
            {['open', 'high', 'low', 'close'].map(k => (
              hoveredCandle[k] != null && (
                <div key={k}>
                  <span style={{ color: 'var(--text-muted)', textTransform: 'uppercase' }}>{k[0]} </span>
                  <span style={{
                    color: k === 'close'
                      ? (hoveredCandle.close >= (hoveredCandle.open ?? hoveredCandle.close) ? 'var(--green)' : 'var(--red)')
                      : 'var(--text-primary)'
                  }}>${fmtPrice(hoveredCandle[k])}</span>
                </div>
              )
            ))}
          </div>
        )}
      </div>

      {/* ── Controls ── */}
      <div className="chart-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', gap: 8 }}>
        <div className="tabs" style={{ flex: 1, minWidth: 0 }}>
          {PERIODS.map(p => (
            <button key={p} className={`tab ${period === p ? 'active' : ''}`} onClick={() => setPeriod(p)}>
              {p}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {[
            { key: 'line',   label: '╱ Line' },
            { key: 'candle', label: '▮ Candle' },
          ].map(t => (
            <button key={t.key}
              className={`btn btn-sm ${chartType === t.key ? 'btn-primary' : 'btn-ghost'}`}
              style={{ padding: '4px 10px', fontSize: 11, width: 'auto', minHeight: 32 }}
              onClick={() => setChartType(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Chart area ── */}
      <div style={{ position: 'relative', height: CHART_HEIGHT, background: 'var(--bg-card)' }}>

        {/* Loading */}
        {loading && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 3,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg-card)', gap: 10
          }}>
            <div style={{
              width: 32, height: 32, border: '2px solid var(--border)',
              borderTopColor: 'var(--accent)', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite'
            }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              Loading {symbol}…
            </span>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div style={{
            position: 'absolute', inset: 0, zIndex: 3,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg-card)', gap: 12, padding: 20
          }}>
            <div style={{ fontSize: 32 }}>📡</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', textAlign: 'center' }}>
              Data unavailable
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5, maxWidth: 280 }}>
              {error}
            </div>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => { setError(null); setLoading(true); setHistData(null); setPeriod(p => p); }}
            >
              ⟳ Retry
            </button>
          </div>
        )}

        {/* Chart canvas — always mounted so ResizeObserver works */}
        <div
          ref={chartDivRef}
          style={{
            width: '100%',
            height: CHART_HEIGHT,
            visibility: loading || error ? 'hidden' : 'visible',
          }}
        />
      </div>

      {/* ── Summary stats ── */}
      {!loading && !error && summary && (
        <div className="summary-stats" style={{ display: 'grid', gap: 1, background: 'var(--border)', borderTop: '1px solid var(--border)' }}>
          {[
            { label: 'Period High', value: summary.period_high != null ? `$${fmtPrice(summary.period_high)}` : '—' },
            { label: 'Period Low',  value: summary.period_low  != null ? `$${fmtPrice(summary.period_low)}`  : '—' },
            {
              label: 'Period Chg',
              value: summary.period_change != null ? fmtChange(summary.period_change) : '—',
              colored: true,
              up: (summary.period_change ?? 0) >= 0,
            },
            { label: 'Avg Vol', value: summary.avg_volume ? `${(summary.avg_volume / 1e6).toFixed(1)}M` : '—' },
          ].map(s => (
            <div key={s.label} style={{ background: 'var(--bg-card)', padding: '10px 14px' }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, fontFamily: 'var(--font-mono)', marginBottom: 3 }}>
                {s.label}
              </div>
              <div style={{
                fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)',
                color: s.colored ? (s.up ? 'var(--green)' : 'var(--red)') : 'var(--text-primary)'
              }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
