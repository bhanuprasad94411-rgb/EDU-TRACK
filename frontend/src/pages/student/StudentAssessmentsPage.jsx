import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck, Clock, CheckCircle2, PlayCircle, Lock } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';
import CameraProctor from '../../components/CameraProctor';

export default function StudentAssessmentsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmItem, setConfirmItem] = useState(null);
  const [faceStatus, setFaceStatus] = useState('initializing');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const getWindowState = (a) => {
    const fromMs = a.availableFrom ? new Date(a.availableFrom).getTime() : null;
    const untilMs = a.availableUntil ? new Date(a.availableUntil).getTime() : null;
    if (fromMs && nowMs < fromMs) return { state: 'upcoming', fromMs, untilMs };
    if (untilMs && nowMs >= untilMs) return { state: 'closed', fromMs, untilMs };
    if (untilMs) {
      const minsLeft = Math.max(0, Math.floor((untilMs - nowMs) / 60000));
      if (minsLeft < (a.durationMinutes || 15)) {
        return { state: 'closing_soon', minsLeft, fromMs, untilMs };
      }
    }
    return { state: 'open', fromMs, untilMs };
  };

  const fmtDateTime = (ms) =>
    new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  useEffect(() => {
    api
      .get('/assessments')
      .then((res) => setAssessments(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const launchExamInFullscreen = async (assessmentId) => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch (_err) {
      // Proceed even if browser blocks programmatic fullscreen
    }
    navigate(`/student/assessments/${assessmentId}/take`);
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Available Assessments</h1>
          <p>Read instructions carefully before starting. Timers continue running even if you refresh.</p>
        </div>
      </div>

      {assessments.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ClipboardCheck}
            title="No published assessments"
            description="Check back later when your instructor publishes new quizzes."
          />
        </div>
      ) : (
        <div className="course-grid">
          {assessments.map((a) => {
            const done = Boolean(a.myResult);
            const inProgress = a.myAttempt?.status === 'in_progress' && !done;
            const win = getWindowState(a);
            const hasWindow = Boolean(win.fromMs || win.untilMs);
            return (
              <div key={a._id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="flex-row flex-wrap" style={{ justifyContent: 'space-between', gap: 6 }}>
                  <span className="badge badge-primary">{a.course?.code}</span>
                  {done ? (
                    a.myResult.resultsReleased ? (
                      <span className={`badge ${a.myResult.passed ? 'badge-success' : 'badge-danger'}`}>
                        <CheckCircle2 size={13} /> {a.myResult.percentage}% · {a.myResult.passed ? 'Pass' : 'Fail'}
                      </span>
                    ) : (
                      <span className="badge badge-warning">
                        <CheckCircle2 size={13} /> Submitted · Pending Result
                      </span>
                    )
                  ) : inProgress ? (
                    <span className="badge badge-warning">In Progress</span>
                  ) : win.state === 'upcoming' ? (
                    <span className="badge badge-warning">Upcoming</span>
                  ) : win.state === 'closed' ? (
                    <span className="badge badge-danger">Window Closed</span>
                  ) : win.state === 'closing_soon' ? (
                    <span className="badge badge-warning">Closing Soon</span>
                  ) : (
                    <span className="badge badge-success">Open Now</span>
                  )}
                </div>

                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>{a.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                    {a.description || a.course?.title}
                  </p>
                </div>

                {hasWindow && !done && (
                  <div
                    style={{
                      fontSize: 12,
                      color: '#475569',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 10,
                      padding: '8px 10px',
                      display: 'grid',
                      gap: 3,
                    }}
                  >
                    {win.fromMs && (
                      <div>
                        Opens: <strong>{fmtDateTime(win.fromMs)}</strong>
                      </div>
                    )}
                    {win.untilMs && (
                      <div>
                        Closes: <strong>{fmtDateTime(win.untilMs)}</strong>
                      </div>
                    )}
                    {win.state === 'closing_soon' && (
                      <div style={{ color: '#b45309', fontWeight: 600 }}>
                        Only {win.minsLeft} min left before closing — timer will cap at close time.
                      </div>
                    )}
                  </div>
                )}

                <div className="flex-row flex-wrap" style={{ fontSize: 12, color: '#475569', gap: 12, marginTop: 'auto' }}>
                  <span><Clock size={13} /> {a.durationMinutes} min</span>
                  <span>{a.questionCount} questions</span>
                  <span>Pass: {a.passingMarks}/{a.totalMarks}</span>
                </div>

                {done ? (
                  <Link to={`/student/results/${a.myResult._id}`} className="btn btn-secondary btn-sm">
                    {a.myResult.resultsReleased ? 'View Result & Answer Key' : 'Submission Status'}
                  </Link>
                ) : inProgress ? (
                  <button
                    className="btn btn-sm btn-purple"
                    onClick={() => launchExamInFullscreen(a._id)}
                  >
                    <PlayCircle size={15} /> Resume Assessment
                  </button>
                ) : win.state === 'upcoming' ? (
                  <button className="btn btn-sm btn-secondary" disabled>
                    <Lock size={14} /> Opens {fmtDateTime(win.fromMs)}
                  </button>
                ) : win.state === 'closed' ? (
                  <button className="btn btn-sm btn-secondary" disabled>
                    <Lock size={14} /> Window Closed
                  </button>
                ) : (
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => setConfirmItem(a)}
                  >
                    <PlayCircle size={15} />{' '}
                    {win.state === 'closing_soon'
                      ? `Start (${win.minsLeft} min left)`
                      : 'Start Assessment'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(confirmItem)}
        onClose={() => {
          setConfirmItem(null);
          setFaceStatus('initializing');
        }}
        title={`Start: ${confirmItem?.title || ''}`}
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => {
                setConfirmItem(null);
                setFaceStatus('initializing');
              }}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={faceStatus !== 'ok'}
              title={faceStatus !== 'ok' ? 'Center your face in the camera to start' : 'Start exam'}
              onClick={() => {
                const id = confirmItem._id;
                setConfirmItem(null);
                setFaceStatus('initializing');
                launchExamInFullscreen(id);
              }}
            >
              {faceStatus === 'ok' ? 'Begin Timed Assessment' : 'Verify Face to Start'}
            </button>
          </>
        }
      >
        <div className="alert-banner alert-info">
          <Clock size={18} style={{ flexShrink: 0 }} />
          <span>
            You have <strong>{confirmItem?.durationMinutes} minutes</strong> to answer{' '}
            <strong>{confirmItem?.questionCount} questions</strong>. The countdown timer is stored
            on the server and persists after page refresh.
          </span>
        </div>

        <ul style={{ fontSize: 13, color: '#475569', paddingLeft: 18, marginBottom: 12 }}>
          <li>Passing marks: {confirmItem?.passingMarks} / {confirmItem?.totalMarks}</li>
          <li>The exam automatically opens in <strong>full-screen mode</strong> with <strong>live camera face monitoring</strong>.</li>
          <li>Exiting full screen, switching tabs, leaving the camera frame, or turning your head away counts as a violation — <strong>3 violations will auto-submit and close your exam.</strong></li>
          <li>Duplicate submissions are strictly prevented.</li>
        </ul>

        {confirmItem && (
          <CameraProctor
            active={Boolean(confirmItem)}
            compact
            onStatusChange={setFaceStatus}
          />
        )}

        <div
          className={`alert-banner ${faceStatus === 'ok' ? 'alert-success' : 'alert-warning'}`}
          style={{ marginTop: 12, marginBottom: 0, fontSize: 13 }}
        >
          {faceStatus === 'ok'
            ? 'Face verified! You are centered and ready to begin the exam.'
            : faceStatus === 'initializing'
            ? 'Allow camera access and wait a moment for face detection to initialize...'
            : faceStatus === 'error'
            ? 'Camera access is required for verification. Please allow camera permission and retry.'
            : 'Position your face clearly in the center of the camera (single face, looking forward) to unlock the exam.'}
        </div>
      </Modal>
    </div>
  );
}
