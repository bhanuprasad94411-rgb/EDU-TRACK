import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, ChevronLeft, ChevronRight, Send, AlertTriangle } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/UI';

const LETTERS = ['A', 'B', 'C', 'D'];

const formatTime = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

export default function AssessmentRunnerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [remaining, setRemaining] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const submittedRef = useRef(false);
  const expiresMsRef = useRef(null);
  const clockSkewRef = useRef(0);

  const doSubmit = useCallback(
    async (isAuto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        const payload = Object.entries(answers).map(([questionId, selectedOptionIndex]) => ({
          questionId,
          selectedOptionIndex,
        }));
        const res = await api.post(`/assessments/${id}/submit`, {
          answers: payload,
          autoSubmitted: isAuto,
        });
        toast.success(res.data.message);
        navigate(`/student/results/${res.data.resultId}`, { replace: true });
      } catch (err) {
        if (err.response?.data?.resultId) {
          navigate(`/student/results/${err.response.data.resultId}`, { replace: true });
          return;
        }
        submittedRef.current = false;
        toast.error(getErrorMessage(err));
        setSubmitting(false);
      }
    },
    [id, answers, navigate, toast]
  );

  useEffect(() => {
    const startOrResume = async () => {
      try {
        const res = await api.post(`/assessments/${id}/start`);
        if (res.data.autoSubmitted && res.data.resultId) {
          toast.warning(res.data.message);
          navigate(`/student/results/${res.data.resultId}`, { replace: true });
          return;
        }
        const data = res.data.data;
        setSession(data);

        // Compute server clock offset so timer stays accurate across refreshes
        const serverNowMs = new Date(data.serverNow).getTime();
        clockSkewRef.current = serverNowMs - Date.now();
        expiresMsRef.current = new Date(data.expiresAt).getTime();
        setRemaining(data.remainingSeconds);

        const initial = {};
        for (const a of data.savedAnswers || []) {
          initial[String(a.question)] = a.selectedOptionIndex;
        }
        setAnswers(initial);
      } catch (err) {
        if (err.response?.data?.resultId) {
          toast.info(err.response.data.message);
          navigate(`/student/results/${err.response.data.resultId}`, { replace: true });
          return;
        }
        toast.error(getErrorMessage(err));
        navigate('/student/assessments', { replace: true });
      } finally {
        setLoading(false);
      }
    };
    startOrResume();
  }, [id, navigate, toast]);

  // Countdown tick based on server expiresAt
  useEffect(() => {
    if (!expiresMsRef.current) return;
    const interval = setInterval(() => {
      const approxServerNow = Date.now() + clockSkewRef.current;
      const secs = Math.max(0, Math.floor((expiresMsRef.current - approxServerNow) / 1000));
      setRemaining(secs);
      if (secs <= 0 && !submittedRef.current) {
        clearInterval(interval);
        doSubmit(true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [session, doSubmit]);

  const selectOption = async (questionId, idx) => {
    setAnswers((prev) => ({ ...prev, [questionId]: idx }));
    try {
      await api.put(`/assessments/${id}/attempt/progress`, {
        questionId,
        selectedOptionIndex: idx,
      });
    } catch (err) {
      if (err.response?.data?.autoSubmitted && err.response?.data?.resultId) {
        toast.warning(err.response.data.message);
        navigate(`/student/results/${err.response.data.resultId}`, { replace: true });
      }
    }
  };

  if (loading) return <LoadingSpinner label="Preparing secure assessment session..." />;
  if (!session) return null;

  const questions = session.questions || [];
  const q = questions[currentIdx];
  const answeredCount = Object.values(answers).filter((v) => v !== null && v !== undefined).length;
  const isUrgent = remaining !== null && remaining <= 120;

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="flex-row flex-wrap" style={{ justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="flex-row" style={{ gap: 8 }}>
              <span className="badge badge-primary">{session.assessment.course?.code}</span>
              <span style={{ fontSize: 13, color: '#64748b' }}>
                Question {currentIdx + 1} of {questions.length}
              </span>
            </div>
            <h2 style={{ margin: '6px 0 0', fontSize: 20 }}>{session.assessment.title}</h2>
          </div>

          <div className={`timer-pill ${isUrgent ? 'urgent' : ''}`}>
            <Clock size={18} />
            <span>{remaining !== null ? formatTime(remaining) : '--:--'}</span>
          </div>
        </div>
      </div>

      {isUrgent && (
        <div className="alert-banner alert-danger">
          <AlertTriangle size={18} />
          <span>Less than 2 minutes remaining! Your answers are auto-saved and will submit automatically when time ends.</span>
        </div>
      )}

      <div className="runner-grid">
        <div className="card">
          {q ? (
            <>
              <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
                <span className="badge badge-neutral">{q.topic?.title || 'General'}</span>
                <span className="badge badge-info">{q.difficulty} · {q.marks || 1} mark(s)</span>
              </div>

              <h3 style={{ margin: '0 0 20px', fontSize: 18, lineHeight: 1.5 }}>{q.questionText}</h3>

              <div>
                {q.options.map((opt, idx) => {
                  const selected = answers[q._id] === idx;
                  return (
                    <div
                      key={idx}
                      className={`option-card ${selected ? 'selected' : ''}`}
                      onClick={() => selectOption(q._id, idx)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && selectOption(q._id, idx)}
                    >
                      <div className="option-letter">{LETTERS[idx]}</div>
                      <span style={{ fontSize: 15 }}>{opt}</span>
                    </div>
                  );
                })}
              </div>

              <div className="flex-row" style={{ justifyContent: 'space-between', marginTop: 24 }}>
                <button
                  className="btn btn-secondary"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => i - 1)}
                >
                  <ChevronLeft size={16} /> Previous
                </button>

                {currentIdx < questions.length - 1 ? (
                  <button
                    className="btn btn-primary"
                    onClick={() => setCurrentIdx((i) => i + 1)}
                  >
                    Next <ChevronRight size={16} />
                  </button>
                ) : (
                  <button
                    className="btn btn-success"
                    disabled={submitting}
                    onClick={() => {
                      if (window.confirm(`Submit assessment now? (${answeredCount}/${questions.length} answered)`)) {
                        doSubmit(false);
                      }
                    }}
                  >
                    <Send size={16} /> {submitting ? 'Submitting...' : 'Submit Assessment'}
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>No questions found in this assessment.</p>
          )}
        </div>

        <div className="card">
          <h4 style={{ margin: '0 0 6px' }}>Question Palette</h4>
          <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748b' }}>
            Answered: <strong>{answeredCount}</strong> · Unanswered:{' '}
            <strong>{questions.length - answeredCount}</strong>
          </p>

          <div className="q-palette">
            {questions.map((item, idx) => {
              const isCurrent = idx === currentIdx;
              const isAns = answers[item._id] !== null && answers[item._id] !== undefined;
              return (
                <button
                  key={item._id}
                  className={`q-num-btn ${isCurrent ? 'current' : isAns ? 'answered' : ''}`}
                  onClick={() => setCurrentIdx(idx)}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button
            className="btn btn-success"
            style={{ width: '100%', marginTop: 20 }}
            disabled={submitting}
            onClick={() => {
              if (window.confirm(`Submit assessment now? (${answeredCount}/${questions.length} answered)`)) {
                doSubmit(false);
              }
            }}
          >
            <Send size={16} /> {submitting ? 'Submitting...' : 'Finish & Submit'}
          </button>
        </div>
      </div>
    </div>
  );
}
