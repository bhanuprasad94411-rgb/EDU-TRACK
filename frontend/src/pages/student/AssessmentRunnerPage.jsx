import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  Maximize2,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/UI';

const LETTERS = ['A', 'B', 'C', 'D'];
const MAX_VIOLATIONS = 3;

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

  // Full-screen & violation proctoring state
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [proctoringActive, setProctoringActive] = useState(false);
  const [violations, setViolations] = useState(0);
  const [warningModal, setWarningModal] = useState(null); // { count, reason }

  const submittedRef = useRef(false);
  const expiresMsRef = useRef(null);
  const clockSkewRef = useRef(0);
  const answersRef = useRef({});
  const lastViolationAtRef = useRef(0);
  const violationsRef = useRef(0);
  const proctoringRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    violationsRef.current = violations;
  }, [violations]);

  useEffect(() => {
    proctoringRef.current = proctoringActive;
  }, [proctoringActive]);

  const exitFullscreenSafe = () => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const doSubmit = useCallback(
    async (isAuto = false, reasonMessage = null) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setWarningModal(null);
      setSubmitting(true);
      exitFullscreenSafe();
      try {
        const payload = Object.entries(answersRef.current).map(([questionId, selectedOptionIndex]) => ({
          questionId,
          selectedOptionIndex,
        }));
        const res = await api.post(`/assessments/${id}/submit`, {
          answers: payload,
          autoSubmitted: isAuto,
        });
        if (reasonMessage) {
          toast.error(reasonMessage);
        } else {
          toast.success(res.data.message);
        }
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
    [id, navigate, toast]
  );

  const registerViolation = useCallback(
    (reason) => {
      if (submittedRef.current || !proctoringRef.current) return;
      const now = Date.now();
      // Debounce simultaneous events (e.g. exiting fullscreen also triggering visibility/blur)
      if (now - lastViolationAtRef.current < 1500) return;
      lastViolationAtRef.current = now;

      const nextCount = violationsRef.current + 1;
      violationsRef.current = nextCount;
      setViolations(nextCount);

      if (nextCount >= MAX_VIOLATIONS) {
        doSubmit(
          true,
          `Exam auto-submitted after ${MAX_VIOLATIONS} violations (${reason}).`
        );
      } else {
        setWarningModal({ count: nextCount, reason });
        toast.warning(
          `Warning ${nextCount}/${MAX_VIOLATIONS}: ${reason}. Auto-submit on violation ${MAX_VIOLATIONS}.`
        );
      }
    },
    [doSubmit, toast]
  );

  const enterFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      }
      setIsFullscreen(true);
      setProctoringActive(true);
      setWarningModal(null);
      toast.success('Full-screen exam mode enabled. Exiting or switching tabs counts as a violation.');
    } catch (_err) {
      // Some browsers/mobile devices restrict fullscreen; still allow opting into tab-switch proctoring
      setProctoringActive(true);
      setWarningModal(null);
      toast.warning('Full-screen is not supported by this browser. Tab-switch monitoring is active.');
    }
  };

  // Monitor fullscreen exits, tab switching, and window blur once proctoring is enabled
  useEffect(() => {
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active && proctoringRef.current && !submittedRef.current) {
        registerViolation('Exited full-screen mode');
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && proctoringRef.current && !submittedRef.current) {
        registerViolation('Switched tab or minimized browser');
      }
    };

    const onBlur = () => {
      if (proctoringRef.current && !submittedRef.current) {
        registerViolation('Left the exam window');
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [registerViolation]);

  // Clean up fullscreen when leaving the runner page
  useEffect(() => () => exitFullscreenSafe(), []);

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
            <div className="flex-row flex-wrap" style={{ gap: 8 }}>
              <span className="badge badge-primary">{session.assessment.course?.code}</span>
              <span style={{ fontSize: 13, color: '#64748b' }}>
                Question {currentIdx + 1} of {questions.length}
              </span>
              {proctoringActive && (
                <span className={`badge ${violations === 0 ? 'badge-success' : 'badge-danger'}`}>
                  {violations === 0 ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
                  Violations: {violations}/{MAX_VIOLATIONS}
                </span>
              )}
            </div>
            <h2 style={{ margin: '6px 0 0', fontSize: 20 }}>{session.assessment.title}</h2>
          </div>

          <div className="flex-row flex-wrap" style={{ gap: 10 }}>
            {!isFullscreen ? (
              <button
                type="button"
                className="btn btn-purple btn-sm"
                onClick={enterFullscreen}
              >
                <Maximize2 size={15} /> Enable Full Screen
              </button>
            ) : (
              <span className="badge badge-success" style={{ padding: '7px 12px' }}>
                <ShieldCheck size={14} /> Full Screen Active
              </span>
            )}

            <div className={`timer-pill ${isUrgent ? 'urgent' : ''}`}>
              <Clock size={18} />
              <span>{remaining !== null ? formatTime(remaining) : '--:--'}</span>
            </div>
          </div>
        </div>
      </div>

      {!proctoringActive && (
        <div className="alert-banner alert-info" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="flex-row">
            <Maximize2 size={18} style={{ flexShrink: 0 }} />
            <span>
              Enable <strong>Full-Screen Exam Mode</strong> for a distraction-free test. Once enabled,
              exiting full screen or switching tabs is recorded — <strong>3 violations will auto-submit your exam.</strong>
            </span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={enterFullscreen}>
            Enter Full Screen
          </button>
        </div>
      )}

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

      {/* Violation Warning Overlay */}
      {warningModal && (
        <div className="modal-backdrop" style={{ zIndex: 300 }}>
          <div className="modal-panel" style={{ maxWidth: 460 }}>
            <div className="modal-header" style={{ background: '#fef2f2', borderBottomColor: '#fecaca' }}>
              <h3 className="flex-row" style={{ color: '#b91c1c', gap: 8 }}>
                <ShieldAlert size={20} /> Violation Warning ({warningModal.count}/{MAX_VIOLATIONS})
              </h3>
            </div>
            <div className="modal-body">
              <p style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600, color: '#0f172a' }}>
                Detected: {warningModal.reason}
              </p>
              <p style={{ margin: 0, fontSize: 14, color: '#475569', lineHeight: 1.6 }}>
                You have{' '}
                <strong style={{ color: '#dc2626' }}>
                  {MAX_VIOLATIONS - warningModal.count}{' '}
                  {MAX_VIOLATIONS - warningModal.count === 1 ? 'chance' : 'chances'} remaining
                </strong>
                . On violation <strong>{MAX_VIOLATIONS}</strong>, your assessment will be{' '}
                <strong>automatically submitted</strong> with your saved answers.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={enterFullscreen}
              >
                <Maximize2 size={15} /> Return to Full Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
