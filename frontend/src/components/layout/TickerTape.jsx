import React, { useEffect, useState } from 'react';
import { marketApi } from '../../utils/api';

/* Indices we care about. yfinance accepts the standard ^ tickers. */
const TICKERS = [
  { symbol: '^GSPC', label: 'S&P 500'  },
  { symbol: '^IXIC', label: 'NASDAQ'   },
  { symbol: '^DJI',  label: 'DOW'      },
  { symbol: '^VIX',  label: 'VIX'      },
  { symbol: 'GC=F',  label: 'GOLD'     },
  { symbol: 'BTC-USD', label: 'BTC/USD' },
];

const Spark = ({ up }) => (
  <svg viewBox="0 0 60 18" className="spark" preserveAspectRatio="none">
    <polyline points={up ? '0,14 10,11 20,12 30,8 40,6 50,4 60,2' : '0,4 10,7 20,5 30,9 40,11 50,13 60,15'}
      fill="none" stroke={up ? '#22c55e' : '#ef4444'} strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export default function TickerTape() {
  const [data, setData] = useState({});

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      marketApi.getBatchPrices(TICKERS.map(t => t.symbol)).then(({ data }) => {
        if (cancelled) return;
        const map = {}; data.forEach(d => { map[d.symbol] = d; });
        setData(map);
      }).catch(() => {});
    };
    load();
    const id = setInterval(load, 60000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  return (
    <div className="tickertape">
      <div className="tickertape-track">
        {TICKERS.map(t => {
          const d = data[t.symbol];
          const price = d?.price;
          const pct = d?.change_pct;
          const up = (pct ?? 0) >= 0;
          return (
            <div key={t.symbol} className="tickertape-item">
              <span className="label">{t.label}</span>
              <span className="price">
                {price != null ? price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}
              </span>
              <span className={`change ${up ? 'up' : 'down'}`}>
                {pct != null ? `${up ? '▲' : '▼'} ${Math.abs(pct).toFixed(2)}%` : '—'}
              </span>
              <Spark up={up} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
