import React from 'react';
import MarketNews from '../dashboard/MarketNews';

export default function NewsPage() {
  return (
    <div className="page">
      <h1 style={{ fontSize:24, fontWeight:700, marginBottom:14, letterSpacing:'-0.02em' }}>News</h1>
      <p style={{ color:'var(--text-muted)', fontSize:13, marginBottom:18 }}>
        Latest market headlines. Real-time news API integration coming soon.
      </p>
      <MarketNews />
      <div style={{ height: 18 }} />
      <MarketNews />
    </div>
  );
}
