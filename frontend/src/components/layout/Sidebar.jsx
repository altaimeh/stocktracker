import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useMarketStatus } from '../../hooks/useMarketStatus';

/* Inline SVG icons keep us off icon-font CDN dependencies. 18×18 stroke icons. */
const Icon = ({ d, fill = 'none' }) => (
  <svg className="sidebar-item-icon" viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const IconLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#001d0d" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 17 9 11 13 15 21 7" />
    <polyline points="14 7 21 7 21 14" />
  </svg>
);

const NAV_ITEMS = [
  { key: 'dashboard',   label: 'Dashboard',   path: '/',           icon: 'M3 12l9-9 9 9M5 10v10h14V10' },
  { key: 'discover',    label: 'Discover',    path: '/discover',   icon: 'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z' },
  { key: 'markets',     label: 'Markets',     path: '/markets',    icon: 'M3 3v18h18M7 14l3-3 4 4 6-7' },
  { key: 'paper-trade', label: 'Paper Trade', path: '/paper-trade',icon: 'M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z' },
  { key: 'options',     label: 'Options',     path: '/options',    icon: 'M3 12h3l3-9 4 18 3-9 5 0' },
  { key: 'portfolio',   label: 'Portfolio',   path: '/portfolio',  icon: 'M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2M9 4h6v4H9z' },
  { key: 'news',        label: 'News',        path: '/news',       icon: 'M4 6h16M4 12h16M4 18h16' },
  { key: 'account',     label: 'Account',     path: '/account',    icon: 'M20 21a8 8 0 10-16 0M12 13a4 4 0 100-8 4 4 0 000 8z' },
];

export default function Sidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isOpen: marketOpen, statusData } = useMarketStatus();

  const go = (path) => { navigate(path); onClose?.(); };
  const isActive = (path) => path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'visible' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark"><IconLogo /></div>
          <div className="sidebar-brand-text">Stonks</div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button key={item.key}
              className={`sidebar-item ${isActive(item.path) ? 'active' : ''}`}
              onClick={() => go(item.path)}>
              <Icon d={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-market-status">
          <div className={`label ${marketOpen ? 'open' : 'closed'}`}>
            <span className={`dot ${marketOpen ? 'open' : 'closed'}`} />
            Market {marketOpen ? 'Open' : 'Closed'}
          </div>
          <div className="sub">
            {marketOpen ? 'Closes 4:00 PM ET' : 'Opens 9:30 AM ET'}
          </div>
          {statusData?.current_time_et && (
            <div className="sub" style={{ marginTop:2 }}>
              {statusData.current_time_et.split(' ').slice(1, 2).join('')}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
