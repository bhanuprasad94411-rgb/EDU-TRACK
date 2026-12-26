import { useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import { TopicMasteryBarChart, PassRateDonutChart } from "../components/AnalyticsCharts";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/analytics.css";

const InstructorAnalytics = () => {
    const { user } = useAuth();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const res = await API.get("/courses");
                const list = (res.data.courses || []).filter((c) => {
                    const instId = typeof c.instructor === "object" ? c.instructor?._id : c.instructor;
                    return currentUserId && instId === currentUserId;
                });
                setCourses(list);
            } catch {
                // Keep empty filter list
            }
        };
        fetchCourses();
    }, [currentUserId]);

    useEffect(() => {
        const fetchAnalytics = async () => {
            setLoading(true);
            setError("");
            try {
                const query = selectedCourse ? `?courseId=${selectedCourse}` : "";
                const res = await API.get(`/assessments/instructor/analytics${query}`);
                setData(res.data);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load instructor analytics."
                );
            } finally {
                setLoading(false);
            }
        };
        fetchAnalytics();
    }, [selectedCourse]);

    const handleExportCSV = () => {
        const rows = data?.recentSubmissions || [];
        if (rows.length === 0) return;

        const headers = [
            "Student Name",
            "Email",
            "Assessment",
            "Score",
            "Total Marks",
            "Passing Marks",
            "Percentage",
            "Status",
            "Released",
            "Submitted At"
        ];

        const csvLines = [
            headers.join(","),
            ...rows.map((r) =>
                [
                    `"${String(r.studentName).replace(/"/g, '""')}"`,
                    `"${String(r.studentEmail).replace(/"/g, '""')}"`,
                    `"${String(r.assessmentTitle).replace(/"/g, '""')}"`,
                    r.score,
                    r.totalMarks,
                    r.passingMarks,
                    `${r.percentage}%`,
                    `"${r.status}"`,
                    r.resultReleased ? "Yes" : "No",
                    `"${new Date(r.submittedAt).toLocaleString()}"`
                ].join(",")
            )
        ];

        const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "edutrack-performance-report.csv";
        link.click();
        URL.revokeObjectURL(url);
    };

    const overview = data?.overview || {};
    const topics = data?.topicAnalytics || [];
    const assessments = data?.assessmentSummary || [];
    const submissions = data?.recentSubmissions || [];

    return (
        <AppLayout
            breadcrumb="Instructor / Analytics & Reports"
            title="Class Performance Analytics"
            subtitle="Monitor topic-wise student mastery, pass rates, and export submission reports."
            actions={
                <button
                    type="button"
                    className="btn-primary-sm"
                    disabled={submissions.length === 0}
                    onClick={handleExportCSV}
                >
                    Export CSV Report
                </button>
            }
        >
            <section className="courses-section">
                <div className="courses-heading" style={{ marginBottom: 0 }}>
                    <div>
                        <h2>Filter by Course</h2>
                        <p>View analytics across all your courses or focus on one.</p>
                    </div>
                    <select
                        value={selectedCourse}
                        onChange={(e) => setSelectedCourse(e.target.value)}
                        style={{
                            padding: "10px 14px",
                            borderRadius: 11,
                            border: "1px solid var(--et-border-strong)",
                            minWidth: 220
                        }}
                    >
                        <option value="">All My Courses</option>
                        {courses.map((c) => (
                            <option key={c._id} value={c._id}>
                                {c.title}
                            </option>
                        ))}
                    </select>
                </div>
            </section>

            {error && <p className="error-message">{error}</p>}

            {loading ? (
                <section className="courses-section">
                    <p className="helper-text">Loading class analytics...</p>
                </section>
            ) : (
                <>
                    <section className="dashboard-stats">
                        <div className="stat-card">
                            <h3>{overview.totalSubmissions ?? 0}</h3>
                            <p>Total Submissions</p>
                        </div>
                        <div className="stat-card">
                            <h3>{overview.averagePercentage ?? 0}%</h3>
                            <p>Average Score</p>
                        </div>
                        <div className="stat-card">
                            <h3>{overview.passRate ?? 0}%</h3>
                            <p>Pass Rate ({overview.passedCount ?? 0} / {overview.totalSubmissions ?? 0})</p>
                        </div>
                        <div className="stat-card">
                            <h3>{overview.totalAssessments ?? 0}</h3>
                            <p>Assessments</p>
                        </div>
                    </section>

                    {(topics.length > 0 || (overview.totalSubmissions ?? 0) > 0) && (
                        <section
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                                gap: "18px"
                            }}
                        >
                            {topics.length > 0 && (
                                <div className="courses-section" style={{ margin: 0 }}>
                                    <h2>Topic Mastery vs. 50% Pass Line</h2>
                                    <TopicMasteryBarChart topics={topics} />
                                </div>
                            )}
                            <div className="courses-section" style={{ margin: 0 }}>
                                <h2>Class Pass Rate</h2>
                                <PassRateDonutChart
                                    passed={overview.passedCount ?? 0}
                                    total={overview.totalSubmissions ?? 0}
                                />
                            </div>
                        </section>
                    )}

                    <section className="courses-section">
                        <h2>Topic-wise Class Performance</h2>
                        {topics.length === 0 ? (
                            <p className="helper-text">No submitted answers recorded yet.</p>
                        ) : (
                            topics.map((t) => (
                                <div className="course-card" key={t.topic}>
                                    <div className="courses-heading" style={{ marginBottom: 4 }}>
                                        <h3>{t.topic}</h3>
                                        <span
                                            className={`status-pill ${
                                                t.percentage >= 75
                                                    ? "status-approved"
                                                    : t.percentage >= 50
                                                        ? "status-in_progress"
                                                        : "status-rejected"
                                            }`}
                                        >
                                            {t.percentage}%
                                        </span>
                                    </div>
                                    <p>
                                        Correct: {t.correct} / {t.attempted} attempted answers
                                    </p>
                                    <div className="et-progress-track">
                                        <div
                                            className={`et-progress-fill ${
                                                t.percentage >= 75
                                                    ? "good"
                                                    : t.percentage >= 50
                                                        ? "mid"
                                                        : "weak"
                                            }`}
                                            style={{ width: `${Math.min(100, Math.max(0, t.percentage))}%` }}
                                        />
                                    </div>
                                </div>
                            ))
                        )}
                    </section>

                    <section className="courses-section">
                        <h2>Assessment Summary</h2>
                        {assessments.length === 0 ? (
                            <p className="helper-text">No completed assessment submissions yet.</p>
                        ) : (
                            <div className="admin-table-container">
                                <table className="admin-users-table">
                                    <thead>
                                        <tr>
                                            <th>Assessment</th>
                                            <th>Submissions</th>
                                            <th>Avg Score</th>
                                            <th>Passed</th>
                                            <th>Needs Improvement</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {assessments.map((a) => (
                                            <tr key={a.assessmentId}>
                                                <td><strong>{a.title}</strong></td>
                                                <td>{a.submissions}</td>
                                                <td>{a.averagePercentage}%</td>
                                                <td>{a.passed}</td>
                                                <td>{a.failed}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="courses-section">
                        <h2>Recent Student Submissions</h2>
                        {submissions.length === 0 ? (
                            <p className="helper-text">No submissions yet.</p>
                        ) : (
                            <div className="admin-table-container">
                                <table className="admin-users-table">
                                    <thead>
                                        <tr>
                                            <th>Student</th>
                                            <th>Assessment</th>
                                            <th>Score</th>
                                            <th>Status</th>
                                            <th>Released</th>
                                            <th>Submitted At</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {submissions.map((s) => (
                                            <tr key={s._id}>
                                                <td>
                                                    <strong>{s.studentName}</strong>
                                                    <div className="helper-text" style={{ fontSize: 11.5 }}>{s.studentEmail}</div>
                                                </td>
                                                <td>{s.assessmentTitle}</td>
                                                <td>{s.score} / {s.totalMarks} ({s.percentage}%)</td>
                                                <td>
                                                    <span
                                                        className={`status-pill ${
                                                            s.status === "Passed" ? "status-approved" : "status-rejected"
                                                        }`}
                                                    >
                                                        {s.status}
                                                    </span>
                                                </td>
                                                <td>{s.resultReleased ? "Yes" : "No"}</td>
                                                <td>{new Date(s.submittedAt).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            )}
        </AppLayout>
    );
};

export default InstructorAnalytics;
