import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, ShieldCheck, BarChart3, Lightbulb, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name}!`);
      navigate(`/${user.role}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="auth-hero-grid" aria-hidden="true" />
        <div className="auth-hero-orb auth-hero-orb-1" aria-hidden="true" />
        <div className="auth-hero-orb auth-hero-orb-2" aria-hidden="true" />
        <div className="auth-hero-orb auth-hero-orb-3" aria-hidden="true" />

        <div className="auth-hero-inner">
          <div className="flex-row" style={{ gap: 12 }}>
            <img
              src="/edutrack-logo.jpg"
              alt="EduTrack logo"
              className="brand-mark hero-brand-mark"
              style={{ objectFit: 'cover', background: '#fff', padding: 2 }}
            />
            <span style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-0.025em', color: '#fff' }}>
              EduTrack
            </span>
          </div>

          <div style={{ marginTop: 44 }}>
            <h1 className="auth-hero-title">
              Learn smarter.<br />
              <span className="auth-hero-accent">Grow faster.</span>
            </h1>
            <p className="auth-hero-sub">
              Adaptive assessments &amp; clarity in one place.
            </p>
          </div>

          {/* Layered 3D-feel glass product preview */}
          <div className="hero-visual-stage">
            {/* Main Trend Card */}
            <div className="hero-glass-card">
              <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <div className="hero-eyebrow">Average Score</div>
                  <div className="hero-kpi-big">
                    84.6<span>%</span>
                    <em className="hero-delta">+12.4%</em>
                  </div>
                </div>
                <span className="hero-live-badge">
                  <i className="hero-live-dot" /> Live
                </span>
              </div>

              <svg viewBox="0 0 320 100" className="hero-sparkline" role="img" aria-label="Score trajectory">
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#60a5fa" />
                    <stop offset="50%" stopColor="#a78bfa" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                  <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {/* Faint guide lines */}
                <line x1="0" y1="25" x2="320" y2="25" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                <line x1="0" y1="58" x2="320" y2="58" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                <path
                  d="M0 82 C36 74, 52 54, 86 58 C120 62, 134 36, 168 40 C202 44, 222 18, 256 24 C282 28, 298 14, 320 10 L320 100 L0 100 Z"
                  fill="url(#areaGrad)"
                />
                <path
                  d="M0 82 C36 74, 52 54, 86 58 C120 62, 134 36, 168 40 C202 44, 222 18, 256 24 C282 28, 298 14, 320 10"
                  fill="none"
                  stroke="url(#lineGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  filter="url(#glow)"
                />
                <circle cx="315" cy="11" r="9" fill="#34d399" opacity="0.24" />
                <circle cx="315" cy="11" r="4.5" fill="#34d399" stroke="#0f172a" strokeWidth="2" />
              </svg>

              <div className="hero-mini-stats">
                <div><strong>12</strong><span>Passed</span></div>
                <div><strong>94%</strong><span>Accuracy</span></div>
                <div><strong>3</strong><span>Active</span></div>
              </div>
            </div>

            {/* Overlapping Radial Mastery Card */}
            <div className="hero-ring-card">
              <svg viewBox="0 0 64 64" width="58" height="58" aria-hidden="true">
                <defs>
                  <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>
                <circle cx="32" cy="32" r="25" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
                <circle
                  cx="32"
                  cy="32"
                  r="25"
                  fill="none"
                  stroke="url(#ringGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="157"
                  strokeDashoffset="34"
                  transform="rotate(-90 32 32)"
                />
                <text x="32" y="36" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800">
                  78%
                </text>
              </svg>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>Mastery</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>On track</div>
              </div>
            </div>

            {/* Floating Weak-Topic Smart Tip Chip */}
            <div className="hero-insight-pill">
              <span className="hero-insight-icon"><Lightbulb size={13} color="#fde68a" /></span>
              <span>Loops · 44%</span>
              <span className="hero-insight-tag">Review</span>
            </div>

            {/* Floating AI Chip */}
            <div className="hero-ai-pill">
              <Sparkles size={13} color="#c4b5fd" />
              <span>AI Studio</span>
            </div>
          </div>
        </div>

        <div className="hero-bottom-strip">
          <span><Sparkles size={13} /> AI Studio</span>
          <i />
          <span><ShieldCheck size={13} /> Timed Exams</span>
          <i />
          <span><BarChart3 size={13} /> Smart Insights</span>
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <h2 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 800 }}>Sign in to EduTrack</h2>
          <p style={{ margin: '0 0 22px', color: '#64748b', fontSize: 14 }}>
            Enter your account credentials to access your dashboard.
          </p>

          {error && <div className="alert-banner alert-danger">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email address</label>
              <input
                type="email"
                className="form-control"
                placeholder="you@edutrack.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-control"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-purple"
              style={{ width: '100%', padding: '11px 16px', marginTop: 6 }}
              disabled={submitting}
            >
              <LogIn size={17} />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 16, fontSize: 14, color: '#64748b' }}>
            New student? <Link to="/register" style={{ fontWeight: 600 }}>Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
