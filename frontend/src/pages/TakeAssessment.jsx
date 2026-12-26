import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import "../styles/assessments.css";

const MAX_VIOLATIONS = 3;

const TakeAssessment = () => {
    const { assessmentId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const draftKey = `edutrack_answers_${assessmentId}`;
    const codeDraftKey = `edutrack_code_${assessmentId}`;
    const strikeKey = `edutrack_strikes_${assessmentId}`;

    const hasStartedRef = useRef(false);
    const hasAutoSubmittedRef = useRef(false);
    const examStartedFullscreenRef = useRef(false);

    const [examMeta, setExamMeta] = useState({
        title: "Assessment",
        totalMarks: 0,
        passingMarks: 0
    });
    const [questions, setQuestions] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [markedReview, setMarkedReview] = useState({});

    const [answers, setAnswers] = useState(() => {
        try {
            const saved = localStorage.getItem(draftKey);
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    });

    const [codeAnswers, setCodeAnswers] = useState(() => {
        try {
            const saved = localStorage.getItem(codeDraftKey);
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    });

    const [violationCount, setViolationCount] = useState(() => {
        try {
            return Number(localStorage.getItem(strikeKey) || 0);
        } catch {
            return 0;
        }
    });

    const [hasEnteredExam, setHasEnteredExam] = useState(false);
    const [warningModal, setWarningModal] = useState(null);
    const [timeLeft, setTimeLeft] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [runningCode, setRunningCode] = useState(false);
    const [consoleByQuestion, setConsoleByQuestion] = useState({});

    // Start / resume assessment (guarded against React StrictMode double-mount)
    useEffect(() => {
        if (hasStartedRef.current) return;
        hasStartedRef.current = true;

        const startTest = async () => {
            try {
                const response = await API.post(
                    `/assessments/${assessmentId}/start`
                );

                const loadedQuestions = response.data.questions || [];
                setQuestions(loadedQuestions);
                setExamMeta({
                    title: response.data.assessmentTitle || "Assessment",
                    totalMarks: response.data.totalMarks || 0,
                    passingMarks: response.data.passingMarks || 0
                });

                // Seed starter code for coding questions without saved draft
                setCodeAnswers((prev) => {
                    const updated = { ...prev };
                    loadedQuestions.forEach((q) => {
                        if (q.type === "coding" && !updated[q._id]) {
                            updated[q._id] = {
                                code: q.starterCode || "",
                                language: q.language || "python"
                            };
                        }
                    });
                    return updated;
                });

                const expiresAt = new Date(response.data.expiresAt).getTime();
                setTimeLeft(
                    Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
                );
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to start assessment."
                );
            } finally {
                setLoading(false);
            }
        };

        startTest();
    }, [assessmentId]);

    const exitFullscreenSafely = () => {
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }
    };

    const handleSubmit = useCallback(
        async (reason = null, overrideStrikes = null) => {
            if (submitting || hasAutoSubmittedRef.current) return;

            hasAutoSubmittedRef.current = true;
            setSubmitting(true);
            setError("");

            try {
                const formattedAnswers = [];

                questions.forEach((q) => {
                    if (q.type === "coding") {
                        const entry = codeAnswers[q._id] || {};
                        formattedAnswers.push({
                            question: q._id,
                            code: entry.code || "",
                            language: entry.language || q.language || "python"
                        });
                    } else if (answers[q._id] !== undefined) {
                        formattedAnswers.push({
                            question: q._id,
                            selectedOption: Number(answers[q._id])
                        });
                    }
                });

                await API.post(`/assessments/${assessmentId}/submit`, {
                    answers: formattedAnswers,
                    violationCount: overrideStrikes ?? violationCount,
                    ...(reason && { autoSubmittedReason: reason })
                });

                try {
                    localStorage.removeItem(draftKey);
                    localStorage.removeItem(codeDraftKey);
                    localStorage.removeItem(strikeKey);
                } catch {
                    // Ignore storage errors
                }

                exitFullscreenSafely();

                alert(
                    reason === "proctoring_violations"
                        ? "Assessment auto-submitted after 3 proctoring warnings."
                        : reason === "time_expired"
                            ? "Time is up! Your assessment has been submitted automatically."
                            : "Assessment submitted successfully!"
                );
                navigate("/student/assessments");
            } catch (err) {
                hasAutoSubmittedRef.current = false;
                setError(
                    err.response?.data?.message ||
                    "Unable to submit assessment."
                );
            } finally {
                setSubmitting(false);
            }
        },
        [
            assessmentId,
            answers,
            codeAnswers,
            questions,
            draftKey,
            codeDraftKey,
            strikeKey,
            violationCount,
            submitting,
            navigate
        ]
    );

    // Countdown timer
    useEffect(() => {
        if (loading || timeLeft <= 0) return;
        const timer = setInterval(() => {
            setTimeLeft((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [loading, timeLeft]);

    // Auto-submit on timer zero
    useEffect(() => {
        if (
            !loading &&
            timeLeft === 0 &&
            questions.length > 0 &&
            !hasAutoSubmittedRef.current
        ) {
            handleSubmit("time_expired");
        }
    }, [timeLeft, loading, questions.length, handleSubmit]);

    // Record proctoring violation (max 3 chances -> auto-submit)
    const registerViolation = useCallback(
        (sourceLabel) => {
            if (!hasEnteredExam || hasAutoSubmittedRef.current || submitting) return;

            setViolationCount((prev) => {
                const next = prev + 1;
                try {
                    localStorage.setItem(strikeKey, String(next));
                } catch {
                    // Ignore storage errors
                }

                if (next >= MAX_VIOLATIONS) {
                    setWarningModal({
                        fatal: true,
                        count: next,
                        message: `Maximum proctoring warnings (${MAX_VIOLATIONS}/${MAX_VIOLATIONS}) reached. Your assessment is being submitted automatically.`
                    });
                    setTimeout(() => {
                        handleSubmit("proctoring_violations", next);
                    }, 900);
                } else {
                    setWarningModal({
                        fatal: false,
                        count: next,
                        message: `${sourceLabel} detected. Leaving full-screen mode or switching tabs is prohibited. You have ${MAX_VIOLATIONS - next} chance(s) left before automatic submission.`
                    });
                }

                return next;
            });
        },
        [hasEnteredExam, submitting, strikeKey, handleSubmit]
    );

    // Proctoring listeners: fullscreen exit, tab switch, browser Back button
    useEffect(() => {
        if (!hasEnteredExam) return;

        window.history.pushState({ examLocked: true }, "", window.location.href);

        const onPopState = () => {
            window.history.pushState({ examLocked: true }, "", window.location.href);
            registerViolation("Browser back navigation");
        };

        const onFullscreenChange = () => {
            if (examStartedFullscreenRef.current && !document.fullscreenElement) {
                registerViolation("Full-screen exit");
            }
        };

        const onVisibilityChange = () => {
            if (document.hidden) {
                registerViolation("Tab switch / window minimized");
            }
        };

        const onBeforeUnload = (e) => {
            if (!hasAutoSubmittedRef.current) {
                e.preventDefault();
                e.returnValue = "";
            }
        };

        window.addEventListener("popstate", onPopState);
        document.addEventListener("fullscreenchange", onFullscreenChange);
        document.addEventListener("visibilitychange", onVisibilityChange);
        window.addEventListener("beforeunload", onBeforeUnload);

        return () => {
            window.removeEventListener("popstate", onPopState);
            document.removeEventListener("fullscreenchange", onFullscreenChange);
            document.removeEventListener("visibilitychange", onVisibilityChange);
            window.removeEventListener("beforeunload", onBeforeUnload);
        };
    }, [hasEnteredExam, registerViolation]);

    const enterFullscreenAndStart = async () => {
        try {
            if (document.documentElement.requestFullscreen) {
                await document.documentElement.requestFullscreen();
                examStartedFullscreenRef.current = true;
            }
        } catch {
            // Browser may block fullscreen in some environments; proctoring listeners still run
        }
        setHasEnteredExam(true);
        setWarningModal(null);
    };

    const handleAnswer = (questionId, optionIndex) => {
        setAnswers((prev) => {
            const updated = { ...prev, [questionId]: optionIndex };
            try {
                localStorage.setItem(draftKey, JSON.stringify(updated));
            } catch {
                // Ignore storage errors
            }
            return updated;
        });
    };

    const handleCodeChange = (questionId, field, value) => {
        setCodeAnswers((prev) => {
            const updated = {
                ...prev,
                [questionId]: {
                    ...(prev[questionId] || { code: "", language: "python" }),
                    [field]: value
                }
            };
            try {
                localStorage.setItem(codeDraftKey, JSON.stringify(updated));
            } catch {
                // Ignore storage errors
            }
            return updated;
        });
    };

    const handleRunSampleCode = async (question) => {
        const entry = codeAnswers[question._id] || {};
        setRunningCode(true);
        setConsoleByQuestion((prev) => ({
            ...prev,
            [question._id]: { loading: true }
        }));

        try {
            const res = await API.post(`/assessments/${assessmentId}/run-code`, {
                questionId: question._id,
                code: entry.code || "",
                language: entry.language || question.language || "python"
            });

            setConsoleByQuestion((prev) => ({
                ...prev,
                [question._id]: {
                    loading: false,
                    executionMs: res.data.executionMs,
                    passedCount: res.data.passedCount,
                    totalCount: res.data.totalCount,
                    results: res.data.results || []
                }
            }));
        } catch (err) {
            setConsoleByQuestion((prev) => ({
                ...prev,
                [question._id]: {
                    loading: false,
                    error:
                        err.response?.data?.message ||
                        "Unable to run sample tests right now."
                }
            }));
        } finally {
            setRunningCode(false);
        }
    };

    if (loading) {
        return (
            <AppLayout breadcrumb="Student / Take Assessment" title="Take Assessment">
                <div className="courses-section">
                    <p className="helper-text">Preparing your proctored exam...</p>
                </div>
            </AppLayout>
        );
    }

    if (error && questions.length === 0) {
        return (
            <AppLayout
                breadcrumb="Student / Take Assessment"
                title="Unable to Open Assessment"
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

    // Pre-exam Full-Screen Entry Gate
    if (!hasEnteredExam) {
        return (
            <div className="exam-shell" style={{ justifyContent: "center", alignItems: "center", padding: "24px" }}>
                <div className="exam-modal-card" style={{ maxWidth: "540px", textAlign: "left" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div className="exam-brand-badge">ET</div>
                        <div>
                            <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 800 }}>
                                {examMeta.title}
                            </h2>
                            <p className="helper-text" style={{ margin: 0 }}>
                                {questions.length} Questions • {examMeta.totalMarks} Total Marks • Pass: {examMeta.passingMarks}
                            </p>
                        </div>
                    </div>

                    <div className="info-banner" style={{ flexDirection: "column", alignItems: "flex-start", gap: "6px" }}>
                        <strong>🔒 Proctored Full-Screen Exam Rules</strong>
                        <span>• The exam opens in <strong>full-screen mode</strong> without sidebar or navigation.</span>
                        <span>• Pressing Back, exiting full-screen (<code>Esc</code>), or switching tabs triggers a warning.</span>
                        <span>• You get <strong>3 chances</strong>. On the <strong>3rd violation</strong>, your assessment is <strong>auto-submitted</strong>.</span>
                        <span>• Answers and code auto-save locally while the server timer runs.</span>
                    </div>

                    <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", flexWrap: "wrap" }}>
                        <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => navigate("/student/assessments")}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn-primary-sm"
                            onClick={enterFullscreenAndStart}
                        >
                            Enter Full-Screen &amp; Start Exam →
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const activeQuestion = questions[currentIndex] || questions[0];
    const isCoding = activeQuestion?.type === "coding";
    const activeCodeEntry = codeAnswers[activeQuestion?._id] || {
        code: activeQuestion?.starterCode || "",
        language: activeQuestion?.language || "python"
    };
    const activeConsole = consoleByQuestion[activeQuestion?._id];
    const lineCount = Math.max(1, (activeCodeEntry.code || "").split("\n").length);

    const answeredCount = questions.filter((q) =>
        q.type === "coding"
            ? Boolean((codeAnswers[q._id]?.code || "").trim())
            : answers[q._id] !== undefined
    ).length;

    const progressPct = questions.length > 0
        ? Math.round((answeredCount / questions.length) * 100)
        : 0;

    return (
        <div className="exam-shell">
            {/* Locked Proctored Top Bar */}
            <header className="exam-topbar">
                <div className="exam-brand">
                    <div className="exam-brand-badge">ET</div>
                    <div>
                        <h1 className="exam-title">{examMeta.title}</h1>
                        <p className="exam-sub">
                            Full-Screen Locked • Candidate: {user?.name || "Student"}
                        </p>
                    </div>
                </div>

                <div className="exam-top-actions">
                    <span
                        className={`exam-strike-pill ${
                            violationCount >= 3
                                ? "danger"
                                : violationCount > 0
                                    ? "warn"
                                    : ""
                        }`}
                    >
                        🛡 Warnings: {violationCount} / {MAX_VIOLATIONS}
                    </span>

                    <span className="timer-pill">
                        ⏱ {Math.floor(timeLeft / 60)}:
                        {String(timeLeft % 60).padStart(2, "0")}
                    </span>

                    <button
                        type="button"
                        className="btn-primary-sm"
                        disabled={submitting || timeLeft === 0}
                        onClick={() => {
                            if (
                                window.confirm(
                                    "Submit your assessment now? You cannot change answers after submitting."
                                )
                            ) {
                                handleSubmit();
                            }
                        }}
                    >
                        {submitting ? "Submitting..." : "Finish & Submit"}
                    </button>
                </div>
            </header>

            <div className="exam-progress-strip">
                <div
                    className="exam-progress-strip-fill"
                    style={{ width: `${progressPct}%` }}
                />
            </div>

            <div className="exam-grid">
                {/* Active Question Column */}
                <main className="exam-main">
                    {error && <p className="error-message">{error}</p>}

                    {activeQuestion && (
                        <div className="exam-card">
                            <div
                                style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: "8px",
                                    marginBottom: "16px"
                                }}
                            >
                                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                    <span className="status-pill status-in_progress">
                                        Question {currentIndex + 1} of {questions.length}
                                    </span>
                                    <span
                                        className={`status-pill ${
                                            isCoding ? "status-pending" : "status-approved"
                                        }`}
                                    >
                                        {isCoding ? "CODING" : "MCQ"} • {activeQuestion.difficulty || "Medium"}
                                    </span>
                                    <span className="status-pill status-not_started">
                                        {activeQuestion.marks ?? (isCoding ? 10 : 1)} Marks
                                    </span>
                                </div>
                                <span className="helper-text" style={{ fontSize: "12px" }}>
                                    ✓ Auto-saved locally
                                </span>
                            </div>

                            {isCoding ? (
                                <div className="coding-split">
                                    {/* Left: Problem Statement */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                        <h2 style={{ margin: 0, fontSize: "18px" }}>
                                            {activeQuestion.topic}
                                        </h2>
                                        <p style={{ whiteSpace: "pre-wrap", fontSize: "13.5px", lineHeight: 1.6, margin: 0 }}>
                                            {activeQuestion.questionText}
                                        </p>
                                        {activeQuestion.constraints && (
                                            <div className="info-banner" style={{ fontSize: "12px" }}>
                                                <strong>Constraints:</strong> {activeQuestion.constraints}
                                            </div>
                                        )}
                                        {(activeQuestion.sampleTestCases || []).length > 0 && (
                                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                <strong style={{ fontSize: "12.5px" }}>
                                                    Sample Test Cases ({activeQuestion.sampleTestCases.length} public •{" "}
                                                    {Math.max(
                                                        0,
                                                        (activeQuestion.totalTestCasesCount || 0) -
                                                            activeQuestion.sampleTestCases.length
                                                    )}{" "}
                                                    hidden)
                                                </strong>
                                                {activeQuestion.sampleTestCases.map((tc, idx) => (
                                                    <div
                                                        key={idx}
                                                        style={{
                                                            background: "#f8f7ff",
                                                            border: "1px solid #e0e7ff",
                                                            borderRadius: "10px",
                                                            padding: "10px",
                                                            fontSize: "12px"
                                                        }}
                                                    >
                                                        <div><strong>Input #{idx + 1}:</strong> <code>{tc.input || "(empty)"}</code></div>
                                                        <div><strong>Expected:</strong> <code>{tc.expectedOutput}</code></div>
                                                        {tc.explanation && (
                                                            <div className="helper-text" style={{ fontSize: "11.5px", marginTop: "3px" }}>
                                                                {tc.explanation}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Right: Code Editor + Console */}
                                    <div className="coding-editor-wrap">
                                        <div className="coding-editor-header">
                                            <span>Solution Editor</span>
                                            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                                <select
                                                    value={activeCodeEntry.language}
                                                    onChange={(e) =>
                                                        handleCodeChange(
                                                            activeQuestion._id,
                                                            "language",
                                                            e.target.value
                                                        )
                                                    }
                                                    style={{
                                                        background: "#0f172a",
                                                        color: "#e2e8f0",
                                                        border: "1px solid #334155",
                                                        borderRadius: "6px",
                                                        padding: "4px 8px",
                                                        fontSize: "12px"
                                                    }}
                                                >
                                                    <option value="python">Python 3</option>
                                                    <option value="javascript">JavaScript (Node)</option>
                                                    <option value="java">Java 17</option>
                                                </select>
                                                <button
                                                    type="button"
                                                    className="btn-primary-sm"
                                                    style={{ padding: "5px 12px", fontSize: "12px" }}
                                                    disabled={runningCode}
                                                    onClick={() => handleRunSampleCode(activeQuestion)}
                                                >
                                                    {runningCode ? "Running..." : "▶ Run Code"}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="coding-editor-body">
                                            <div className="coding-gutter">
                                                {Array.from({ length: lineCount }, (_, i) => (
                                                    <div key={i}>{i + 1}</div>
                                                ))}
                                            </div>
                                            <textarea
                                                className="coding-textarea"
                                                spellCheck="false"
                                                rows={12}
                                                value={activeCodeEntry.code}
                                                onChange={(e) =>
                                                    handleCodeChange(
                                                        activeQuestion._id,
                                                        "code",
                                                        e.target.value
                                                    )
                                                }
                                            />
                                        </div>

                                        <div className="coding-console">
                                            <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "6px" }}>
                                                SAMPLE TEST RESULTS
                                            </div>
                                            {!activeConsole && (
                                                <div>Click <strong>Run Code</strong> to test against sample cases.</div>
                                            )}
                                            {activeConsole?.loading && <div>Executing sample test cases...</div>}
                                            {activeConsole?.error && (
                                                <div style={{ color: "#fda4af" }}>{activeConsole.error}</div>
                                            )}
                                            {activeConsole && !activeConsole.loading && !activeConsole.error && (
                                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                                    <div style={{ color: "#7dd3fc", fontWeight: 700 }}>
                                                        Passed {activeConsole.passedCount} / {activeConsole.totalCount} sample tests ({activeConsole.executionMs}ms)
                                                    </div>
                                                    {(activeConsole.results || []).map((r) => (
                                                        <div
                                                            key={r.index}
                                                            style={{
                                                                padding: "6px 8px",
                                                                borderRadius: "6px",
                                                                background: r.passed
                                                                    ? "rgba(16,185,129,0.14)"
                                                                    : "rgba(244,63,94,0.14)",
                                                                color: r.passed ? "#6ee7b7" : "#fda4af"
                                                            }}
                                                        >
                                                            {r.passed ? "✓" : "✗"} Test #{r.index} — Expected:{" "}
                                                            <code>{r.expectedOutput}</code> | Got:{" "}
                                                            <code>{r.actualOutput || r.error || "(empty)"}</code>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <h2 style={{ fontSize: "19px", marginBottom: "16px", lineHeight: 1.45 }}>
                                        {activeQuestion.questionText}
                                    </h2>

                                    {(activeQuestion.options || []).map((option, optionIndex) => (
                                        <label
                                            key={optionIndex}
                                            className="radio-option"
                                            style={
                                                answers[activeQuestion._id] === optionIndex
                                                    ? {
                                                        borderColor: "var(--et-primary)",
                                                        background: "var(--et-primary-soft)"
                                                    }
                                                    : undefined
                                            }
                                        >
                                            <input
                                                type="radio"
                                                name={activeQuestion._id}
                                                checked={answers[activeQuestion._id] === optionIndex}
                                                onChange={() =>
                                                    handleAnswer(activeQuestion._id, optionIndex)
                                                }
                                            />
                                            <span>{option}</span>
                                        </label>
                                    ))}
                                </>
                            )}
                        </div>
                    )}

                    {/* Bottom Prev/Next Navigation */}
                    <div className="exam-footer-nav">
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            <button
                                type="button"
                                className="btn-secondary-sm"
                                disabled={currentIndex === 0}
                                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                            >
                                ← Previous
                            </button>
                            <button
                                type="button"
                                className="btn-secondary-sm"
                                onClick={() =>
                                    setMarkedReview((prev) => ({
                                        ...prev,
                                        [activeQuestion._id]: !prev[activeQuestion._id]
                                    }))
                                }
                            >
                                {markedReview[activeQuestion?._id]
                                    ? "⚑ Unmark Review"
                                    : "⚑ Mark for Review"}
                            </button>
                        </div>

                        {currentIndex < questions.length - 1 ? (
                            <button
                                type="button"
                                className="btn-primary-sm"
                                onClick={() =>
                                    setCurrentIndex((i) =>
                                        Math.min(questions.length - 1, i + 1)
                                    )
                                }
                            >
                                Next Question →
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="btn-primary-sm"
                                disabled={submitting}
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            "Submit your assessment now? You cannot change answers after submitting."
                                        )
                                    ) {
                                        handleSubmit();
                                    }
                                }}
                            >
                                {submitting ? "Submitting..." : "Finish & Submit"}
                            </button>
                        )}
                    </div>
                </main>

                {/* Right Question Palette */}
                <aside className="exam-palette">
                    <div>
                        <h3 style={{ margin: 0, fontSize: "13px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                            Question Palette
                        </h3>
                        <p className="helper-text" style={{ margin: "4px 0 0", fontSize: "12px" }}>
                            {answeredCount} of {questions.length} answered
                        </p>
                    </div>

                    <div className="exam-palette-grid">
                        {questions.map((q, idx) => {
                            const isCurrent = idx === currentIndex;
                            const isRev = Boolean(markedReview[q._id]);
                            const isAns =
                                q.type === "coding"
                                    ? Boolean((codeAnswers[q._id]?.code || "").trim())
                                    : answers[q._id] !== undefined;

                            let cls = "exam-palette-btn";
                            if (isCurrent) cls += " current";
                            else if (isRev) cls += " review";
                            else if (q.type === "coding") cls += " coding";
                            else if (isAns) cls += " answered";

                            return (
                                <button
                                    key={q._id}
                                    type="button"
                                    className={cls}
                                    title={q.type === "coding" ? "Coding Question" : `Question ${idx + 1}`}
                                    onClick={() => setCurrentIndex(idx)}
                                >
                                    {q.type === "coding" ? "</>" : idx + 1}
                                </button>
                            );
                        })}
                    </div>

                    <div className="info-banner" style={{ flexDirection: "column", alignItems: "flex-start", gap: "6px", fontSize: "12px" }}>
                        <strong>🛡 Proctoring Shield</strong>
                        <span>Full-Screen Lock: <strong>Active</strong></span>
                        <span>Back Button: <strong>Blocked</strong></span>
                        <span>Tab Switch Guard: <strong>Active</strong></span>
                        <span>Strikes: <strong>{violationCount} / {MAX_VIOLATIONS}</strong></span>
                    </div>
                </aside>
            </div>

            {/* Proctoring Warning / Auto-Submit Modal */}
            {warningModal && (
                <div className="exam-modal-backdrop">
                    <div className="exam-modal-card">
                        <div style={{ fontSize: "38px" }}>
                            {warningModal.fatal ? "🚨" : "⚠️"}
                        </div>
                        <span
                            className={`status-pill ${
                                warningModal.fatal ? "status-rejected" : "status-pending"
                            }`}
                            style={{ alignSelf: "center" }}
                        >
                            {warningModal.fatal
                                ? `Violation ${warningModal.count} / ${MAX_VIOLATIONS} • Auto-Submitting`
                                : `Warning ${warningModal.count} of ${MAX_VIOLATIONS}`}
                        </span>
                        <h3 style={{ margin: 0, fontSize: "18px" }}>
                            {warningModal.fatal
                                ? "Maximum Warnings Reached"
                                : "Exam Rule Violation Detected"}
                        </h3>
                        <p className="helper-text" style={{ margin: 0 }}>
                            {warningModal.message}
                        </p>
                        {!warningModal.fatal && (
                            <button
                                type="button"
                                className="btn-primary-sm"
                                onClick={enterFullscreenAndStart}
                            >
                                Return to Full-Screen Exam
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default TakeAssessment;
