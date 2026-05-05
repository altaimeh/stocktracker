import React from 'react';
import { useNavigate } from 'react-router-dom';

const ACTIONS = [
  { key:'discover', label:'Search Stocks', sub:'Find stocks, ETFs, and indices',
    icon:'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z',
    iconCls:'qa-icon-green', go:'/discover' },
  { key:'paper',    label:'Paper Trading', sub:'Practice with virtual money',
    icon:'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z',
    iconCls:'qa-icon-blue', go:'/paper-trade' },
  { key:'options',  label:'Trade Options', sub:'Explore options strategies',
    icon:'M3 12h3l3-9 4 18 3-9 5 0',
    iconCls:'qa-icon-purple', go:'/options' },
  { key:'all',      label:'View All Stocks', sub:'Browse thousands of stocks',
    icon:'M3 6h18M3 12h18M3 18h18',
    iconCls:'qa-icon-amber', go:'/markets' },
];

export default function QuickActions() {
  const navigate = useNavigate();
  return (
    <div className="qa-grid">
      {ACTIONS.map(a => (
        <button key={a.key} className="qa-card" onClick={() => navigate(a.go)}>
          <div className={`qa-icon ${a.iconCls}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={a.icon} />
            </svg>
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div className="qa-title">{a.label}</div>
            <div className="qa-sub">{a.sub}</div>
          </div>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ color:'var(--text-muted)' }}>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      ))}
    </div>
  );
}
