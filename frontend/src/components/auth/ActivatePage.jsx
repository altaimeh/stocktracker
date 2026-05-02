import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { authApi } from '../../utils/api';

export default function ActivatePage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = params.get('token');
    if (!token) { setStatus('error'); setMessage('No activation token found.'); return; }
    authApi.activate(token)
      .then(({ data }) => { setStatus('success'); setMessage(data.message); })
      .catch(err => { setStatus('error'); setMessage(err.response?.data?.error || 'Activation failed.'); });
  }, [params]);

  return (
    <div className="auth-page">
      <div className="auth-card animate-in" style={{ textAlign: 'center' }}>
        {status === 'loading' && (
          <>
            <div style={{ fontSize: 40, marginBottom: 16 }} className="animate-spin">⟳</div>
            <h2>Activating your account…</h2>
          </>
        )}
        {status === 'success' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h2 style={{ marginBottom: 8 }}>Account Activated!</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 24, lineHeight: 1.6, fontSize: 14 }}>{message}</p>
            <Link to="/login" className="btn btn-primary" style={{ display: 'inline-flex', width: 'auto' }}>Sign In →</Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
            <h2 style={{ marginBottom: 8 }}>Activation Failed</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 24, lineHeight: 1.6, fontSize: 14 }}>{message}</p>
            <Link to="/register" className="btn btn-ghost" style={{ display: 'inline-flex' }}>← Back to Register</Link>
          </>
        )}
      </div>
    </div>
  );
}
