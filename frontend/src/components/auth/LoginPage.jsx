import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '../../utils/api';
import { useAuthStore } from '../../context/authStore';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuthStore();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [notActivated, setNotActivated] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setNotActivated(false);
    try {
      const { data } = await authApi.login(form);
      login(
        { email: data.email, firstName: data.firstName, lastName: data.lastName, userId: data.userId },
        data.token
      );
      toast.success(`Welcome back, ${data.firstName}!`);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.error || '';
      if (msg.toLowerCase().includes('not activated') || err.response?.status === 403) {
        setNotActivated(true);
      } else {
        toast.error(msg || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const resendActivation = async () => {
    if (!form.email) { toast.error('Enter your email address above first'); return; }
    setResending(true);
    try {
      const { data } = await authApi.resendActivation(form.email);
      toast.success(data.message);
      setNotActivated(false);
      // If the server auto-activated (dev mode), we're good to log in
      if (data.message.toLowerCase().includes('automatically activated')) {
        setNotActivated(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to resend');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card animate-in">
        <div className="auth-logo">
          <div className="auth-logo-mark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#001d0d" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/>
            </svg>
          </div>
          <div className="auth-logo-text">Stonks</div>
        </div>
        <h1 className="auth-title">Sign in</h1>
        <p className="auth-subtitle">Practice trading with $100k in virtual cash. Track real markets in real time.</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={e => { setForm(f => ({ ...f, email: e.target.value })); setNotActivated(false); }}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              required
            />
          </div>

          {/* Not-activated warning banner */}
          {notActivated && (
            <div style={{
              background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 'var(--radius)', padding: '12px 14px', marginBottom: 14
            }}>
              <div style={{ fontSize: 13, color: 'var(--red)', fontWeight: 600, marginBottom: 6 }}>
                ⚠ Account not activated
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10, lineHeight: 1.5 }}>
                Your account needs to be activated before you can log in.
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', fontSize: 12 }}
                onClick={resendActivation}
                disabled={resending}
              >
                {resending ? <span className="animate-spin">⟳</span> : null}
                {resending ? 'Sending…' : 'Resend / activate my account'}
              </button>
            </div>
          )}

          <div className="mb-4" />
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading && <span className="animate-spin">⟳</span>}
            {loading ? 'Signing in…' : 'Sign In →'}
          </button>
        </form>

        <div className="divider" />
        <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
          No account?{' '}
          <Link to="/register" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
