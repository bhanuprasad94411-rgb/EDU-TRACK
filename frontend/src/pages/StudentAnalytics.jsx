
import { useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import { TopicMasteryBarChart } from "../components/AnalyticsCharts";
import API from "../services/api";
import "../styles/analytics.css";

const StudentAnalytics = () => {
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchAnalytics = async () => {
            try {
                const response = await API.get(
                    "/assessments/student/analytics"
                );

                setAnalytics(response.data);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load student analytics."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchAnalytics();
    }, []);

    if (loading) {
        return (
            <AppLayout breadcrumb="Student / Analytics" title="My Performance Analytics">
                <div className="courses-section">
                    <p className="helper-text">Loading performance analytics...</p>
                </div>
            </AppLayout>
        );
    }

    if (error) {
        return (
            <AppLayout breadcrumb="Student / Analytics" title="My Performance Analytics">
                <div className="courses-section">
                    <p className="error-message">{error}</p>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout
            breadcrumb="Student / Analytics"
            title="My Performance Analytics"
            subtitle="Track topic-wise mastery and focus on areas needing improvement."
        >
            <section className="dashboard-stats">
                <div className="stat-card">
                    <h3>{analytics.totalAssessments || 0}</h3>
                    <p>Completed Assessments</p>
                </div>
                <div className="stat-card">
                    <h3>{analytics.topicAnalytics.length}</h3>
                    <p>Topics Tracked</p>
                </div>
                <div className="stat-card">
                    <h3>{analytics.recommendations.length}</h3>
                    <p>Topics to Revise</p>
                </div>
            </section>

            <section className="courses-section">
                <h2>Topic-wise Performance</h2>

                {analytics.topicAnalytics.length > 0 && (
                    <div style={{ marginBottom: "20px" }}>
                        <TopicMasteryBarChart topics={analytics.topicAnalytics} />
                    </div>
                )}

                {analytics.topicAnalytics.length === 0 ? (
                    <p className="helper-text">No released assessment data available yet.</p>
                ) : (
                    analytics.topicAnalytics.map((item) => (
                        <div className="course-card" key={item.topic}>
                            <div className="courses-heading" style={{ marginBottom: 4 }}>
                                <h3>{item.topic}</h3>
                                <span
                                    className={`status-pill ${
                                        item.percentage >= 75
                                            ? "status-approved"
                                            : item.percentage >= 50
                                                ? "status-in_progress"
                                                : "status-rejected"
                                    }`}
                                >
                                    {item.percentage}%
                                </span>
                            </div>

                            <p>
                                Correct: {item.correct} • Attempted: {item.attempted} • Total Questions: {item.totalQuestions}
                            </p>

                            <div className="et-progress-track">
                                <div
                                    className={`et-progress-fill ${
                                        item.percentage >= 75
                                            ? "good"
                                            : item.percentage >= 50
                                                ? "mid"
                                                : "weak"
                                    }`}
                                    style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }}
                                />
                            </div>
                        </div>
                    ))
                )}
            </section>

            <section className="courses-section">
                <h2>Personalized Recommendations</h2>

                {analytics.recommendations.length === 0 ? (
                    <p className="success-message">
                        Great work! No weak topics identified.
                    </p>
                ) : (
                    <div className="course-grid">
                        {analytics.recommendations.map((item) => (
                            <div className="recommendation-card" key={item.topic}>
                                <h3>{item.topic}</h3>
                                <p>{item.message}</p>
                                {item.recommendedMaterials && item.recommendedMaterials.length > 0 && (
                                    <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "6px" }}>
                                        <strong style={{ fontSize: "12px" }}>Recommended Materials:</strong>
                                        {item.recommendedMaterials.map((mat) => (
                                            <a
                                                key={mat._id}
                                                href={mat.resourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{ fontSize: "13px", fontWeight: 600 }}
                                            >
                                                [{mat.type}] {mat.title} ↗
                                            </a>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </AppLayout>
    );
};

export default StudentAnalytics;
