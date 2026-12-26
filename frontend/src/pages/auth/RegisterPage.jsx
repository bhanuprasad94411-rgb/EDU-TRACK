import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../api/client';

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', department: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register(form);
      toast.success('Account created! Welcome to EduTrack.');
      navigate('/student');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page" style={{ gridTemplateColumns: '1fr' }}>
      <div className="auth-form-panel" style={{ minHeight: '100vh' }}>
        <div className="auth-card" style={{ maxWidth: 460 }}>
          <div className="flex-row" style={{ marginBottom: 18 }}>
            <img
              src="/edutrack-logo.jpg"
              alt="EduTrack logo"
              className="brand-mark"
              style={{ objectFit: 'cover', background: '#fff', padding: 2 }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 18 }}>EduTrack</div>
              <div style={{ fontSize: 12, color: '#64748b' }}>Student Registration</div>
            </div>
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800 }}>Create your student account</h2>
          <p style={{ margin: '0 0 20px', color: '#64748b', fontSize: 14 }}>
            Self-registered accounts receive Student access. Admins manage instructor accounts.
          </p>

          {error && <div className="alert-banner alert-danger">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full name</label>
              <input
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Priya Nair"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email address</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="priya@university.edu"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Department / Program</label>
              <input
                className="form-control"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="B.Tech CSE"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-control"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 6 characters"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-purple"
              style={{ width: '100%', padding: '11px 16px', marginTop: 6 }}
              disabled={submitting}
            >
              <UserPlus size={17} />
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 16, fontSize: 14, color: '#64748b' }}>
            Already registered? <Link to="/login" style={{ fontWeight: 600 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
