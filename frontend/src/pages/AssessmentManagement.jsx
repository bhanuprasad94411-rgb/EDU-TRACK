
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
        shuffleQuestions: false,
        selectedQuestions: [],
        questionMarks: {}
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
                    selectedQuestions: [],
                    questionMarks: {}
                }));
            } catch {
                setError("Unable to load approved questions.");
            }
        };
        

        fetchQuestions();
    }, [selectedCourse]);

    const handleQuestionSelection = (question) => {
        const questionId = question._id;
        const defaultMark = question.defaultMarks || (question.type === "coding" ? 10 : 1);

        setAssessmentData((previous) => {
            const selected = previous.selectedQuestions;
            const isSelected = selected.includes(questionId);
            const nextMarks = { ...previous.questionMarks };
            if (!isSelected && nextMarks[questionId] === undefined) {
                nextMarks[questionId] = defaultMark;
            }

            return {
                ...previous,
                selectedQuestions: isSelected
                    ? selected.filter((id) => id !== questionId)
                    : [...selected, questionId],
                questionMarks: nextMarks
            };
        });
    };

    const handleQuestionMarkChange = (questionId, value) => {
        const numeric = Math.max(1, Number(value) || 1);
        setAssessmentData((previous) => ({
            ...previous,
            questionMarks: {
                ...previous.questionMarks,
                [questionId]: numeric
            }
        }));
    };

    const computedTotalMarks = assessmentData.selectedQuestions.reduce((sum, qId) => {
        const q = questions.find((item) => item._id === qId);
        const fallback = q?.defaultMarks || (q?.type === "coding" ? 10 : 1);
        return sum + (Number(assessmentData.questionMarks[qId]) || fallback);
    }, 0);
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
            const questionMarksPayload = assessmentData.selectedQuestions.map((qId) => {
                const q = questions.find((item) => item._id === qId);
                const fallback = q?.defaultMarks || (q?.type === "coding" ? 10 : 1);
                return {
                    question: qId,
                    marks: Math.max(1, Number(assessmentData.questionMarks[qId]) || fallback)
                };
            });

            const response = await API.post("/assessments", {
                title: assessmentData.title,
                description: assessmentData.description,
                courseId: selectedCourse,
                duration: Number(assessmentData.duration),
                ...(assessmentData.passingMarks !== "" && {
                    passingMarks: Number(assessmentData.passingMarks)
                }),
                shuffleQuestions: Boolean(assessmentData.shuffleQuestions),
                questionIds: assessmentData.selectedQuestions,
                questionMarks: questionMarksPayload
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
                shuffleQuestions: false,
                selectedQuestions: [],
                questionMarks: {}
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

    const selectedDifficultyMix = assessmentData.selectedQuestions.reduce(
        (acc, qId) => {
            const found = questions.find((q) => q._id === qId);
            const level = found?.difficulty || "Medium";
            acc[level] = (acc[level] || 0) + 1;
            return acc;
        },
        { Easy: 0, Medium: 0, Hard: 0 }
    );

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
                            max={Math.max(computedTotalMarks, 0)}
                            placeholder={
                                computedTotalMarks > 0
                                    ? `Default: ${Math.ceil(computedTotalMarks * 0.5)}`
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

                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                            <p className="helper-text" style={{ margin: 0 }}>
                                Total Marks (custom marks per question):{" "}
                                <strong>{computedTotalMarks}</strong>{" "}
                                ({assessmentData.selectedQuestions.length} selected)
                            </p>
                            {assessmentData.selectedQuestions.length > 0 && (
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                                    <span className="status-pill status-approved">
                                        {selectedDifficultyMix.Easy} Easy
                                    </span>
                                    <span className="status-pill status-in_progress">
                                        {selectedDifficultyMix.Medium} Medium
                                    </span>
                                    <span className="status-pill status-rejected">
                                        {selectedDifficultyMix.Hard} Hard
                                    </span>
                                </div>
                            )}
                        </div>

                        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontWeight: 600 }}>
                            <input
                                type="checkbox"
                                checked={assessmentData.shuffleQuestions}
                                onChange={(e) =>
                                    setAssessmentData({
                                        ...assessmentData,
                                        shuffleQuestions: e.target.checked
                                    })
                                }
                            />
                            Shuffle question order per student attempt
                        </label>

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
                            questions.map((question) => {
                                const isChecked = assessmentData.selectedQuestions.includes(question._id);
                                const isCoding = question.type === "coding";
                                const currentMark =
                                    assessmentData.questionMarks[question._id] ??
                                    question.defaultMarks ??
                                    (isCoding ? 10 : 1);

                                return (
                                    <div
                                        key={question._id}
                                        style={{
                                            display: "flex",
                                            flexWrap: "wrap",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: "12px",
                                            padding: "10px 14px",
                                            borderRadius: "12px",
                                            border: isChecked ? "1.5px solid var(--et-primary)" : "1px solid var(--et-border)",
                                            background: isChecked ? "var(--et-primary-soft)" : "#ffffff"
                                        }}
                                    >
                                        <label
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "10px",
                                                flex: "1 1 260px",
                                                cursor: "pointer",
                                                fontWeight: 500
                                            }}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => handleQuestionSelection(question)}
                                            />
                                            <span
                                                className={`status-pill ${isCoding ? "status-pending" : "status-in_progress"}`}
                                                style={{ fontSize: "10px", textTransform: "uppercase", flexShrink: 0 }}
                                            >
                                                {isCoding ? "CODING" : "MCQ"}
                                            </span>
                                            <span>{question.questionText}</span>
                                        </label>

                                        <label
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: "6px",
                                                fontSize: "12px",
                                                fontWeight: 700,
                                                flexShrink: 0
                                            }}
                                        >
                                            Marks:
                                            <input
                                                type="number"
                                                min="1"
                                                max="100"
                                                value={currentMark}
                                                disabled={!isChecked}
                                                onChange={(e) =>
                                                    handleQuestionMarkChange(question._id, e.target.value)
                                                }
                                                style={{
                                                    width: "68px",
                                                    padding: "6px 8px",
                                                    textAlign: "center",
                                                    borderRadius: "8px",
                                                    fontWeight: 700
                                                }}
                                            />
                                        </label>
                                    </div>
                                );
                            })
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
