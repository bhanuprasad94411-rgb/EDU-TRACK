import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../pages/Dashboard.css";

const NAV_BY_ROLE = {
    student: [
        { path: "/student", label: "Overview", icon: "⌂", exact: true },
        { path: "/student/courses", label: "Browse Courses", icon: "⊞" },
        { path: "/student/materials", label: "Learning Materials", icon: "▤" },
        { path: "/student/assessments", label: "My Assessments", icon: "✎" },
        { path: "/student/analytics", label: "Analytics", icon: "◔" }
    ],
    instructor: [
        { path: "/instructor", label: "Overview", icon: "⌂", exact: true },
        { path: "/instructor/materials", label: "Learning Materials", icon: "▤" },
        { path: "/instructor/questions", label: "Question Bank", icon: "◈" },
        { path: "/instructor/ai-generator", label: "AI Generator", icon: "✦" },
        { path: "/instructor/assessments", label: "Assessments", icon: "✎" }
    ],
    admin: [
        { path: "/admin", label: "Platform Overview", icon: "⌂", exact: true },
        { path: "/admin#users", label: "User Management", icon: "☺", hash: "#users" }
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
            <aside className="et-sidebar">
                <div className="et-brand" onClick={() => navigate(`/${role}`)}>
                    <span className="et-brand-mark">E</span>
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
                            <span>{item.label}</span>
                        </button>
                    ))}
                </nav>

                <div className="et-sidebar-footer">
                    <div className="et-user-chip">
                        <span className="et-user-avatar">{getInitials(user?.name)}</span>
                        <div className="et-user-meta">
                            <strong>{user?.name || "User"}</strong>
                            <span>{user?.email || role}</span>
                        </div>
                    </div>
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
        </div>
    );
};

export default AppLayout;
