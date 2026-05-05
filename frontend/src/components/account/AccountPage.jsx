import React from 'react';
import { useAuthStore } from '../../context/authStore';
import { tradingApi } from '../../utils/api';
import toast from 'react-hot-toast';

export default function AccountPage() {
  const { user, logout } = useAuthStore();

  const reset = async () => {
    if (!window.confirm('Reset paper account to $100,000? Wipes all positions and orders.')) return;
    try {
      await tradingApi.resetAccount();
      toast.success('Account reset');
    } catch { toast.error('Reset failed'); }
  };

  return (
    <div className="page" style={{ maxWidth:760 }}>
      <h1 style={{ fontSize:24, fontWeight:700, marginBottom:18, letterSpacing:'-0.02em' }}>Account</h1>

      <div className="card card-pad-lg" style={{ marginBottom:14 }}>
        <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:18 }}>
          <div className="avatar" style={{ width:56, height:56, fontSize:18 }}>
            {(user?.firstName?.[0] || 'U') + (user?.lastName?.[0] || '')}
          </div>
          <div>
            <div style={{ fontSize:18, fontWeight:700 }}>{user?.firstName} {user?.lastName}</div>
            <div style={{ fontSize:13, color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{user?.email}</div>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, fontSize:13 }}>
          <div>
            <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>Plan</div>
            <div style={{ fontWeight:600 }}>Free</div>
          </div>
          <div>
            <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>Account Type</div>
            <div style={{ fontWeight:600 }}>Paper Trading</div>
          </div>
        </div>
      </div>

      <div className="card card-pad-lg" style={{ marginBottom:14 }}>
        <h3 style={{ fontSize:14, fontWeight:700, marginBottom:10 }}>Paper Account</h3>
        <p style={{ fontSize:13, color:'var(--text-muted)', lineHeight:1.6, marginBottom:14 }}>
          Reset wipes every paper position, order, and snapshot, restoring your cash balance to $100,000.
          This affects only your paper account — watchlists are kept.
        </p>
        <button className="btn btn-ghost" onClick={reset}>⟲ Reset to $100,000</button>
      </div>

      <div className="card card-pad-lg">
        <h3 style={{ fontSize:14, fontWeight:700, marginBottom:10 }}>Sign Out</h3>
        <p style={{ fontSize:13, color:'var(--text-muted)', lineHeight:1.6, marginBottom:14 }}>
          You'll need to log back in with your email and password.
        </p>
        <button className="btn btn-danger" onClick={logout}>Sign out</button>
      </div>
    </div>
  );
}
