import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import API from "../services/api";
import eduTrackLogo from "../assets/edutrack-logo.jpg";
import "../styles/common.css";
import "../styles/layout.css";

const NAV_BY_ROLE = {
    student: [
        { path: "/student", label: "Overview", mobileLabel: "Home", icon: "⌂", exact: true },
        { path: "/student/courses", label: "Browse Courses", mobileLabel: "Courses", icon: "⊞" },
        { path: "/student/materials", label: "Learning Materials", mobileLabel: "Materials", icon: "▤" },
        { path: "/student/assessments", label: "My Assessments", mobileLabel: "Tests", icon: "✎" },
        { path: "/student/analytics", label: "Analytics", mobileLabel: "Stats", icon: "◔" }
    ],
    instructor: [
        { path: "/instructor", label: "Overview", mobileLabel: "Home", icon: "⌂", exact: true },
        { path: "/instructor/students", label: "Students", mobileLabel: "Students", icon: "☺" },
        { path: "/instructor/materials", label: "Learning Materials", mobileLabel: "Materials", icon: "▤" },
        { path: "/instructor/questions", label: "Question Bank", mobileLabel: "Questions", icon: "◈" },
        { path: "/instructor/ai-generator", label: "AI Generator", mobileLabel: "AI Gen", icon: "✦" },
        { path: "/instructor/assessments", label: "Assessments", mobileLabel: "Tests", icon: "✎" },
        { path: "/instructor/analytics", label: "Analytics", mobileLabel: "Stats", icon: "◔" }
    ],
    admin: [
        { path: "/admin", label: "Platform Overview", mobileLabel: "Overview", icon: "⌂", exact: true },
        { path: "/admin#users", label: "User Management", mobileLabel: "Users", icon: "☺", hash: "#users" },
        { path: "/admin#courses", label: "Course Management", mobileLabel: "Courses", icon: "⊞", hash: "#courses" }
    ]
};

const ROLE_LABELS = {
    student: "Student Portal",
    instructor: "Instructor Studio",
    admin: "Admin Console"
};

const getInitials = (name = "U") =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("") || "U";

const AppLayout = ({ title, subtitle, breadcrumb, actions, children }) => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const role = user?.role || "student";
    const navItems = NAV_BY_ROLE[role] || NAV_BY_ROLE.student;
    const [pendingCount, setPendingCount] = useState(0);

    useEffect(() => {
        if (role !== "instructor") return;
        let active = true;
        const fetchPendingCount = async () => {
            try {
                const res = await API.get("/courses/enrollment-requests");
                if (!active) return;
                setPendingCount(res.data.count ?? (res.data.requests || []).length);
            } catch {
                // Keep silent in layout shell
            }
        };
        fetchPendingCount();
        return () => {
            active = false;
        };
    }, [role, location.pathname]);

    const isItemActive = (item) => {
        if (item.hash) {
            return location.pathname === "/admin" && location.hash === item.hash;
        }
        if (item.exact) {
            return location.pathname === item.path && !location.hash;
        }
        return (
            location.pathname === item.path ||
            location.pathname.startsWith(`${item.path}/`)
        );
    };

    const handleNavClick = (item) => {
        if (item.hash) {
            if (location.pathname !== "/admin") {
                navigate("/admin");
            }
            const target = document.getElementById(item.hash.slice(1));
            if (target) {
                target.scrollIntoView({ behavior: "smooth" });
            } else {
                navigate(item.path);
            }
            return;
        }
        navigate(item.path);
    };

    return (
        <div className="et-shell">
            {/* Mobile-only compact top bar (Option A) */}
            <header className="et-mobile-topbar">
                <div className="et-mobile-brand" onClick={() => navigate(`/${role}`)}>
                    <span className="et-mobile-logo-wrap">
                        <img
                            src={eduTrackLogo}
                            alt="EduTrack logo"
                            className="et-brand-logo"
                        />
                    </span>
                    <strong>EduTrack</strong>
                </div>
                <div className="et-mobile-actions">
                    <button
                        type="button"
                        className="et-mobile-avatar"
                        title="Open Profile"
                        onClick={() => navigate("/profile")}
                        aria-label="Open Profile"
                    >
                        {user?.avatarUrl ? (
                            <img src={user.avatarUrl} alt={user?.name || "Profile"} />
                        ) : (
                            getInitials(user?.name)
                        )}
                    </button>
                    <button
                        type="button"
                        className="et-mobile-logout"
                        onClick={logout}
                        aria-label="Logout"
                    >
                        Logout
                    </button>
                </div>
            </header>

            {/* Desktop sidebar (unchanged on > 820px) */}
            <aside className="et-sidebar">
                <div className="et-brand" onClick={() => navigate(`/${role}`)}>
                    <span className="et-brand-mark et-brand-logo-wrap">
                        <img
                            src={eduTrackLogo}
                            alt="EduTrack logo"
                            className="et-brand-logo"
                        />
                    </span>
                    <div>
                        <div className="et-brand-name">EduTrack</div>
                        <div className="et-brand-sub">{ROLE_LABELS[role]}</div>
                    </div>
                </div>

                <nav className="et-nav" aria-label="Main navigation">
                    {navItems.map((item) => (
                        <button
                            key={item.path}
                            type="button"
                            className={`et-nav-item ${isItemActive(item) ? "active" : ""}`}
                            onClick={() => handleNavClick(item)}
                        >
                            <span className="et-nav-icon" aria-hidden="true">{item.icon}</span>
                            <span style={{ flex: 1, textAlign: "left" }}>{item.label}</span>
                            {role === "instructor" &&
                                item.path === "/instructor/students" &&
                                pendingCount > 0 && (
                                    <span
                                        style={{
                                            padding: "2px 7px",
                                            borderRadius: "999px",
                                            background: "#fbbf24",
                                            color: "#451a03",
                                            fontSize: "11px",
                                            fontWeight: 800,
                                            lineHeight: 1.3
                                        }}
                                        title={`${pendingCount} pending enrollment request${pendingCount === 1 ? "" : "s"}`}
                                    >
                                        {pendingCount}
                                    </span>
                                )}
                        </button>
                    ))}
                </nav>

                <div className="et-sidebar-footer">
                    <button
                        type="button"
                        className={`et-user-chip ${location.pathname === "/profile" ? "active" : ""}`}
                        onClick={() => navigate("/profile")}
                        title="Open Profile"
                    >
                        <span className="et-user-avatar">
                            {user?.avatarUrl ? (
                                <img src={user.avatarUrl} alt={user?.name || "Profile"} />
                            ) : (
                                getInitials(user?.name)
                            )}
                        </span>
                        <div className="et-user-meta">
                            <strong>{user?.name || "User"}</strong>
                            <span>{user?.email || role}</span>
                        </div>
                    </button>
                    <button type="button" className="et-logout-btn" onClick={logout}>
                        Logout
                    </button>
                </div>
            </aside>

            <main className="et-main">
                <header className="et-topbar">
                    <div className="et-topbar-text">
                        {breadcrumb && <p className="et-breadcrumb">{breadcrumb}</p>}
                        {title && <h1 className="et-page-title">{title}</h1>}
                        {subtitle && <p className="et-page-subtitle">{subtitle}</p>}
                    </div>
                    <div className="et-topbar-right">
                        {actions}
                        <span className="et-role-pill">{role}</span>
                    </div>
                </header>

                <div className="et-content">{children}</div>
            </main>

            {/* Mobile-only sticky bottom tab bar (Option A) */}
            <nav className="et-bottom-nav" aria-label="Mobile navigation">
                {navItems.map((item) => (
                    <button
                        key={item.path}
                        type="button"
                        className={`et-bottom-tab ${isItemActive(item) ? "active" : ""}`}
                        onClick={() => handleNavClick(item)}
                    >
                        <span className="et-bottom-icon" aria-hidden="true">
                            {item.icon}
                        </span>
                        <span className="et-bottom-label">
                            {item.mobileLabel || item.label}
                        </span>
                    </button>
                ))}
            </nav>
        </div>
    );
};

export default AppLayout;
