
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import "../styles/analytics.css";

const StudentResult = () => {
    const { assessmentId } = useParams();
    const navigate = useNavigate();

    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchResult = async () => {
            try {
                const response = await API.get(
                    `/assessments/${assessmentId}/result`
                );

                setResult(response.data.result);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load result."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchResult();
    }, [assessmentId]);

    if (loading) {
        return (
            <AppLayout breadcrumb="Student / Assessment Result" title="Assessment Result">
                <div className="courses-section">
                    <p className="helper-text">Loading result...</p>
                </div>
            </AppLayout>
        );
    }

    if (error) {
        return (
            <AppLayout
                breadcrumb="Student / Assessment Result"
                title="Result Not Available"
                actions={
                    <button
                        type="button"
                        className="btn-secondary-sm"
                        onClick={() => navigate("/student/assessments")}
                    >
                        ← Back to Assessments
                    </button>
                }
            >
                <div className="courses-section">
                    <p className="error-message">{error}</p>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout
            breadcrumb="Student / Assessment Result"
            title="Assessment Result"
            subtitle={result.assessmentTitle}
            actions={
                <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => navigate("/student/assessments")}
                >
                    ← Back to Assessments
                </button>
            }
        >
            <section className="dashboard-stats">
                <div className="stat-card">
                    <h3>{result.score} / {result.totalMarks}</h3>
                    <p>Score</p>
                </div>
                <div className="stat-card">
                    <h3>{result.percentage}%</h3>
                    <p>Percentage</p>
                </div>
                <div className="stat-card">
                    <h3>{result.passingMarks ?? Math.ceil((result.totalMarks || 0) * 0.5)} / {result.totalMarks}</h3>
                    <p>Passing Marks</p>
                </div>
                <div className="stat-card">
                    <h3>{result.status}</h3>
                    <p>Result Status</p>
                </div>
            </section>

            <section className="courses-section">
                <h2>Submission Details</h2>
                <p className="helper-text">
                    Submitted at: {new Date(result.submittedAt).toLocaleString()}
                </p>
                <div className="et-progress-track">
                    <div
                        className={`et-progress-fill ${
                            result.percentage >= 75
                                ? "good"
                                : result.percentage >= 50
                                    ? "mid"
                                    : "weak"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, result.percentage))}%` }}
                    />
                </div>
            </section>

            {Array.isArray(result.questionReview) && result.questionReview.length > 0 && (
                <section className="courses-section">
                    <h2>Question Review (Answers &amp; Explanations)</h2>
                    {result.questionReview.map((item) => (
                        <div className="course-card" key={item.questionId || item.number}>
                            <div className="courses-heading" style={{ marginBottom: 4 }}>
                                <h3>
                                    {item.number}. {item.questionText}
                                </h3>
                                <span
                                    className={`status-pill ${
                                        item.isCorrect ? "status-approved" : "status-rejected"
                                    }`}
                                >
                                    {item.isCorrect ? "Correct" : "Incorrect"}
                                </span>
                            </div>
                            <p>
                                Topic: {item.topic} • Difficulty: {item.difficulty}
                            </p>
                            <p>
                                <strong>Your Answer:</strong>{" "}
                                {item.selectedOption !== null
                                    ? item.options[item.selectedOption]
                                    : "Not answered"}
                            </p>
                            <p>
                                <strong>Correct Answer:</strong>{" "}
                                {item.options[item.correctAnswer]}
                            </p>
                            {item.explanation && (
                                <p>
                                    <strong>Explanation:</strong> {item.explanation}
                                </p>
                            )}
                        </div>
                    ))}
                </section>
            )}
        </AppLayout>
    );
};

export default StudentResult;
