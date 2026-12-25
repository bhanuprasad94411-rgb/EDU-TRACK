
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";
import "../styles/student.css";

const StudentDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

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
