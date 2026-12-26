
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import "../styles/admin.css";

const AdminDashboard = () => {
    const { logout } = useAuth();

    const [statistics, setStatistics] = useState(null);
    const [users, setUsers] = useState([]);
    const [courses, setCourses] = useState([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedRole, setSelectedRole] = useState("all");
    const [courseSearch, setCourseSearch] = useState("");

    const [loading, setLoading] = useState(true);
    const [updatingUser, setUpdatingUser] = useState("");
    const [updatingCourse, setUpdatingCourse] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const fetchAdminData = async () => {
            try {
                const [dashboardResponse, usersResponse, coursesResponse] =
                    await Promise.all([
                        API.get("/admin/dashboard"),
                        API.get("/admin/users"),
                        API.get("/admin/courses")
                    ]);

                setStatistics(dashboardResponse.data.statistics);
                setUsers(usersResponse.data.users || []);
                setCourses(coursesResponse.data.courses || []);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load admin dashboard."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchAdminData();
    }, []);

    const handleToggleCourseStatus = async (courseId, nextStatus) => {
        setError("");
        setMessage("");
        setUpdatingCourse(courseId);

        try {
            const response = await API.patch(
                `/admin/courses/${courseId}/status`,
                { isActive: nextStatus }
            );
            setCourses((prev) =>
                prev.map((c) =>
                    c._id === courseId ? { ...c, isActive: response.data.course.isActive } : c
                )
            );
            setMessage(response.data.message || "Course status updated!");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update course status."
            );
        } finally {
            setUpdatingCourse("");
        }
    };

    const handleRoleChange = async (userId, newRole) => {
        setError("");
        setMessage("");
        setUpdatingUser(userId);

        try {
            const response = await API.patch(
                `/admin/users/${userId}/role`,
                { role: newRole }
            );

            setUsers((currentUsers) =>
                currentUsers.map((item) =>
                    item._id === userId
                        ? {
                            ...item,
                            role: response.data.user.role
                        }
                        : item
                )
            );

            try {
                const statsResponse = await API.get("/admin/dashboard");
                setStatistics(statsResponse.data.statistics);
            } catch {
                // Keep existing stats if refresh fails
            }

            setMessage("User role updated successfully!");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update user role."
            );
        } finally {
            setUpdatingUser("");
        }
    };

    const filteredUsers = useMemo(() => {
        return users.filter((item) => {
            const search = searchTerm.toLowerCase();

            const matchesSearch =
                (item.name || "").toLowerCase().includes(search) ||
                (item.email || "").toLowerCase().includes(search);

            const matchesRole =
                selectedRole === "all" ||
                item.role === selectedRole;

            return matchesSearch && matchesRole;
        });
    }, [users, searchTerm, selectedRole]);

    const statCards = [
        {
            title: "Total Users",
            value: statistics?.totalUsers ?? 0,
            icon: "👥",
            description: "Registered platform users"
        },
        {
            title: "Total Students",
            value: statistics?.totalStudents ?? 0,
            icon: "🎓",
            description: "Active student accounts"
        },
        {
            title: "Total Instructors",
            value: statistics?.totalInstructors ?? 0,
            icon: "👨‍🏫",
            description: "Registered instructors"
        },
        {
            title: "Total Courses",
            value: statistics?.totalCourses ?? 0,
            icon: "📚",
            description: "Courses on the platform"
        },
        {
            title: "Total Assessments",
            value: statistics?.totalAssessments ?? 0,
            icon: "📝",
            description: "Created assessments"
        }
    ];

    if (loading) {
        return (
            <AppLayout
                breadcrumb="Admin / Platform Overview"
                title="Admin Dashboard"
                subtitle="Monitor platform activity and manage registered users."
            >
                <div className="courses-section">
                    <p className="helper-text">Loading admin dashboard...</p>
                </div>
            </AppLayout>
        );
    }

    if (error && !statistics) {
        return (
            <AppLayout
                breadcrumb="Admin / Platform Overview"
                title="Admin Dashboard"
            >
                <div className="courses-section">
                    <p className="error-message">{error}</p>
                    <div className="card-actions-row">
                        <button type="button" className="btn-secondary-sm" onClick={logout}>
                            Logout
                        </button>
                    </div>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout
            breadcrumb="EduTrack / Administration"
            title="Admin Dashboard"
            subtitle="Monitor platform activity and manage registered users."
        >
                {error && (
                    <div className="admin-alert-error">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="admin-alert-success">
                        {message}
                    </div>
                )}

                {/* Statistics */}
                <section className="admin-section" id="overview">
                    <div className="admin-section-heading">
                        <div>
                            <h2>Platform Overview</h2>
                            <p>Summary of your EduTrack platform.</p>
                        </div>
                    </div>

                    <div className="admin-stats-grid">
                        {statCards.map((card) => (
                            <div
                                className="admin-stat-card"
                                key={card.title}
                            >
                                <div className="admin-stat-top">
                                    <span>{card.title}</span>
                                    <span className="admin-stat-icon">
                                        {card.icon}
                                    </span>
                                </div>

                                <h3>{card.value}</h3>
                                <p>{card.description}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* User Management */}
                <section className="admin-section" id="users">
                    <div className="admin-section-heading">
                        <div>
                            <h2>User Management</h2>
                            <p>
                                Search users and manage their platform roles.
                            </p>
                        </div>

                        <span className="admin-user-count">
                            {filteredUsers.length} Users
                        </span>
                    </div>

                    {/* Search and Filters */}
                    <div className="admin-filters">
                        <input
                            type="search"
                            placeholder="Search by name or email..."
                            value={searchTerm}
                            onChange={(e) =>
                                setSearchTerm(e.target.value)
                            }
                        />

                        <select
                            value={selectedRole}
                            onChange={(e) =>
                                setSelectedRole(e.target.value)
                            }
                        >
                            <option value="all">All Roles</option>
                            <option value="admin">Admin</option>
                            <option value="instructor">Instructor</option>
                            <option value="student">Student</option>
                        </select>
                    </div>

                    {/* Users Table */}
                    <div className="admin-table-container">
                        <table className="admin-users-table">
                            <thead>
                                <tr>
                                    <th>User</th>
                                    <th>Email Address</th>
                                    <th>Current Role</th>
                                    <th>Manage Role</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredUsers.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan="4"
                                            className="admin-empty"
                                        >
                                            No matching users found.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredUsers.map((item) => (
                                        <tr key={item._id}>
                                            <td>
                                                <div className="admin-user-cell">
                                                    <span className="admin-user-avatar">
                                                        {(item.name || "U")
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </span>

                                                    <strong>
                                                        {item.name}
                                                    </strong>
                                                </div>
                                            </td>

                                            <td>{item.email}</td>

                                            <td>
                                                <span
                                                    className={`admin-role-badge admin-role-${item.role}`}
                                                >
                                                    {item.role}
                                                </span>
                                            </td>

                                            <td>
                                                {item.role === "admin" ? (
                                                    <span className="admin-protected-label">
                                                        Protected
                                                    </span>
                                                ) : (
                                                    <select
                                                        value={item.role}
                                                        disabled={
                                                            updatingUser === item._id
                                                        }
                                                        onChange={(e) =>
                                                            handleRoleChange(
                                                                item._id,
                                                                e.target.value
                                                            )
                                                        }
                                                    >
                                                        <option value="student">
                                                            Student
                                                        </option>
                                                        <option value="instructor">
                                                            Instructor
                                                        </option>
                                                    </select>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <p className="admin-table-footer">
                        Showing {filteredUsers.length} of {users.length} registered users
                    </p>
                </section>

                {/* Course Management */}
                <section className="admin-section" id="courses">
                    <div className="admin-section-heading">
                        <div>
                            <h2>Course Management</h2>
                            <p>View all platform courses, instructors, enrollments, and active status.</p>
                        </div>
                        <span className="admin-user-count">
                            {courses.length} Courses
                        </span>
                    </div>

                    <div className="admin-filters">
                        <input
                            type="search"
                            placeholder="Search courses by title, category, or instructor..."
                            value={courseSearch}
                            onChange={(e) => setCourseSearch(e.target.value)}
                        />
                    </div>

                    <div className="admin-table-container">
                        <table className="admin-users-table">
                            <thead>
                                <tr>
                                    <th>Course</th>
                                    <th>Instructor</th>
                                    <th>Enrolled</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {courses
                                    .filter((c) => {
                                        const q = courseSearch.trim().toLowerCase();
                                        if (!q) return true;
                                        return (
                                            (c.title || "").toLowerCase().includes(q) ||
                                            (c.category || "").toLowerCase().includes(q) ||
                                            (c.instructor?.name || "").toLowerCase().includes(q)
                                        );
                                    })
                                    .map((course) => (
                                        <tr key={course._id}>
                                            <td>
                                                <strong>{course.title}</strong>
                                                <div className="helper-text" style={{ fontSize: 11.5 }}>
                                                    {course.category} • {course.level}
                                                </div>
                                            </td>
                                            <td>{course.instructor?.name || "-"}</td>
                                            <td>
                                                {course.enrolledCount} enrolled
                                                {course.pendingCount > 0 && ` • ${course.pendingCount} pending`}
                                            </td>
                                            <td>
                                                <span
                                                    className={`status-pill ${
                                                        course.isActive ? "status-approved" : "status-rejected"
                                                    }`}
                                                >
                                                    {course.isActive ? "Active" : "Inactive"}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={course.isActive ? "btn-danger-sm" : "btn-primary-sm"}
                                                    disabled={updatingCourse === course._id}
                                                    onClick={() =>
                                                        handleToggleCourseStatus(
                                                            course._id,
                                                            !course.isActive
                                                        )
                                                    }
                                                >
                                                    {course.isActive ? "Deactivate" : "Activate"}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                </section>

        </AppLayout>
    );
};

export default AdminDashboard;
