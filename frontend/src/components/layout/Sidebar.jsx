import React, { useState } from 'react';
import { useAuthStore } from '../../context/authStore';
import { useMarketStatus } from '../../hooks/useMarketStatus';
import { watchlistApi, groupApi } from '../../utils/api';
import toast from 'react-hot-toast';

export default function Sidebar({ view, setView, watchlists, groups, selectedWatchlist, setSelectedWatchlist, onRefresh, isOpen, onClose }) {
  const { user, logout } = useAuthStore();
  const { isOpen: marketOpen, statusData } = useMarketStatus();
  const [showCreateWatchlist, setShowCreateWatchlist] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#22c55e');
  const [loading, setLoading] = useState(false);

  const navigate = (viewKey) => { setView(viewKey); onClose?.(); };

  const createWatchlist = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      await watchlistApi.create({ name: newName.trim(), color: newColor });
      setNewName(''); setNewColor('#22c55e'); setShowCreateWatchlist(false);
      onRefresh(); toast.success('Watchlist created');
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  const createGroup = async () => {
    if (!newName.trim()) return;
    setLoading(true);
    try {
      await groupApi.create({ name: newName.trim() });
      setNewName(''); setShowCreateGroup(false);
      onRefresh(); toast.success('Group created');
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  const deleteWatchlist = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this watchlist?')) return;
    try {
      await watchlistApi.delete(id);
      if (selectedWatchlist?.id === id) setSelectedWatchlist(null);
      onRefresh(); toast.success('Deleted');
    } catch { toast.error('Failed'); }
  };

  return (
    <>
      {/* Overlay backdrop */}
      <div className={`sidebar-overlay ${isOpen ? 'visible' : ''}`} onClick={onClose} />

      <aside className={`sidebar ${isOpen ? 'mobile-open' : ''}`}>
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-inner">
            <div className="sidebar-logo-mark">📈</div>
            <div className="sidebar-logo-text">Stock<span>Tracker</span></div>
          </div>
        </div>

        {/* Market Status */}
        <div className="sidebar-section" style={{ paddingBottom: 0 }}>
          <div className={`sidebar-market-badge ${marketOpen ? 'open' : 'closed'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: marketOpen ? '#22c55e' : '#ef4444', display: 'inline-block', animation: marketOpen ? 'pulse 2s infinite' : 'none' }} />
              <span style={{ fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-mono)', color: marketOpen ? '#4ade80' : '#f87171' }}>
                MARKET {marketOpen ? 'OPEN' : 'CLOSED'}
              </span>
            </div>
            {statusData && (
              <div style={{ fontSize: 10, color: '#2d5a3d', marginTop: 3, fontFamily: 'var(--font-mono)' }}>
                {statusData.current_time_et}
              </div>
            )}
          </div>
        </div>

        {/* Main Nav */}
        <div className="sidebar-section">
          <div className="sidebar-section-label">Navigate</div>
          {[
            { key: 'dashboard', label: 'Dashboard', icon: '◈' },
            { key: 'portfolio', label: 'Paper Portfolio', icon: '$' },
            { key: 'search', label: 'Search Stocks', icon: '⌕' },
            { key: 'all-stocks', label: 'All Stocks', icon: '≡' },
          ].map(item => (
            <button key={item.key} className={`sidebar-item ${view === item.key ? 'active' : ''}`} onClick={() => navigate(item.key)}>
              <span style={{ fontSize: 16, lineHeight: 1 }}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Watchlists */}
        <div className="sidebar-section" style={{ flex: 1, overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', marginBottom: 4 }}>
            <div className="sidebar-section-label" style={{ margin: 0 }}>Watchlists</div>
            <button onClick={() => { setShowCreateWatchlist(true); setShowCreateGroup(false); setNewName(''); }}
              style={{ background: 'none', border: 'none', color: '#2d5a3d', cursor: 'pointer', fontSize: 20, lineHeight: 1, padding: '2px 4px', minHeight: 32 }}>+</button>
          </div>

          {showCreateWatchlist && (
            <div style={{ padding: '6px 8px', marginBottom: 4 }}>
              <input className="form-input" style={{ fontSize: 13, padding: '7px 10px', marginBottom: 6 }}
                placeholder="Watchlist name…" value={newName} autoFocus
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createWatchlist(); if (e.key === 'Escape') setShowCreateWatchlist(false); }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: '#4a7a5a', fontFamily: 'var(--font-mono)' }}>Color:</span>
                <input type="color" value={newColor} onChange={e => setNewColor(e.target.value)}
                  style={{ width: 32, height: 28, border: 'none', borderRadius: 4, cursor: 'pointer', background: 'transparent' }} />
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={createWatchlist} disabled={loading}>{loading ? '…' : 'Create'}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowCreateWatchlist(false)}>✕</button>
              </div>
            </div>
          )}

          {watchlists.map(wl => (
            <div key={wl.id} className={`sidebar-item ${selectedWatchlist?.id === wl.id ? 'active' : ''}`}
              onClick={() => { setSelectedWatchlist(wl); navigate('watchlist'); }}
              style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden', flex: 1 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: wl.color, flexShrink: 0 }} />
                <span className="truncate" style={{ fontSize: 13 }}>{wl.name}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <span style={{ fontSize: 10, color: '#2d5a3d', fontFamily: 'var(--font-mono)' }}>{wl.stocks?.length || 0}</span>
                <button onClick={e => deleteWatchlist(e, wl.id)}
                  style={{ background: 'none', border: 'none', color: '#2d5a3d', cursor: 'pointer', fontSize: 14, padding: '0 3px', minHeight: 28 }}>×</button>
              </div>
            </div>
          ))}
          {watchlists.length === 0 && !showCreateWatchlist && (
            <div style={{ padding: '8px 12px', fontSize: 12, color: '#2d5a3d', fontStyle: 'italic' }}>No watchlists yet</div>
          )}
        </div>

        {/* Groups */}
        <div className="sidebar-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', marginBottom: 4 }}>
            <div className="sidebar-section-label" style={{ margin: 0 }}>Groups</div>
            <button onClick={() => { setShowCreateGroup(true); setShowCreateWatchlist(false); setNewName(''); }}
              style={{ background: 'none', border: 'none', color: '#2d5a3d', cursor: 'pointer', fontSize: 20, lineHeight: 1, padding: '2px 4px', minHeight: 32 }}>+</button>
          </div>
          {showCreateGroup && (
            <div style={{ padding: '6px 8px', marginBottom: 4 }}>
              <input className="form-input" style={{ fontSize: 13, padding: '7px 10px', marginBottom: 6 }}
                placeholder="Group name…" value={newName} autoFocus
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createGroup(); if (e.key === 'Escape') setShowCreateGroup(false); }} />
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={createGroup} disabled={loading}>{loading ? '…' : 'Create'}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowCreateGroup(false)}>✕</button>
              </div>
            </div>
          )}
          {groups.map(g => (
            <button key={g.id} className="sidebar-item" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14 }}>⊞</span>
                <span className="truncate">{g.name}</span>
              </div>
              <span style={{ fontSize: 10, color: '#2d5a3d', fontFamily: 'var(--font-mono)' }}>{g.watchlists?.length || 0}</span>
            </button>
          ))}
        </div>

        {/* User Footer */}
        <div style={{ padding: '10px 8px', borderTop: '1px solid rgba(34,197,94,0.1)', marginTop: 'auto', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px' }}>
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#16a34a,#22c55e)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div className="truncate" style={{ fontSize: 12, fontWeight: 600, color: '#86efac' }}>{user?.firstName} {user?.lastName}</div>
              <div className="truncate" style={{ fontSize: 10, color: '#2d5a3d', fontFamily: 'var(--font-mono)' }}>{user?.email}</div>
            </div>
            <button onClick={logout} title="Sign out"
              style={{ background: 'none', border: 'none', color: '#2d5a3d', cursor: 'pointer', fontSize: 16, padding: 4, minHeight: 32, minWidth: 32 }}>⇥</button>
          </div>
        </div>
      </aside>
    </>
  );
}
