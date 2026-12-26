
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import "../styles/assessments.css";

const StudentAssessments = () => {
    const [assessments, setAssessments] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchAssessments = async () => {
            try {
                const response = await API.get("/assessments/student");
                setAssessments(response.data.assessments || []);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load assessments."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchAssessments();
    }, []);

    const getStatusLabel = (assessment) => {
        if (assessment.attemptStatus === "submitted") {
            return assessment.resultReleased ? "Result Released" : "Submitted (Pending Release)";
        }
        if (assessment.attemptStatus === "in_progress") return "In Progress";
        if (assessment.attemptStatus === "expired") return "Time Expired";
        return "Not Started";
    };

    const getStatusClass = (assessment) => {
        if (assessment.attemptStatus === "submitted") {
            return assessment.resultReleased ? "status-approved" : "status-pending";
        }
        if (assessment.attemptStatus === "in_progress") return "status-in_progress";
        if (assessment.attemptStatus === "expired") return "status-rejected";
        return "status-not_started";
    };

    const filteredAssessments = assessments.filter((assessment) => {
        const status = assessment.attemptStatus || "not_started";
        const matchesStatus = statusFilter === "all" || status === statusFilter;
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch =
            !query ||
            (assessment.title || "").toLowerCase().includes(query) ||
            (assessment.description || "").toLowerCase().includes(query) ||
            (assessment.course?.title || "").toLowerCase().includes(query);
        return matchesStatus && matchesSearch;
    });

    return (
        <AppLayout
            breadcrumb="Student / My Assessments"
            title="My Assessments"
            subtitle="Track attempt status, resume active tests, and view released results."
        >

            <section className="courses-section">
                <div className="courses-heading">
                    <div>
                        <h2>Available Assessments ({filteredAssessments.length})</h2>
                        <p>Filter by status or search by title or course.</p>
                    </div>
                </div>

                {!loading && assessments.length > 0 && (
                    <>
                        <div className="admin-filters" style={{ marginBottom: "12px" }}>
                            <input
                                type="text"
                                placeholder="Search assessments by title or course..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        <div className="filter-pills-row">
                            {[
                                { key: "all", label: "All" },
                                { key: "not_started", label: "Not Started" },
                                { key: "in_progress", label: "In Progress" },
                                { key: "submitted", label: "Submitted" }
                            ].map((item) => (
                                <button
                                    key={item.key}
                                    type="button"
                                    className={`filter-pill ${statusFilter === item.key ? "active" : ""}`}
                                    onClick={() => setStatusFilter(item.key)}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </>
                )}

                {loading && <p>Loading assessments...</p>}

                {error && <p className="error-message">{error}</p>}

                {!loading && !error && assessments.length === 0 && (
                    <p>No published assessments available.</p>
                )}

                {!loading && !error && assessments.length > 0 && filteredAssessments.length === 0 && (
                    <p className="helper-text">No assessments match your search or filter.</p>
                )}

                {!loading && filteredAssessments.map((assessment) => (
                    <div className="course-card" key={assessment._id}>
                        <h3>{assessment.title}</h3>
                        <p>{assessment.description}</p>
                        <p>
                            Duration: {assessment.duration} minutes
                        </p>
                        <p>
                            Total Marks: {assessment.totalMarks}
                        </p>
                        <p>
                            Course: {assessment.course?.title || "Course"}
                        </p>
                        <p>
                            Status:{" "}
                            <span className={`status-pill ${getStatusClass(assessment)}`}>
                                {getStatusLabel(assessment)}
                            </span>
                        </p>
                        {assessment.resultReleased && assessment.score !== undefined && (
                            <p>
                                <strong>Score:</strong> {assessment.score} /{" "}
                                {assessment.totalMarks} ({assessment.percentage}%)
                            </p>
                        )}
                        <div className="card-actions-row">
                            {(!assessment.attemptStatus ||
                                assessment.attemptStatus === "not_started" ||
                                assessment.attemptStatus === "in_progress") && (
                                <button
                                    type="button"
                                    className="btn-primary-sm"
                                    onClick={() =>
                                        navigate(`/student/assessments/${assessment._id}/start`)
                                    }
                                >
                                    {assessment.attemptStatus === "in_progress"
                                        ? "Resume Test"
                                        : "Start Test"}
                                </button>
                            )}

                            {assessment.attemptStatus === "submitted" &&
                                assessment.resultReleased && (
                                    <button
                                        type="button"
                                        className="btn-primary-sm"
                                        onClick={() =>
                                            navigate(`/student/assessments/${assessment._id}/result`)
                                        }
                                    >
                                        View Result
                                    </button>
                                )}

                            {assessment.attemptStatus === "submitted" &&
                                !assessment.resultReleased && (
                                    <span className="helper-text">
                                        Waiting for instructor to release results
                                    </span>
                                )}
                        </div>

                    </div>
                ))}
            </section>
        </AppLayout>
    );
};

export default StudentAssessments;
