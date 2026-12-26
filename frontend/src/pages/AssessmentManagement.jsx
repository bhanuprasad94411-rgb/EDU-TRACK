
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/assessments.css";

const AssessmentManagement = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [questions, setQuestions] = useState([]);
    const [questionCounts, setQuestionCounts] = useState({
        approved: 0,
        pending: 0,
        rejected: 0
    });
    const [assessments, setAssessments] = useState([]);
    const [submissionsData, setSubmissionsData] = useState(null);
    const [loadingSubmissions, setLoadingSubmissions] = useState(false);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [assessmentData, setAssessmentData] = useState({
        title: "",
        description: "",
        duration: 10,
        passingMarks: "",
        selectedQuestions: []
    });
    const [assessmentSearch, setAssessmentSearch] = useState("");

    useEffect(() => {
        const fetchCourses = async () => {
            try {
                const response = await API.get("/courses");
                const allCourses = response.data.courses || [];
                const courseList = allCourses.filter((course) => {
                    const instructorId =
                        typeof course.instructor === "object"
                            ? course.instructor?._id
                            : course.instructor;
                    return currentUserId && instructorId === currentUserId;
                });

                setCourses(courseList);

                if (courseList.length > 0) {
                    setSelectedCourse(courseList[0]._id);
                }
            } catch {
                setError("Unable to load courses.");
            } finally {
                setLoading(false);
            }
        };

        fetchCourses();
    }, [currentUserId]);

    useEffect(() => {
        if (!selectedCourse) return;

        const fetchQuestions = async () => {
            try {
                const response = await API.get(
                    `/questions/course/${selectedCourse}`
                );

                const allQuestions = response.data.questions || [];
                const approvedQuestions = allQuestions.filter(
                    (question) => question.status === "approved"
                );

                setQuestionCounts({
                    approved: approvedQuestions.length,
                    pending: allQuestions.filter((q) => q.status === "pending").length,
                    rejected: allQuestions.filter((q) => q.status === "rejected").length
                });
                setQuestions(approvedQuestions);
                setAssessmentData((previous) => ({
                    ...previous,
                    selectedQuestions: []
                }));
            } catch {
                setError("Unable to load approved questions.");
            }
        };
        

        fetchQuestions();
    }, [selectedCourse]);

    const handleQuestionSelection = (questionId) => {
        
        setAssessmentData((previous) => {
            const selected = previous.selectedQuestions;

            return {
                ...previous,
                selectedQuestions: selected.includes(questionId)
                    ? selected.filter((id) => id !== questionId)
                    : [...selected, questionId]
            };
        });
    };
    useEffect(() => {
    const fetchAssessments = async () => {
        try {
            const response = await API.get("/assessments/instructor");
            setAssessments(response.data.assessments || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load assessments."
            );
        }
    };

    fetchAssessments();
}, []);
    const handleCreateAssessment = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        if (assessmentData.selectedQuestions.length === 0) {
            setError("Please select at least one approved question.");
            return;
        }

        try {
            const response = await API.post("/assessments", {
                title: assessmentData.title,
                description: assessmentData.description,
                courseId: selectedCourse,
                duration: Number(assessmentData.duration),
                ...(assessmentData.passingMarks !== "" && {
                    passingMarks: Number(assessmentData.passingMarks)
                }),
                questionIds: assessmentData.selectedQuestions
            });

            setMessage(
                response.data.message || "Assessment created successfully!"
            );
            const listResponse = await API.get("/assessments/instructor");
            setAssessments(listResponse.data.assessments || []);

            setAssessmentData({
                title: "",
                description: "",
                duration: 10,
                passingMarks: "",
                selectedQuestions: []
            });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to create assessment."
            );
        }
    };

    const handlePublishAssessment = async (assessmentId) => {
        setMessage("");
        setError("");

        try {
            const response = await API.patch(
                `/assessments/${assessmentId}/publish`
            );

            setMessage(
                response.data.message || "Assessment published successfully!"
            );

            setAssessments((previous) =>
                previous.map((assessment) =>
                    assessment._id === assessmentId
                        ? { ...assessment, isPublished: true }
                        : assessment
                )
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to publish assessment."
            );
        }
    };
    
const handleReleaseResults = async (assessmentId) => {
    setMessage("");
    setError("");

    try {
        const response = await API.patch(
            `/assessments/${assessmentId}/release-results`
        );

        setMessage(
            response.data.message || "Results released successfully!"
        );

        const listResponse = await API.get("/assessments/instructor");
        setAssessments(listResponse.data.assessments || []);

        if (submissionsData?.assessmentId === assessmentId) {
            handleViewSubmissions(assessmentId);
        }
    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Unable to release results."
        );
    }
};

const handleViewSubmissions = async (assessmentId) => {
    setLoadingSubmissions(true);
    setError("");

    try {
        const response = await API.get(
            `/assessments/${assessmentId}/submissions`
        );
        setSubmissionsData({
            assessmentId,
            assessmentTitle: response.data.assessmentTitle,
            courseTitle: response.data.courseTitle,
            submissions: response.data.submissions || []
        });
    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Unable to load submissions."
        );
    } finally {
        setLoadingSubmissions(false);
    }
};

const handleDeleteAssessment = async (assessmentId, title) => {
    if (!window.confirm(`Delete assessment "${title}" and its submissions?`)) return;
    setMessage("");
    setError("");

    try {
        const response = await API.delete(`/assessments/${assessmentId}`);
        setMessage(response.data.message || "Assessment deleted successfully!");
        setAssessments((prev) => prev.filter((a) => a._id !== assessmentId));
        if (submissionsData?.assessmentId === assessmentId) {
            setSubmissionsData(null);
        }
    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Unable to delete assessment."
        );
    }
};

    const filteredAssessments = assessments.filter((assessment) => {
        const q = assessmentSearch.trim().toLowerCase();
        if (!q) return true;
        return (
            (assessment.title || "").toLowerCase().includes(q) ||
            (assessment.course?.title || "").toLowerCase().includes(q)
        );
    });

    return (
        <AppLayout
            breadcrumb="Instructor / Assessments"
            title="Assessment Management"
            subtitle="Create assessments, publish tests, monitor submissions, and release results."
        >

            {message && <p className="success-message">{message}</p>}
            {error && <p className="error-message">{error}</p>}

            <section className="courses-section">
                <h2>Select Course</h2>

                {loading ? (
                    <p>Loading courses...</p>
                ) : (
                    <select
                        value={selectedCourse}
                        onChange={(e) => setSelectedCourse(e.target.value)}
                    >
                        <option value="">Select a course</option>
                        {courses.map((course) => (
                            <option key={course._id} value={course._id}>
                                {course.title}
                            </option>
                        ))}
                    </select>
                )}
            </section>

            {selectedCourse && (
                <section className="courses-section">
                    <h2>Create New Assessment</h2>

                    <form
                        className="course-form"
                        onSubmit={handleCreateAssessment}
                    >
                        <input
                            type="text"
                            placeholder="Assessment Title"
                            value={assessmentData.title}
                            onChange={(e) =>
                                setAssessmentData({
                                    ...assessmentData,
                                    title: e.target.value
                                })
                            }
                            required
                        />

                        <textarea
                            placeholder="Assessment Description"
                            value={assessmentData.description}
                            onChange={(e) =>
                                setAssessmentData({
                                    ...assessmentData,
                                    description: e.target.value
                                })
                            }
                            required
                        />

                        <label>Duration (minutes)</label>
                        <input
                            type="number"
                            min="1"
                            value={assessmentData.duration}
                            onChange={(e) =>
                                setAssessmentData({
                                    ...assessmentData,
                                    duration: e.target.value
                                })
                            }
                            required
                        />

                        <label>Passing Marks (optional — defaults to 50%)</label>
                        <input
                            type="number"
                            min="0"
                            max={Math.max(assessmentData.selectedQuestions.length, 0)}
                            placeholder={
                                assessmentData.selectedQuestions.length > 0
                                    ? `Default: ${Math.ceil(assessmentData.selectedQuestions.length * 0.5)}`
                                    : "Select questions first"
                            }
                            value={assessmentData.passingMarks}
                            onChange={(e) =>
                                setAssessmentData({
                                    ...assessmentData,
                                    passingMarks: e.target.value
                                })
                            }
                        />

                        <p className="helper-text">
                            Total Marks (1 mark per question):{" "}
                            <strong>
                                {assessmentData.selectedQuestions.length}
                            </strong>
                        </p>

                        <h3>Select Approved Questions</h3>

                        <div className="info-banner">
                            <span>
                                Course questions:{" "}
                                <strong>{questionCounts.approved} approved</strong> •{" "}
                                {questionCounts.pending} pending •{" "}
                                {questionCounts.rejected} rejected
                            </span>
                            <div className="card-actions-row" style={{ marginTop: 0 }}>
                                <button
                                    type="button"
                                    className="btn-secondary-sm"
                                    onClick={() => navigate("/instructor/questions")}
                                >
                                    Open Question Bank →
                                </button>
                                <button
                                    type="button"
                                    className="btn-secondary-sm"
                                    onClick={() => navigate("/instructor/ai-generator")}
                                >
                                    ✦ Generate AI Questions
                                </button>
                            </div>
                        </div>

                        {questions.length === 0 ? (
                            <p className="helper-text">
                                No approved questions yet for this course. Approve pending questions in the Question Bank or generate more with AI.
                            </p>
                        ) : (
                            questions.map((question) => (
                                <label key={question._id}>
                                    <input
                                        type="checkbox"
                                        checked={assessmentData.selectedQuestions.includes(
                                            question._id
                                        )}
                                        onChange={() =>
                                            handleQuestionSelection(
                                                question._id
                                            )
                                        }
                                    />
                                    {question.questionText}
                                </label>
                            ))
                        )}

                        <button
                            type="submit"
                            disabled={questions.length === 0}
                        >
                            Create Assessment
                        </button>
                    </form>
                </section>
            )}

            <section className="courses-section">
                <div className="courses-heading">
                    <div>
                        <h2>Created Assessments</h2>
                        <p>{assessments.length} total assessments</p>
                    </div>
                    <input
                        type="search"
                        className="roster-search"
                        style={{ maxWidth: 300 }}
                        placeholder="Search assessment or course..."
                        value={assessmentSearch}
                        onChange={(e) => setAssessmentSearch(e.target.value)}
                    />
                </div>

                {filteredAssessments.length === 0 ? (
                    <p className="helper-text">No matching assessments found.</p>
                ) : (
                    filteredAssessments.map((assessment) => (
                        <div className="course-card" key={assessment._id}>
                            <h3>{assessment.title}</h3>
                            <p>{assessment.description}</p>
                            <p>
                                <strong>Course:</strong>{" "}
                                {assessment.course?.title || "Course"}
                            </p>
                            <p>
                                Duration: {assessment.duration} min • Questions:{" "}
                                {assessment.questionCount ?? assessment.questions?.length ?? 0}{" "}
                                • Total Marks: {assessment.totalMarks} • Passing Marks:{" "}
                                {assessment.passingMarks !== null && assessment.passingMarks !== undefined
                                    ? assessment.passingMarks
                                    : Math.ceil((assessment.totalMarks || 0) * 0.5)}
                            </p>
                            <p>
                                Status:{" "}
                                <span
                                    className={`status-pill ${
                                        assessment.isPublished
                                            ? "status-approved"
                                            : "status-pending"
                                    }`}
                                >
                                    {assessment.isPublished ? "Published" : "Draft"}
                                </span>
                                {assessment.isPublished && (
                                    <>
                                        {" "}• Submitted:{" "}
                                        {assessment.submittedCount ?? 0} /{" "}
                                        {assessment.totalAttempts ?? 0} attempts •
                                        Released: {assessment.releasedCount ?? 0}
                                    </>
                                )}
                            </p>

                            <div className="card-actions-row">
                                {!assessment.isPublished && (
                                    <button
                                        type="button"
                                        className="btn-primary-sm"
                                        onClick={() =>
                                            handlePublishAssessment(assessment._id)
                                        }
                                    >
                                        Publish
                                    </button>
                                )}
                                {assessment.isPublished && (
                                    <>
                                        <button
                                            type="button"
                                            className="btn-primary-sm"
                                            disabled={
                                                assessment.submittedCount === 0 ||
                                                assessment.allResultsReleased
                                            }
                                            onClick={() =>
                                                handleReleaseResults(assessment._id)
                                            }
                                        >
                                            {assessment.allResultsReleased
                                                ? "All Results Released"
                                                : "Release Results"}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn-secondary-sm"
                                            onClick={() =>
                                                handleViewSubmissions(assessment._id)
                                            }
                                        >
                                            View Submissions
                                        </button>
                                    </>
                                )}
                                <button
                                    type="button"
                                    className="btn-danger-sm"
                                    onClick={() =>
                                        handleDeleteAssessment(
                                            assessment._id,
                                            assessment.title
                                        )
                                    }
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </section>

            {(loadingSubmissions || submissionsData) && (
                <section className="courses-section">
                    <div className="courses-heading">
                        <div>
                            <h2>
                                Submissions:{" "}
                                {submissionsData?.assessmentTitle || "Loading..."}
                            </h2>
                            {submissionsData?.courseTitle && (
                                <p>Course: {submissionsData.courseTitle}</p>
                            )}
                        </div>
                        <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => setSubmissionsData(null)}
                        >
                            Close
                        </button>
                    </div>

                    {loadingSubmissions ? (
                        <p>Loading submissions...</p>
                    ) : submissionsData.submissions.length === 0 ? (
                        <p>No student attempts yet for this assessment.</p>
                    ) : (
                        <div className="admin-table-container">
                            <table className="admin-users-table">
                                <thead>
                                    <tr>
                                        <th>Student</th>
                                        <th>Email</th>
                                        <th>Status</th>
                                        <th>Score</th>
                                        <th>Submitted At</th>
                                        <th>Released</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {submissionsData.submissions.map((sub) => (
                                        <tr key={sub._id}>
                                            <td>{sub.student?.name || "Unknown"}</td>
                                            <td>{sub.student?.email || "-"}</td>
                                            <td>{sub.status}</td>
                                            <td>
                                                {sub.score !== null
                                                    ? `${sub.score} / ${sub.totalMarks} (${sub.percentage}%)`
                                                    : "-"}
                                            </td>
                                            <td>
                                                {sub.submittedAt
                                                    ? new Date(sub.submittedAt).toLocaleString()
                                                    : "-"}
                                            </td>
                                            <td>{sub.resultReleased ? "Yes" : "No"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </AppLayout>
    );
};

export default AssessmentManagement;
