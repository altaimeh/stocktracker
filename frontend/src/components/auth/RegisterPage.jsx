import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '../../utils/api';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '' });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { autoActivated, message }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    setLoading(true);
    try {
      const { data } = await authApi.register(form);
      setResult(data);
      if (data.autoActivated) {
        toast.success('Account created! You can log in now.');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  // ── Auto-activated (no email configured) ──────────────────────────
  if (result?.autoActivated) {
    return (
      <div className="auth-page">
        <div className="auth-card animate-in" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
          <h2 style={{ marginBottom: 8 }}>Account Ready!</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 8, lineHeight: 1.6, fontSize: 14 }}>
            {result.message}
          </p>
          <div style={{
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius)', padding: '10px 14px',
            marginBottom: 24, textAlign: 'left'
          }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
              ℹ Dev Mode — Email not configured
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Set <code style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>APP_EMAIL_ENABLED=true</code> and
              real SMTP credentials in <code style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>.env</code> to
              enable email verification in production.
            </div>
          </div>
          <button
            className="btn btn-primary"
            style={{ display: 'inline-flex', width: 'auto' }}
            onClick={() => navigate('/login')}
          >
            Go to Sign In →
          </button>
        </div>
      </div>
    );
  }

  // ── Email verification required ───────────────────────────────────
  if (result && !result.autoActivated) {
    return (
      <div className="auth-page">
        <div className="auth-card animate-in" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📧</div>
          <h2 style={{ marginBottom: 8 }}>Check your inbox</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 24, lineHeight: 1.6, fontSize: 14 }}>
            We sent an activation link to{' '}
            <strong style={{ color: 'var(--accent)', wordBreak: 'break-all' }}>{form.email}</strong>.
            Click it to activate your account.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'stretch' }}>
            <button className="btn btn-ghost" onClick={async () => {
              try {
                await authApi.resendActivation(form.email);
                toast.success('Activation email resent!');
              } catch { toast.error('Failed to resend'); }
            }}>
              Resend activation email
            </button>
            <Link to="/login" className="btn btn-ghost" style={{ display: 'flex', justifyContent: 'center' }}>
              ← Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Registration form ─────────────────────────────────────────────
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
        <h1 className="auth-title">Create account</h1>
        <p className="auth-subtitle">Join to track 50 top stocks with professional tools.</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="register-name-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            <div>
              <label className="form-label">First name</label>
              <input className="form-input" placeholder="Jane" autoComplete="given-name"
                value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} required />
            </div>
            <div>
              <label className="form-label">Last name</label>
              <input className="form-input" placeholder="Doe" autoComplete="family-name"
                value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" inputMode="email" autoComplete="email"
              placeholder="you@example.com" value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password (min. 8 chars)</label>
            <input className="form-input" type="password" autoComplete="new-password"
              placeholder="••••••••" value={form.password} minLength={8}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
          </div>
          <div className="mb-4" />
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading && <span className="animate-spin">⟳</span>}
            {loading ? 'Creating…' : 'Create Account →'}
          </button>
        </form>

        <div className="divider" />
        <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
