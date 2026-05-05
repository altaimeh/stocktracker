import React from 'react';

/* Market news cards. We don't have a news API yet, so this displays curated
   placeholders that match the market-data context. The structure is ready
   for a real news feed (yfinance Ticker.news, NewsAPI, etc.) — just swap the
   ITEMS array for fetched data. */
const ITEMS = [
  {
    source: 'MarketWatch', time: '2h ago',
    title: 'Stocks Rally as Tech Leads Market Higher',
    snippet: 'The S&P 500 and Nasdaq climbed on Thursday as mega-cap tech stocks posted strong gains, led by NVIDIA and Apple.',
    tag: 'Markets',
    img: 'linear-gradient(135deg,#1e3a8a,#3b82f6)',
  },
  {
    source: 'Reuters', time: '3h ago',
    title: 'NVIDIA Surges on Strong Earnings Beat',
    snippet: 'NVIDIA shares jumped more than 5% after the company reported better-than-expected quarterly results, with data center revenue up 112%.',
    tag: 'Earnings',
    img: 'linear-gradient(135deg,#14532d,#22c55e)',
  },
  {
    source: 'CNBC', time: '5h ago',
    title: 'Tesla Expands Robotaxi Pilot in Austin',
    snippet: 'Tesla announced it is expanding its robotaxi service area as it continues to test autonomous driving capabilities.',
    tag: 'Technology',
    img: 'linear-gradient(135deg,#7f1d1d,#ef4444)',
  },
];

export default function MarketNews() {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">Market News</div>
        </div>
        <button className="card-link">View All News →</button>
      </div>
      <div className="news-grid" style={{ padding:14 }}>
        {ITEMS.map((n, i) => (
          <article key={i} className="news-card">
            <div className="news-img" style={{ background: n.img }} />
            <div className="news-body">
              <div className="news-meta">
                <span className="news-source">{n.source}</span>
                <span>•</span>
                <span>{n.time}</span>
              </div>
              <h4 className="news-title">{n.title}</h4>
              <p className="news-snippet">{n.snippet}</p>
              <div className="news-tag">{n.tag}</div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
