import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck, Clock, CheckCircle2, PlayCircle } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

export default function StudentAssessmentsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmItem, setConfirmItem] = useState(null);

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
            return (
              <div key={a._id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="flex-row" style={{ justifyContent: 'space-between' }}>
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
                  ) : (
                    <span className="badge badge-info">{a.difficulty}</span>
                  )}
                </div>

                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>{a.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                    {a.description || a.course?.title}
                  </p>
                </div>

                <div className="flex-row flex-wrap" style={{ fontSize: 12, color: '#475569', gap: 12, marginTop: 'auto' }}>
                  <span><Clock size={13} /> {a.durationMinutes} min</span>
                  <span>{a.questionCount} questions</span>
                  <span>Pass: {a.passingMarks}/{a.totalMarks}</span>
                </div>

                {done ? (
                  <Link to={`/student/results/${a.myResult._id}`} className="btn btn-secondary btn-sm">
                    {a.myResult.resultsReleased ? 'View Result & Answer Key' : 'Submission Status'}
                  </Link>
                ) : (
                  <button
                    className={`btn btn-sm ${inProgress ? 'btn-purple' : 'btn-primary'}`}
                    onClick={() => (inProgress ? launchExamInFullscreen(a._id) : setConfirmItem(a))}
                  >
                    <PlayCircle size={15} /> {inProgress ? 'Resume Assessment' : 'Start Assessment'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(confirmItem)}
        onClose={() => setConfirmItem(null)}
        title={`Start: ${confirmItem?.title || ''}`}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setConfirmItem(null)}>Cancel</button>
            <button
              className="btn btn-primary"
              onClick={() => {
                const id = confirmItem._id;
                setConfirmItem(null);
                launchExamInFullscreen(id);
              }}
            >
              Begin Timed Assessment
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
        <p style={{ fontSize: 14, color: '#334155', lineHeight: 1.6 }}>
          {confirmItem?.instructions}
        </p>
        <ul style={{ fontSize: 13, color: '#475569', paddingLeft: 18 }}>
          <li>Passing marks: {confirmItem?.passingMarks} / {confirmItem?.totalMarks}</li>
          <li>The exam automatically opens in <strong>full-screen mode</strong> with <strong>live camera face monitoring</strong>.</li>
          <li>Exiting full screen, switching tabs, leaving the camera frame, or turning your head away counts as a violation — <strong>3 violations will auto-submit and close your exam.</strong></li>
          <li>Each question has 4 options with one correct answer.</li>
          <li>Your assessment will automatically submit when the timer reaches 00:00.</li>
          <li>Duplicate submissions are strictly prevented.</li>
        </ul>
      </Modal>
    </div>
  );
}
