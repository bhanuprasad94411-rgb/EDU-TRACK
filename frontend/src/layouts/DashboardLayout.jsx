import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  FileText,
  Sparkles,
  ClipboardCheck,
  BarChart3,
  Lightbulb,
  UserCircle,
  LogOut,
  Menu,
  X,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../components/UI';
import { API_ORIGIN } from '../api/client';

const NAV_BY_ROLE = {
  admin: [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Students', to: '/admin/students', icon: GraduationCap },
    { label: 'Instructors', to: '/admin/instructors', icon: Users },
    { label: 'Courses', to: '/admin/courses', icon: BookOpen },
    { label: 'Reports & Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Profile', to: '/profile', icon: UserCircle },
  ],
  instructor: [
    { label: 'Overview', to: '/instructor', icon: LayoutDashboard, end: true },
    { label: 'My Courses', to: '/instructor/courses', icon: BookOpen },
    { label: 'Learning Materials', to: '/instructor/materials', icon: FileText },
    { label: 'AI Question Studio', to: '/instructor/ai-questions', icon: Sparkles },
    { label: 'Assessments', to: '/instructor/assessments', icon: ClipboardCheck },
    { label: 'Analytics & Reports', to: '/instructor/analytics', icon: BarChart3 },
    { label: 'Profile', to: '/profile', icon: UserCircle },
  ],
  student: [
    { label: 'Dashboard', to: '/student', icon: LayoutDashboard, end: true },
    { label: 'My Courses', to: '/student/courses', icon: BookOpen },
    { label: 'Assessments', to: '/student/assessments', icon: ClipboardCheck },
    { label: 'My Results', to: '/student/results', icon: Trophy },
    { label: 'Recommendations', to: '/student/recommendations', icon: Lightbulb },
    { label: 'Analytics', to: '/student/analytics', icon: BarChart3 },
    { label: 'Profile', to: '/profile', icon: UserCircle },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img
            src="/edutrack-logo.jpg"
            alt="EduTrack logo"
            className="brand-mark"
            style={{ objectFit: 'cover', background: '#fff', padding: 2 }}
          />
          <div>
            <div className="brand-title">EduTrack</div>
            <div className="brand-sub">{user?.role} Portal</div>
          </div>
          <button
            className="menu-btn"
            style={{ marginLeft: 'auto', color: 'white', borderColor: 'rgba(255,255,255,0.2)' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Navigation</div>
          {navItems.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user?.avatarUrl ? (
            <img
              src={`${API_ORIGIN}${user.avatarUrl}`}
              alt={user?.name}
              className="avatar"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div className="avatar">{getInitials(user?.name)}</div>
          )}
          <div className="sidebar-user-meta">
            <div className="sidebar-user-name">{user?.name}</div>
            <div className="sidebar-user-role">{user?.role}</div>
          </div>
          <button
            className="btn btn-ghost btn-icon"
            style={{ color: '#cbd5e1' }}
            onClick={handleLogout}
            title="Log out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
              <Menu size={18} />
            </button>
            <h2 className="topbar-title">EduTrack Platform</h2>
          </div>

          <div className="topbar-actions">
            <span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>
              {user?.role}
            </span>
            <button className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={15} />
              Logout
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
