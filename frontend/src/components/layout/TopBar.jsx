import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMarketStatus } from '../../hooks/useMarketStatus';
import { useAuthStore } from '../../context/authStore';
import { stocksApi } from '../../utils/api';

/* Cmd-K aware global search bar. Hits the Java public search endpoint, then
   navigates to /paper-trade/{symbol}. */
export default function TopBar({ onMenu }) {
  const { user, logout } = useAuthStore();
  const { isOpen: marketOpen } = useMarketStatus();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const inputRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault(); inputRef.current?.focus();
      }
      if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (q.trim().length === 0) { setResults([]); return; }
    const t = setTimeout(() => {
      stocksApi.search(q.trim()).then(({ data }) => { if (!cancelled) setResults(data); }).catch(() => {});
    }, 150);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  useEffect(() => {
    const click = (e) => { if (!popoverRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, []);

  const pick = (sym) => {
    setQ(''); setOpen(false);
    navigate(`/paper-trade/${sym}`);
  };

  return (
    <header className="topbar">
      <button className="icon-btn" onClick={onMenu} style={{ display:'none' }} id="topbar-menu-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
      </button>

      <div ref={popoverRef} className="topbar-search" style={{ position:'relative' }} onClick={() => inputRef.current?.focus()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
        </svg>
        <input ref={inputRef}
          placeholder="Search stocks, ETFs, indices..."
          value={q}
          onChange={e => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)} />
        <span className="kbd">⌘ K</span>

        {open && results.length > 0 && (
          <div style={{
            position:'absolute', top:'calc(100% + 6px)', left:0, right:0,
            background:'var(--bg-card)', border:'1px solid var(--border)',
            borderRadius:10, padding:6, maxHeight:360, overflowY:'auto',
            boxShadow:'var(--shadow-lg)', zIndex:1000,
          }}>
            {results.slice(0, 8).map(s => (
              <button key={s.id} onClick={() => pick(s.symbol)}
                style={{
                  display:'flex', alignItems:'center', gap:10, width:'100%',
                  padding:'8px 10px', background:'none', border:'none',
                  borderRadius:8, cursor:'pointer', color:'var(--text-primary)',
                  textAlign:'left',
                }}
                onMouseEnter={e => e.currentTarget.style.background='var(--surface)'}
                onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                <div style={{
                  width:30, height:30, borderRadius:7,
                  background:'var(--surface)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:11, fontWeight:700, color:'var(--accent)',
                  fontFamily:'var(--font-mono)',
                }}>{s.symbol.slice(0,2)}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>{s.symbol}</div>
                  <div style={{ fontSize:11, color:'var(--text-muted)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{s.companyName}</div>
                </div>
                <span className="badge badge-gray">{s.sector || '—'}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="topbar-actions">
        <div className={`market-badge ${marketOpen ? 'open' : 'closed'}`}>
          <span className="dot" />
          Market {marketOpen ? 'Open' : 'Closed'}
        </div>

        <button className="icon-btn" title="Notifications">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>
          </svg>
          <span className="badge-dot">3</span>
        </button>

        <div style={{ position:'relative' }}>
          <button className="user-chip" onClick={() => setShowUserMenu(v => !v)}>
            <div className="avatar">{(user?.firstName?.[0] || 'U') + (user?.lastName?.[0] || '')}</div>
            <span className="user-chip-name">{user?.firstName || 'You'}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          {showUserMenu && (
            <div style={{
              position:'absolute', top:'calc(100% + 8px)', right:0,
              minWidth:200, background:'var(--bg-card)', border:'1px solid var(--border)',
              borderRadius:12, padding:8, boxShadow:'var(--shadow-lg)', zIndex:1000,
            }}
            onMouseLeave={() => setShowUserMenu(false)}>
              <div style={{ padding:'8px 10px 10px', borderBottom:'1px solid var(--border)', marginBottom:6 }}>
                <div style={{ fontSize:13, fontWeight:600 }}>{user?.firstName} {user?.lastName}</div>
                <div style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{user?.email}</div>
              </div>
              <button onClick={() => { setShowUserMenu(false); navigate('/account'); }}
                style={{ display:'block', width:'100%', textAlign:'left', padding:'8px 10px', background:'none', border:'none', borderRadius:6, cursor:'pointer', fontSize:13, color:'var(--text-primary)' }}
                onMouseEnter={e => e.currentTarget.style.background='var(--surface)'}
                onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                Account settings
              </button>
              <button onClick={() => { setShowUserMenu(false); logout(); }}
                style={{ display:'block', width:'100%', textAlign:'left', padding:'8px 10px', background:'none', border:'none', borderRadius:6, cursor:'pointer', fontSize:13, color:'var(--red)' }}
                onMouseEnter={e => e.currentTarget.style.background='var(--surface)'}
                onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
