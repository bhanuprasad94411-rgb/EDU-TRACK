
import { useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/questions.css";

const QuestionBank = () => {
    const { user } = useAuth();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [questions, setQuestions] = useState([]);

    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [editingQuestionId, setEditingQuestionId] = useState(null);
    const [statusFilter, setStatusFilter] = useState("all");
    const [difficultyFilter, setDifficultyFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");

    const [questionData, setQuestionData] = useState({
        topic: "",
        difficulty: "Medium",
        questionText: "",
        options: ["", "", "", ""],
        correctAnswer: "0",
        explanation: ""
    });

    // Fetch instructor courses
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
                setError("Unable to load courses");
            }finally {
                setLoading(false);
            }
        };

        fetchCourses();
    }, [currentUserId]);

    // Fetch questions whenever course changes
    useEffect(() => {
        if (!selectedCourse) return;

        const fetchQuestions = async () => {
            try {
                const response = await API.get(
                    `/questions/course/${selectedCourse}`
                );
                setQuestions(response.data.questions || []);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load questions"
                );
            }
        };

        fetchQuestions();
    }, [selectedCourse]);

    // Update question form
    const handleOptionChange = (index, value) => {
        const updatedOptions = [...questionData.options];
        updatedOptions[index] = value;

        setQuestionData({
            ...questionData,
            options: updatedOptions
        });
    };

    // Create or update question
    const handleCreateQuestion = async (e) => {
        e.preventDefault();
        setMessage("");
        setError("");

        try {
            if (editingQuestionId) {
                await API.put(`/questions/${editingQuestionId}`, {
                    ...questionData,
                    correctAnswer: Number(questionData.correctAnswer)
                });
                setMessage("Question updated successfully!");
                setEditingQuestionId(null);
            } else {
                await API.post("/questions", {
                    ...questionData,
                    courseId: selectedCourse,
                    correctAnswer: Number(questionData.correctAnswer)
                });
                setMessage("Question added successfully!");
            }

            setQuestionData({
                topic: "",
                difficulty: "Medium",
                questionText: "",
                options: ["", "", "", ""],
                correctAnswer: "0",
                explanation: ""
            });

            const response = await API.get(
                `/questions/course/${selectedCourse}`
            );

            setQuestions(response.data.questions || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                (editingQuestionId
                    ? "Unable to update question"
                    : "Unable to create question")
            );
        }
    };

    const handleEditQuestion = (question) => {
        setEditingQuestionId(question._id);
        setQuestionData({
            topic: question.topic || "",
            difficulty: question.difficulty || "Medium",
            questionText: question.questionText || "",
            options: [...question.options],
            correctAnswer: String(question.correctAnswer),
            explanation: question.explanation || ""
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleCancelEdit = () => {
        setEditingQuestionId(null);
        setQuestionData({
            topic: "",
            difficulty: "Medium",
            questionText: "",
            options: ["", "", "", ""],
            correctAnswer: "0",
            explanation: ""
        });
    };

    const handleDeleteQuestion = async (questionId) => {
        if (!window.confirm("Delete this question?")) return;
        setMessage("");
        setError("");

        try {
            await API.delete(`/questions/${questionId}`);
            setMessage("Question deleted successfully!");
            setQuestions((prev) => prev.filter((q) => q._id !== questionId));
            if (editingQuestionId === questionId) {
                handleCancelEdit();
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete question"
            );
        }
    };

    // Approve or reject question
    const handleQuestionStatus = async (questionId, status) => {
        setMessage("");
        setError("");

        try {
            await API.patch(
                `/questions/${questionId}/status`,
                { status }
            );

            setMessage(`Question ${status} successfully!`);

            const response = await API.get(
                `/questions/course/${selectedCourse}`
            );

            setQuestions(response.data.questions || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update question"
            );
        }
    };

    const handleApproveAllPending = async () => {
        const pending = questions.filter((q) => q.status === "pending");
        if (pending.length === 0) return;

        setMessage("");
        setError("");

        try {
            await Promise.all(
                pending.map((q) =>
                    API.patch(`/questions/${q._id}/status`, { status: "approved" })
                )
            );
            setMessage(`Approved ${pending.length} pending questions!`);
            const response = await API.get(`/questions/course/${selectedCourse}`);
            setQuestions(response.data.questions || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to approve pending questions"
            );
        }
    };

    const statusCounts = {
        all: questions.length,
        approved: questions.filter((q) => q.status === "approved").length,
        pending: questions.filter((q) => q.status === "pending").length,
        rejected: questions.filter((q) => q.status === "rejected").length
    };

    const filteredQuestions = questions.filter((q) => {
        const matchesStatus = statusFilter === "all" || q.status === statusFilter;
        const matchesDiff =
            difficultyFilter === "all" || (q.difficulty || "Medium") === difficultyFilter;
        const term = searchQuery.trim().toLowerCase();
        const matchesSearch =
            !term ||
            (q.questionText || "").toLowerCase().includes(term) ||
            (q.topic || "").toLowerCase().includes(term);
        return matchesStatus && matchesDiff && matchesSearch;
    });

    return (
        <AppLayout
            breadcrumb="Instructor / Question Bank"
            title="Question Bank"
            subtitle="Create, review, approve, edit, or remove course questions."
        >

            {message && (
                <p className="success-message">{message}</p>
            )}

            {error && (
                <p className="error-message">{error}</p>
            )}

            <section className="courses-section">
                <h2>Select Course</h2>

                {loading ? (
                    <p>Loading courses...</p>
                ) : (
                    <select
                        value={selectedCourse}
                        onChange={(e) =>
                            setSelectedCourse(e.target.value)
                        }
                    >
                        <option value="">Select a course</option>

                        {courses.map((course) => (
                            <option
                                key={course._id}
                                value={course._id}
                            >
                                {course.title}
                            </option>
                        ))}
                    </select>
                )}
            </section>

            {selectedCourse && (
                <>
                    <section className="courses-section">
                        <h2>
                            {editingQuestionId
                                ? "Edit Question"
                                : "Add New Question"}
                        </h2>

                        <form
                            className="course-form"
                            onSubmit={handleCreateQuestion}
                        >
                            <input
                                type="text"
                                placeholder="Topic"
                                value={questionData.topic}
                                onChange={(e) =>
                                    setQuestionData({
                                        ...questionData,
                                        topic: e.target.value
                                    })
                                }
                                required
                            />

                            <label>Difficulty Level</label>
                            <select
                                value={questionData.difficulty}
                                onChange={(e) =>
                                    setQuestionData({
                                        ...questionData,
                                        difficulty: e.target.value
                                    })
                                }
                            >
                                <option value="Easy">Easy</option>
                                <option value="Medium">Medium</option>
                                <option value="Hard">Hard</option>
                            </select>

                            <textarea
                                placeholder="Enter your question"
                                value={questionData.questionText}
                                onChange={(e) =>
                                    setQuestionData({
                                        ...questionData,
                                        questionText: e.target.value
                                    })
                                }
                                required
                            />

                            {questionData.options.map((option, index) => (
                                <input
                                    key={index}
                                    type="text"
                                    placeholder={`Option ${index + 1}`}
                                    value={option}
                                    onChange={(e) =>
                                        handleOptionChange(
                                            index,
                                            e.target.value
                                        )
                                    }
                                    required
                                />
                            ))}

                            <label>Correct Answer</label>

                            <select
                                value={questionData.correctAnswer}
                                onChange={(e) =>
                                    setQuestionData({
                                        ...questionData,
                                        correctAnswer: e.target.value
                                    })
                                }
                            >
                                <option value="0">Option 1</option>
                                <option value="1">Option 2</option>
                                <option value="2">Option 3</option>
                                <option value="3">Option 4</option>
                            </select>

                            <textarea
                                placeholder="Explanation (optional)"
                                value={questionData.explanation}
                                onChange={(e) =>
                                    setQuestionData({
                                        ...questionData,
                                        explanation: e.target.value
                                    })
                                }
                            />

                            <div className="course-form-actions">
                                <button type="submit">
                                    {editingQuestionId
                                        ? "Save Changes"
                                        : "Add Question"}
                                </button>
                                {editingQuestionId && (
                                    <button
                                        type="button"
                                        onClick={handleCancelEdit}
                                    >
                                        Cancel Edit
                                    </button>
                                )}
                            </div>
                        </form>
                    </section>

                    <section className="courses-section">
                        <div className="courses-heading">
                            <div>
                                <h2>Available Questions</h2>
                                <p>
                                    {statusCounts.approved} approved • {statusCounts.pending} pending • {statusCounts.rejected} rejected
                                </p>
                            </div>
                            {statusCounts.pending > 0 && (
                                <button
                                    type="button"
                                    className="btn-primary-sm"
                                    onClick={handleApproveAllPending}
                                >
                                    Approve All Pending ({statusCounts.pending})
                                </button>
                            )}
                        </div>

                        <div className="roster-filters-row" style={{ marginBottom: 14 }}>
                            <input
                                type="search"
                                className="roster-search"
                                placeholder="Search questions by text or topic..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            <select
                                value={difficultyFilter}
                                onChange={(e) => setDifficultyFilter(e.target.value)}
                                style={{ padding: "10px 14px", borderRadius: 11, border: "1px solid var(--et-border-strong)" }}
                            >
                                <option value="all">All Difficulties</option>
                                <option value="Easy">Easy</option>
                                <option value="Medium">Medium</option>
                                <option value="Hard">Hard</option>
                            </select>
                        </div>

                        <div className="filter-pills-row">
                            {["all", "approved", "pending", "rejected"].map((status) => (
                                <button
                                    key={status}
                                    type="button"
                                    className={`filter-pill ${statusFilter === status ? "active" : ""}`}
                                    onClick={() => setStatusFilter(status)}
                                >
                                    {status.charAt(0).toUpperCase() + status.slice(1)} ({statusCounts[status]})
                                </button>
                            ))}
                        </div>

                        {filteredQuestions.length === 0 ? (
                            <p className="helper-text">No questions match this filter.</p>
                        ) : (
                            filteredQuestions.map((question) => (
                                <div
                                    className="course-card"
                                    key={question._id}
                                >
                                    <div className="courses-heading" style={{ marginBottom: 4 }}>
                                        <h3>
                                            {question.type === "coding"
                                                ? question.topic
                                                : question.questionText}
                                        </h3>
                                        <span className={`status-pill ${question.type === "coding" ? "status-pending" : "status-in_progress"}`}>
                                            {question.type === "coding" ? "CODING" : "MCQ"}
                                        </span>
                                    </div>

                                    <p>
                                        Topic: {question.topic} • Difficulty:{" "}
                                        <strong>{question.difficulty || "Medium"}</strong>
                                        {question.type === "coding" && (
                                            <> • Default Marks: <strong>{question.defaultMarks || 10}</strong></>
                                        )}
                                    </p>

                                    {question.type === "coding" ? (
                                        <>
                                            <p style={{ whiteSpace: "pre-wrap" }}>{question.questionText}</p>
                                            <p>
                                                <strong>Language:</strong> {question.language || "python"} •{" "}
                                                <strong>Test Cases:</strong>{" "}
                                                {(question.testCases || []).filter(tc => !tc.isHidden).length} sample,{" "}
                                                {(question.testCases || []).filter(tc => tc.isHidden).length} hidden
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            {(question.options || []).map((option, index) => (
                                                <p key={index}>
                                                    {index + 1}. {option}
                                                </p>
                                            ))}

                                            <p>
                                                <strong>Correct Answer:</strong>{" "}
                                                Option {question.correctAnswer + 1} (
                                                {(question.options || [])[question.correctAnswer]})
                                            </p>
                                        </>
                                    )}

                                    {question.explanation && (
                                        <p>
                                            <strong>Explanation:</strong>{" "}
                                            {question.explanation}
                                        </p>
                                    )}

                                    <p>
                                        Source: {question.source}
                                    </p>

                                    <p>
                                        Status:{" "}
                                        <span className={`status-pill status-${question.status}`}>
                                            {question.status}
                                        </span>
                                    </p>

                                    <div className="card-actions-row">
                                        {question.status !== "approved" && (
                                            <button
                                                type="button"
                                                className="btn-primary-sm"
                                                onClick={() =>
                                                    handleQuestionStatus(
                                                        question._id,
                                                        "approved"
                                                    )
                                                }
                                            >
                                                Approve
                                            </button>
                                        )}

                                        {question.status !== "rejected" && (
                                            <button
                                                type="button"
                                                className="btn-secondary-sm"
                                                onClick={() =>
                                                    handleQuestionStatus(
                                                        question._id,
                                                        "rejected"
                                                    )
                                                }
                                            >
                                                Reject
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            className="btn-secondary-sm"
                                            onClick={() =>
                                                handleEditQuestion(question)
                                            }
                                        >
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            className="btn-danger-sm"
                                            onClick={() =>
                                                handleDeleteQuestion(
                                                    question._id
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
                </>
            )}
        </AppLayout>
    );
};

export default QuestionBank;
