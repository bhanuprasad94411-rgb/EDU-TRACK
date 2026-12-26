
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
    const [materials, setMaterials] = useState([]);
    const [selectedMaterial, setSelectedMaterial] = useState("");
    const [topic, setTopic] = useState("");
    const [difficulty, setDifficulty] = useState("Medium");
    const [mode, setMode] = useState("mcq"); // "mcq" | "coding"
    const [language, setLanguage] = useState("python");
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

    useEffect(() => {
        if (!selectedCourse) return;

        let active = true;
        const fetchMaterials = async () => {
            try {
                const response = await API.get(`/materials/${selectedCourse}`);
                if (!active) return;
                setMaterials(response.data.materials || []);
            } catch {
                if (!active) return;
                setMaterials([]);
            }
        };

        fetchMaterials();
        return () => {
            active = false;
        };
    }, [selectedCourse]);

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
            if (mode === "coding") {
                const response = await API.post("/questions/generate-ai-coding", {
                    courseId: selectedCourse,
                    topic: topic.trim(),
                    materialId: selectedMaterial || undefined,
                    difficulty,
                    language
                });
                setQuestions(response.data.question ? [response.data.question] : []);
                setMessage(response.data.message);
            } else {
                const response = await API.post("/questions/generate-ai", {
                    courseId: selectedCourse,
                    topic: topic.trim(),
                    materialId: selectedMaterial || undefined,
                    difficulty,
                    count: Number(count)
                });

                setQuestions(response.data.questions || []);
                setMessage(response.data.message);
            }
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
                <div className="courses-heading">
                    <div>
                        <h2>Generate Questions with AI</h2>
                        <p>Create MCQ batches or AI coding problems with sample &amp; hidden test cases.</p>
                    </div>
                    <div className="filter-pills-row" style={{ marginBottom: 0 }}>
                        <button
                            type="button"
                            className={`filter-pill ${mode === "mcq" ? "active" : ""}`}
                            onClick={() => {
                                setMode("mcq");
                                setQuestions([]);
                            }}
                        >
                            MCQ Questions
                        </button>
                        <button
                            type="button"
                            className={`filter-pill ${mode === "coding" ? "active" : ""}`}
                            onClick={() => {
                                setMode("coding");
                                setQuestions([]);
                            }}
                        >
                            ✦ Coding Problem (Sample + Hidden Tests)
                        </button>
                    </div>
                </div>

                <form className="course-form" onSubmit={handleGenerate}>
                    <label>Select Course</label>

                    <select
                        value={selectedCourse}
                        onChange={(e) => {
                            setSelectedCourse(e.target.value);
                            setMaterials([]);
                            setSelectedMaterial("");
                        }}
                        required
                    >
                        <option value="">Select a course</option>
                        {courses.map((course) => (
                            <option key={course._id} value={course._id}>
                                {course.title}
                            </option>
                        ))}
                    </select>

                    <label>Based on Learning Material (Optional)</label>
                    <select
                        value={selectedMaterial}
                        onChange={(e) => {
                            const matId = e.target.value;
                            setSelectedMaterial(matId);
                            if (matId && !topic.trim()) {
                                const mat = materials.find((m) => m._id === matId);
                                if (mat) setTopic(mat.title);
                            }
                        }}
                        disabled={!selectedCourse || materials.length === 0}
                    >
                        <option value="">
                            {materials.length === 0
                                ? "No materials uploaded for this course"
                                : "None — generate from topic only"}
                        </option>
                        {materials.map((mat) => (
                            <option key={mat._id} value={mat._id}>
                                [{mat.type}] {mat.title}
                            </option>
                        ))}
                    </select>

                    <label>Topic {selectedMaterial ? "(Optional when material selected)" : ""}</label>
                    <input
                        type="text"
                        placeholder="Example: Python Basics"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        required={!selectedMaterial}
                    />

                    <label>Difficulty Level</label>
                    <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value)}
                    >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                    </select>

                    {mode === "coding" ? (
                        <>
                            <label>Starter Code Language</label>
                            <select
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                            >
                                <option value="python">Python 3</option>
                                <option value="javascript">JavaScript (Node)</option>
                                <option value="java">Java 17</option>
                            </select>
                            <p className="helper-text">
                                Gemini AI will auto-generate the problem statement, constraints, starter code, <strong>2 sample test cases</strong>, and <strong>3 hidden test cases</strong>.
                            </p>
                        </>
                    ) : (
                        <>
                            <label>Number of Questions (1–20)</label>
                            <input
                                type="number"
                                min="1"
                                max="20"
                                value={count}
                                onChange={(e) => setCount(e.target.value)}
                                required
                            />
                        </>
                    )}

                    <button type="submit" disabled={loading || !selectedCourse}>
                        {loading
                            ? "Generating..."
                            : mode === "coding"
                                ? "✦ Generate AI Coding Problem"
                                : "Generate Questions"}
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
                            <div className="courses-heading" style={{ marginBottom: 4 }}>
                                <h3>
                                    {index + 1}.{" "}
                                    {question.type === "coding" ? question.topic : question.questionText}
                                </h3>
                                <span className={`status-pill ${question.type === "coding" ? "status-pending" : "status-in_progress"}`}>
                                    {question.type === "coding" ? "CODING" : "MCQ"}
                                </span>
                            </div>

                            {question.type === "coding" ? (
                                <>
                                    <p style={{ whiteSpace: "pre-wrap" }}>{question.questionText}</p>
                                    {question.constraints && (
                                        <p><strong>Constraints:</strong> {question.constraints}</p>
                                    )}
                                    <p>
                                        <strong>Language:</strong> {question.language} •{" "}
                                        <strong>Suggested Marks:</strong> {question.defaultMarks || 10}
                                    </p>
                                    {question.starterCode && (
                                        <div>
                                            <p style={{ marginBottom: "4px" }}><strong>Starter Code:</strong></p>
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
                                                {question.starterCode}
                                            </pre>
                                        </div>
                                    )}
                                    {question.solutionCode && (
                                        <div>
                                            <p style={{ marginBottom: "4px", marginTop: "8px" }}><strong>Correct Solution Code (shown to students only after result release):</strong></p>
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
                                                {question.solutionCode}
                                            </pre>
                                        </div>
                                    )}
                                    {Array.isArray(question.testCases) && question.testCases.length > 0 && (
                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "8px", marginTop: "6px" }}>
                                            {question.testCases.map((tc, tcIdx) => (
                                                <div
                                                    key={tcIdx}
                                                    style={{
                                                        padding: "10px",
                                                        borderRadius: "10px",
                                                        border: "1px solid var(--et-border)",
                                                        background: tc.isHidden ? "#fffbeb" : "#f0f9ff",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <div style={{ fontWeight: 700, marginBottom: "4px" }}>
                                                        {tc.isHidden ? `Hidden Test #${tcIdx + 1}` : `Sample Test #${tcIdx + 1}`}
                                                    </div>
                                                    <div><strong>In:</strong> <code>{tc.input || "(empty)"}</code></div>
                                                    <div><strong>Out:</strong> <code>{tc.expectedOutput}</code></div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    {(question.options || []).map((option, optionIndex) => (
                                        <p key={optionIndex}>
                                            {optionIndex + 1}. {option}
                                        </p>
                                    ))}

                                    <p>
                                        <strong>Correct Answer:</strong>{" "}
                                        Option {question.correctAnswer + 1} (
                                        {(question.options || [])[question.correctAnswer]})
                                    </p>
                                </>
                            )}
                            <p>
                                <strong>Topic:</strong> {question.topic} •{" "}
                                <strong>Difficulty:</strong> {question.difficulty || "Medium"}
                            </p>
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
