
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
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }} className="no-print">
                    <button
                        type="button"
                        className="btn-primary-sm"
                        onClick={() => window.print()}
                    >
                        🖨 Print / Save PDF
                    </button>
                    <button
                        type="button"
                        className="btn-secondary-sm"
                        onClick={() => navigate("/student/assessments")}
                    >
                        ← Back to Assessments
                    </button>
                </div>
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
                    {result.violationCount > 0 && (
                        <> • Proctoring warnings: <strong>{result.violationCount} / 3</strong></>
                    )}
                    {result.autoSubmittedReason && (
                        <> • Auto-submitted ({result.autoSubmittedReason.replace(/_/g, " ")})</>
                    )}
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
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                    <span className="status-pill status-in_progress">
                                        {item.marksAwarded ?? 0} / {item.maxMarks ?? 1} marks
                                    </span>
                                    <span
                                        className={`status-pill ${
                                            item.isCorrect ? "status-approved" : "status-rejected"
                                        }`}
                                    >
                                        {item.type === "coding"
                                            ? `${item.passedTests}/${item.totalTests} tests`
                                            : item.isCorrect
                                                ? "Correct"
                                                : "Incorrect"}
                                    </span>
                                </div>
                            </div>
                            <p>
                                Type: {(item.type || "mcq").toUpperCase()} • Topic: {item.topic} • Difficulty: {item.difficulty}
                            </p>
                            {item.type === "coding" ? (
                                <>
                                    <p>
                                        <strong>Language:</strong> {item.language || "python"} •{" "}
                                        <strong>Passed Test Cases:</strong> {item.passedTests} / {item.totalTests}
                                    </p>
                                    {item.code && (
                                        <div>
                                            <p style={{ marginBottom: "6px" }}><strong>Your Submitted Code:</strong></p>
                                            <pre
                                                style={{
                                                    background: "#0f172a",
                                                    color: "#e2e8f0",
                                                    padding: "12px",
                                                    borderRadius: "10px",
                                                    fontSize: "12px",
                                                    overflowX: "auto",
                                                    margin: 0
                                                }}
                                            >
                                                {item.code}
                                            </pre>
                                        </div>
                                    )}
                                    <div>
                                        <p style={{ marginBottom: "6px", marginTop: "10px" }}><strong>Correct Code:</strong></p>
                                        {item.solutionCode ? (
                                            <pre
                                                style={{
                                                    background: "#064e3b",
                                                    color: "#ecfdf5",
                                                    padding: "12px",
                                                    borderRadius: "10px",
                                                    fontSize: "12px",
                                                    overflowX: "auto",
                                                    margin: 0
                                                }}
                                            >
                                                {item.solutionCode}
                                            </pre>
                                        ) : (
                                            <p className="helper-text" style={{ margin: 0 }}>
                                                No reference solution code was provided for this question.
                                            </p>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <>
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
                                </>
                            )}
                        </div>
                    ))}
                </section>
            )}
        </AppLayout>
    );
};

export default StudentResult;
