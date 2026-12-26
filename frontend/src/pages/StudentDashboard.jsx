
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import "../styles/student.css";

const StudentDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const currentUserId = user?._id || user?.id;

    const [stats, setStats] = useState({
        enrolledCourses: 0,
        availableAssessments: 0,
        completedAssessments: 0,
        averageScore: null,
        weakTopics: 0
    });
    const [loadingStats, setLoadingStats] = useState(true);

    useEffect(() => {
        const fetchStudentStats = async () => {
            try {
                const [coursesRes, assessmentsRes, analyticsRes] =
                    await Promise.allSettled([
                        API.get("/courses"),
                        API.get("/assessments/student"),
                        API.get("/assessments/student/analytics")
                    ]);

                let enrolledCourses = 0;
                if (coursesRes.status === "fulfilled") {
                    const allCourses = coursesRes.value.data.courses || [];
                    enrolledCourses = allCourses.filter((course) =>
                        (course.enrolledStudents || []).some((student) => {
                            const id =
                                typeof student === "string"
                                    ? student
                                    : student._id;
                            return currentUserId && String(id) === String(currentUserId);
                        })
                    ).length;
                }

                let availableAssessments = 0;
                let completedAssessments = 0;
                let averageScore = null;
                if (assessmentsRes.status === "fulfilled") {
                    const list = assessmentsRes.value.data.assessments || [];
                    availableAssessments = list.length;
                    const submitted = list.filter(
                        (a) => a.attemptStatus === "submitted"
                    );
                    completedAssessments = submitted.length;
                    const released = submitted.filter(
                        (a) => a.resultReleased && typeof a.percentage === "number"
                    );
                    if (released.length > 0) {
                        const sum = released.reduce((acc, a) => acc + a.percentage, 0);
                        averageScore = Number((sum / released.length).toFixed(1));
                    }
                }

                let weakTopics = 0;
                if (analyticsRes.status === "fulfilled") {
                    weakTopics = (analyticsRes.value.data.recommendations || []).length;
                }

                setStats({
                    enrolledCourses,
                    availableAssessments,
                    completedAssessments,
                    averageScore,
                    weakTopics
                });
            } finally {
                setLoadingStats(false);
            }
        };

        fetchStudentStats();
    }, [currentUserId]);

    return (
        <AppLayout
            breadcrumb="Student / Overview"
            title="Student Dashboard"
            subtitle="Welcome back! Continue your learning journey."
            actions={
                <button
                    type="button"
                    className="btn-primary-sm"
                    onClick={() => navigate("/student/courses")}
                >
                    Browse Courses
                </button>
            }
        >
                {/* Welcome Section */}
                <section className="dashboard-welcome">
                    <h2>Hello, {user?.name || "Student"}! 👋</h2>
                    <p>
                        Welcome to EduTrack. Learn, practice, and
                        track your academic progress.
                    </p>
                </section>

                {/* Live KPI Statistics */}
                <section className="dashboard-stats">
                    <div
                        className="stat-card"
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate("/student/courses")}
                    >
                        <h3>{loadingStats ? "–" : stats.enrolledCourses}</h3>
                        <p>Enrolled Courses</p>
                    </div>

                    <div
                        className="stat-card"
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate("/student/assessments")}
                    >
                        <h3>
                            {loadingStats
                                ? "–"
                                : `${stats.completedAssessments} / ${stats.availableAssessments}`}
                        </h3>
                        <p>Completed Assessments</p>
                    </div>

                    <div
                        className="stat-card"
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate("/student/analytics")}
                    >
                        <h3>
                            {loadingStats
                                ? "–"
                                : stats.averageScore !== null
                                    ? `${stats.averageScore}%`
                                    : "N/A"}
                        </h3>
                        <p>Average Score</p>
                    </div>

                    <div
                        className="stat-card"
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate("/student/analytics")}
                    >
                        <h3>{loadingStats ? "–" : stats.weakTopics}</h3>
                        <p>Topics to Revise (&lt;50%)</p>
                    </div>
                </section>

                {/* Dashboard Cards */}
                <section className="student-dashboard-cards">

                    <div
                        className="student-feature-card"
                        onClick={() => navigate("/student/courses")}
                    >
                        <div className="feature-icon">🎓</div>
                        <h3>Browse & Enroll Courses</h3>
                        <p>
                            Explore available courses and enroll to unlock
                            learning materials and assessments.
                        </p>
                        <button>Explore Courses →</button>
                    </div>

                    <div
                        className="student-feature-card"
                        onClick={() => navigate("/student/materials")}
                    >
                        <div className="feature-icon">📚</div>
                        <h3>Learning Materials</h3>
                        <p>
                            Access course-wise notes, PDFs, videos,
                            and other learning resources.
                        </p>
                        <button>View Materials →</button>
                    </div>

                    <div
                        className="student-feature-card"
                        onClick={() => navigate("/student/assessments")}
                    >
                        <div className="feature-icon">📝</div>
                        <h3>My Assessments</h3>
                        <p>
                            View available assessments, take tests,
                            and check your results.
                        </p>
                        <button>View Assessments →</button>
                    </div>

                    <div
                        className="student-feature-card"
                        onClick={() => navigate("/student/analytics")}
                    >
                        <div className="feature-icon">📊</div>
                        <h3>Performance Analytics</h3>
                        <p>
                            Track your performance, understand
                            your strengths, and improve weak topics.
                        </p>
                        <button>View Analytics →</button>
                    </div>

                </section>

                {/* Learning Message */}
                <section className="courses-section student-message">
                    <h2>Keep Learning!</h2>
                    <p className="helper-text">
                        Every assessment is an opportunity to improve.
                        Stay consistent and achieve your learning goals.
                    </p>
                </section>

        </AppLayout>
    );
};

export default StudentDashboard;
