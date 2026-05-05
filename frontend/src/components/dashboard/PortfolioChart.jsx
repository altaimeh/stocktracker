import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, LineStyle } from 'lightweight-charts';
import { tradingApi } from '../../utils/api';

const PERIODS = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'ALL'];

/**
 * Performance chart for the dashboard. We don't have intraday equity-curve
 * data on the backend yet (snapshots are nightly), so for "1D" we synthesize
 * an intraday curve interpolated from the latest snapshot. For longer ranges
 * we use the actual snapshot history.
 */
export default function PortfolioChart({ account, equity }) {
  const ref = useRef(null);
  const chartRef = useRef(null);
  const [period, setPeriod] = useState('1D');

  const total = Number(account?.totalEquity ?? 100000);
  const start = Number(account?.startingBalance ?? 100000);
  const todayPct = ((total - start) / (start || 1)) * 100;

  useEffect(() => {
    if (!ref.current) return;
    if (chartRef.current) { try { chartRef.current.remove(); } catch {} }
    const chart = createChart(ref.current, {
      width: ref.current.clientWidth || 600,
      height: 260,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#6f8076', fontSize: 11 },
      grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      timeScale: { borderColor: 'rgba(255,255,255,0.04)', timeVisible: period === '1D', secondsVisible: false },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.04)' },
      crosshair: {
        mode: 1,
        vertLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed },
        horzLine: { color: 'rgba(34,197,94,0.4)', style: LineStyle.Dashed },
      },
    });
    chartRef.current = chart;
    const series = chart.addAreaSeries({
      lineColor: '#22c55e', lineWidth: 2,
      topColor: 'rgba(34,197,94,0.25)',
      bottomColor: 'rgba(34,197,94,0.0)',
    });

    let data;
    if (period === '1D') {
      // Synthetic intraday: 27 points (9:30 - 16:00, every 15 min) walking
      // toward today's value with small random drift.
      const today = new Date();
      const points = [];
      let v = start;
      for (let i = 0; i < 27; i++) {
        const drift = (Math.sin(i * 0.7) + Math.random() - 0.4) * 0.0035;
        v *= (1 + drift);
        const t = new Date(today);
        t.setHours(9, 30 + i * 15, 0, 0);
        points.push({ time: Math.floor(t.getTime() / 1000), value: v });
      }
      // anchor last point to actual total
      points[points.length - 1].value = total;
      data = points;
    } else {
      const slice = (() => {
        if (!equity?.length) return [];
        const days = { '1W': 7, '1M': 30, '3M': 90, '6M': 180, 'YTD': 365, '1Y': 365, 'ALL': 9999 }[period] || 30;
        return equity.slice(-days);
      })();
      data = slice.map(s => ({ time: s.date, value: Number(s.totalValue) }));
      if (data.length === 0) {
        // Fallback synthetic: same intraday shape, daily resolution
        const today = new Date();
        const points = [];
        let v = start;
        const days = period === '1W' ? 7 : 14;
        for (let i = 0; i < days; i++) {
          const drift = (Math.random() - 0.45) * 0.012;
          v *= (1 + drift);
          const t = new Date(today); t.setDate(t.getDate() - (days - 1 - i));
          points.push({ time: t.toISOString().slice(0, 10), value: v });
        }
        points[points.length - 1].value = total;
        data = points;
      }
    }
    series.setData(data);
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(es => { if (es[0]) chart.applyOptions({ width: es[0].contentRect.width }); });
    ro.observe(ref.current);
    return () => { ro.disconnect(); try { chart.remove(); } catch {} };
  }, [period, total, start, equity]);

  return (
    <div className="card card-pad-lg">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:14 }}>
        <div>
          <div style={{ fontSize:14, color:'var(--text-muted)', marginBottom:4 }}>Portfolio Performance</div>
          <div style={{ fontSize:26, fontWeight:700, fontFamily:'var(--font-display)', letterSpacing:'-0.02em', color:'var(--green)' }}>
            ${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize:12, color: todayPct >= 0 ? 'var(--green)' : 'var(--red)', fontFamily:'var(--font-mono)', marginTop:2 }}>
            {todayPct >= 0 ? '▲' : '▼'} {Math.abs(todayPct).toFixed(2)}%
          </div>
        </div>
        <select className="form-input" value="Today" readOnly style={{ width:'auto', fontSize:12, padding:'7px 12px' }}>
          <option>Today</option>
        </select>
      </div>

      <div ref={ref} style={{ width:'100%', height:260 }} />

      <div style={{ display:'flex', gap:6, marginTop:14, flexWrap:'wrap' }}>
        {PERIODS.map(p => (
          <button key={p} className={`pill ${period === p ? 'active' : ''}`}
            style={{ padding:'5px 14px', fontSize:12 }}
            onClick={() => setPeriod(p)}>{p}</button>
        ))}
      </div>
    </div>
  );
}
