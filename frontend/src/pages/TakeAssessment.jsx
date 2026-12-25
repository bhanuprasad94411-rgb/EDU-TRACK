
import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import API from "../services/api";
import "../styles/assessments.css";

const TakeAssessment = () => {
    const { assessmentId } = useParams();
    const navigate = useNavigate();
    const draftKey = `edutrack_answers_${assessmentId}`;
    const hasAutoSubmittedRef = useRef(false);

    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState(() => {
        try {
            const saved = localStorage.getItem(draftKey);
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    });
    const [timeLeft, setTimeLeft] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const startTest = async () => {
            try {
                const response = await API.post(
                    `/assessments/${assessmentId}/start`
                );

                setQuestions(response.data.questions || []);

                const expiresAt = new Date(
                    response.data.expiresAt
                ).getTime();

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

    useEffect(() => {
        if (loading || timeLeft <= 0) return;

        const timer = setInterval(() => {
            setTimeLeft((previous) => Math.max(0, previous - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, [loading, timeLeft]);

    const handleAnswer = (questionId, optionIndex) => {
        setAnswers((previous) => {
            const updated = {
                ...previous,
                [questionId]: optionIndex
            };
            try {
                localStorage.setItem(draftKey, JSON.stringify(updated));
            } catch {
                // Ignore storage quota errors
            }
            return updated;
        });
    };

    const handleSubmit = useCallback(async () => {
        if (submitting) return;

        setSubmitting(true);
        setError("");

        try {
            const formattedAnswers = Object.entries(answers).map(
                ([questionId, selectedOption]) => ({
                    question: questionId,
                    selectedOption: Number(selectedOption)
                })
            );

            await API.post(
                `/assessments/${assessmentId}/submit`,
                { answers: formattedAnswers }
            );

            try {
                localStorage.removeItem(draftKey);
            } catch {
                // Ignore storage errors
            }

            alert("Assessment submitted successfully!");
            navigate("/student/assessments");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit assessment."
            );
        } finally {
            setSubmitting(false);
        }
    }, [assessmentId, answers, draftKey, submitting, navigate]);

    useEffect(() => {
        if (
            !loading &&
            timeLeft === 0 &&
            questions.length > 0 &&
            !hasAutoSubmittedRef.current
        ) {
            hasAutoSubmittedRef.current = true;
            handleSubmit();
        }
    }, [timeLeft, loading, questions.length, handleSubmit]);

    if (loading) {
        return (
            <AppLayout breadcrumb="Student / Take Assessment" title="Take Assessment">
                <div className="courses-section">
                    <p className="helper-text">Loading assessment...</p>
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

    return (
        <AppLayout
            breadcrumb="Student / Take Assessment"
            title="Take Assessment"
            subtitle="Your selected answers are auto-saved locally while the timer runs."
            actions={
                <>
                    <span className="timer-pill">
                        ⏱ {Math.floor(timeLeft / 60)}:
                        {String(timeLeft % 60).padStart(2, "0")}
                    </span>
                    <button
                        type="button"
                        className="btn-secondary-sm"
                        onClick={() => navigate("/student/assessments")}
                    >
                        ← Back
                    </button>
                </>
            }
        >
            {error && <p className="error-message">{error}</p>}

            {questions.map((question, index) => (
                <section className="courses-section" key={question._id}>
                    <h2>{index + 1}. {question.questionText}</h2>

                    {question.options.map((option, optionIndex) => (
                        <label key={optionIndex} className="radio-option">
                            <input
                                type="radio"
                                name={question._id}
                                checked={answers[question._id] === optionIndex}
                                onChange={() =>
                                    handleAnswer(question._id, optionIndex)
                                }
                            />
                            <span>{option}</span>
                        </label>
                    ))}
                </section>
            ))}

            <div>
                <button
                    type="button"
                    className="btn-primary-sm"
                    onClick={handleSubmit}
                    disabled={submitting || timeLeft === 0}
                >
                    {submitting ? "Submitting..." : "Submit Assessment"}
                </button>
            </div>
        </AppLayout>
    );
};

export default TakeAssessment;
