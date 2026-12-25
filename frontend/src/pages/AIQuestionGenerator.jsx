
import { useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/questions.css";

const AIQuestionGenerator = () => {
    const { user } = useAuth();
    const currentUserId = user?._id || user?.id;

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState("");
    const [topic, setTopic] = useState("");
    const [count, setCount] = useState(5);
    const [questions, setQuestions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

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
            }
        };

        fetchCourses();
    }, [currentUserId]);

    const handleQuestionStatus = async (questionId, status) => {
        setError("");
        setMessage("");

        try {
            await API.patch(`/questions/${questionId}/status`, { status });
            setQuestions((prev) =>
                prev.map((q) =>
                    q._id === questionId ? { ...q, status } : q
                )
            );
            setMessage(`Question ${status} successfully!`);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update question status."
            );
        }
    };

    const handleGenerate = async (e) => {
        e.preventDefault();

        setLoading(true);
        setError("");
        setMessage("");
        setQuestions([]);

        try {
            const response = await API.post("/questions/generate-ai", {
                courseId: selectedCourse,
                topic,
                count: Number(count)
            });

            setQuestions(response.data.questions || []);
            setMessage(response.data.message);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to generate questions."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleApproveAll = async () => {
        const pendingQuestions = questions.filter((q) => q.status !== "approved");
        if (pendingQuestions.length === 0) return;

        setError("");
        setMessage("");

        try {
            await Promise.all(
                pendingQuestions.map((q) =>
                    API.patch(`/questions/${q._id}/status`, { status: "approved" })
                )
            );
            setQuestions((prev) => prev.map((q) => ({ ...q, status: "approved" })));
            setMessage(`Approved ${pendingQuestions.length} generated questions!`);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to approve all generated questions."
            );
        }
    };

    return (
        <AppLayout
            breadcrumb="Instructor / AI Generator"
            title="AI Question Generator"
            subtitle="Generate multiple-choice questions with Gemini AI and review them inline."
        >

            {message && <p className="success-message">{message}</p>}
            {error && <p className="error-message">{error}</p>}

            <section className="courses-section">
                <h2>Generate Questions with AI</h2>

                <form className="course-form" onSubmit={handleGenerate}>
                    <label>Select Course</label>

                    <select
                        value={selectedCourse}
                        onChange={(e) => setSelectedCourse(e.target.value)}
                        required
                    >
                        <option value="">Select a course</option>
                        {courses.map((course) => (
                            <option key={course._id} value={course._id}>
                                {course.title}
                            </option>
                        ))}
                    </select>

                    <label>Topic</label>
                    <input
                        type="text"
                        placeholder="Example: Python Basics"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        required
                    />

                    <label>Number of Questions (1–20)</label>
                    <input
                        type="number"
                        min="1"
                        max="20"
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                        required
                    />

                    <button type="submit" disabled={loading || !selectedCourse}>
                        {loading ? "Generating..." : "Generate Questions"}
                    </button>
                </form>
            </section>

            {questions.length > 0 && (
                <section className="courses-section">
                    <div className="courses-heading">
                        <div>
                            <h2>Generated Questions ({questions.length})</h2>
                            <p>Review carefully and approve the questions you want to use in assessments.</p>
                        </div>
                        {questions.some((q) => q.status !== "approved") && (
                            <button
                                type="button"
                                className="btn-primary-sm"
                                onClick={handleApproveAll}
                            >
                                Approve All
                            </button>
                        )}
                    </div>

                    {questions.map((question, index) => (
                        <div className="course-card" key={question._id}>
                            <h3>{index + 1}. {question.questionText}</h3>

                            {question.options.map((option, optionIndex) => (
                                <p key={optionIndex}>
                                    {optionIndex + 1}. {option}
                                </p>
                            ))}

                            <p>
                                <strong>Correct Answer:</strong>{" "}
                                Option {question.correctAnswer + 1} (
                                {question.options[question.correctAnswer]})
                            </p>
                            <p><strong>Topic:</strong> {question.topic}</p>
                            <p><strong>Source:</strong> {question.source}</p>
                            <p>
                                <strong>Status:</strong>{" "}
                                <span className={`status-pill status-${question.status}`}>
                                    {question.status}
                                </span>
                            </p>
                            <p>
                                <strong>Explanation:</strong>{" "}
                                {question.explanation}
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
                                        className="btn-danger-sm"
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
                            </div>
                        </div>
                    ))}
                </section>
            )}
        </AppLayout>
    );
};

export default AIQuestionGenerator;
