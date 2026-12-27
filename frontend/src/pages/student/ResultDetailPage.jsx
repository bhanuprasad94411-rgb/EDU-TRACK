import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, Lock, Lightbulb } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/UI';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function ResultDetailPage() {
  const { resultId } = useParams();
  const toast = useToast();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/assessments/results/${resultId}`)
      .then((res) => setResult(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [resultId, toast]);

  if (loading) return <LoadingSpinner />;
  if (!result) return null;

  if (!result.resultsReleased && !result.canRevealAnswers) {
    return (
      <div>
        <Link to="/student/results" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
          <ArrowLeft size={16} /> Back to My Results
        </Link>

        <div className="card" style={{ borderTop: '4px solid #d97706', textAlign: 'center', padding: '48px 28px' }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: '#fffbeb',
              color: '#d97706',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 18px',
            }}
          >
            <Lock size={28} />
          </div>
          <div className="flex-row" style={{ justifyContent: 'center', gap: 8, marginBottom: 10 }}>
            <span className="badge badge-primary">{result.course?.code}</span>
            <span className="badge badge-warning">Pending Instructor Release</span>
          </div>
          <h1 style={{ margin: '0 0 10px', fontSize: 24 }}>{result.assessment?.title}</h1>
          <p style={{ margin: '0 auto 8px', maxWidth: 520, color: '#475569', fontSize: 15, lineHeight: 1.6 }}>
            Your assessment has been submitted successfully! Your <strong>marks</strong>,{' '}
            <strong>topic-wise performance</strong>, and <strong>answer key</strong> will appear here
            as soon as the instructor releases the results.
          </p>
          <p style={{ margin: '0 0 24px', color: '#64748b', fontSize: 13 }}>
            Submitted on {new Date(result.gradedAt).toLocaleString()} · {result.totalQuestions} questions
          </p>
          <div className="flex-row" style={{ justifyContent: 'center', gap: 10 }}>
            <Link to="/student/assessments" className="btn btn-primary btn-sm">
              Back to Assessments
            </Link>
            <Link to="/student/results" className="btn btn-secondary btn-sm">
              View All Submissions
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasWeak = (result.topicBreakdown || []).some((t) => t.percentage < 50);

  return (
    <div>
      <Link to="/student/results" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={16} /> Back to My Results
      </Link>

      <div
        className="card"
        style={{
          marginBottom: 20,
          borderTop: `4px solid ${result.passed ? '#059669' : '#dc2626'}`,
        }}
      >
        <div className="flex-row flex-wrap" style={{ justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="flex-row" style={{ gap: 8, marginBottom: 8 }}>
              <span className="badge badge-primary">{result.course?.code}</span>
              <span className={`badge ${result.passed ? 'badge-success' : 'badge-danger'}`}>
                {result.passed ? 'PASSED' : 'FAILED'}
              </span>
            </div>
            <h1 style={{ margin: '0 0 4px', fontSize: 24 }}>{result.assessment?.title}</h1>
            <div style={{ fontSize: 13, color: '#64748b' }}>
              Graded on {new Date(result.gradedAt).toLocaleString()}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 42, fontWeight: 800, color: result.passed ? '#059669' : '#dc2626', lineHeight: 1 }}>
              {result.percentage}%
            </div>
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
              {result.obtainedMarks} / {result.totalMarks} marks (pass: {result.passingMarks})
            </div>
          </div>
        </div>

        <div className="stats-grid" style={{ marginTop: 22, marginBottom: 0 }}>
          <div style={{ padding: 14, background: '#f8fafc', borderRadius: 10 }}>
            <div style={{ fontSize: 12, color: '#64748b' }}>Total Questions</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{result.totalQuestions}</div>
          </div>
          <div style={{ padding: 14, background: '#ecfdf5', borderRadius: 10 }}>
            <div style={{ fontSize: 12, color: '#065f46' }}>Correct Answers</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#059669' }}>{result.correctCount}</div>
          </div>
          <div style={{ padding: 14, background: '#fef2f2', borderRadius: 10 }}>
            <div style={{ fontSize: 12, color: '#991b1b' }}>Incorrect Answers</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#dc2626' }}>{result.incorrectCount}</div>
          </div>
          <div style={{ padding: 14, background: '#fffbeb', borderRadius: 10 }}>
            <div style={{ fontSize: 12, color: '#92400e' }}>Unanswered</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#d97706' }}>{result.unansweredCount}</div>
          </div>
        </div>
      </div>

      {hasWeak && (
        <div className="alert-banner alert-warning" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="flex-row">
            <Lightbulb size={18} />
            <span>
              We detected one or more topics below 50%. Personalized study materials have been added to your recommendations!
            </span>
          </div>
          <Link to="/student/recommendations" className="btn btn-secondary btn-sm">
            View Recommendations
          </Link>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <h3 className="card-title" style={{ marginBottom: 16 }}>Topic-wise Performance</h3>
        {(result.topicBreakdown || []).map((tb) => {
          const weak = tb.percentage < 50;
          return (
            <div key={tb.topic} style={{ marginBottom: 14 }}>
              <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{tb.topicTitle}</span>
                <div className="flex-row">
                  <span style={{ fontSize: 12, color: '#64748b' }}>{tb.correct}/{tb.total} correct</span>
                  <span className={`badge ${weak ? 'badge-danger' : 'badge-success'}`}>{tb.percentage}%</span>
                </div>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${tb.percentage}%`,
                    background: weak ? '#dc2626' : '#059669',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Answer Review</h3>
        </div>
        {!result.canRevealAnswers ? (
          <div className="alert-banner alert-info" style={{ marginBottom: 0 }}>
            <Lock size={18} />
            <span>
              Correct answers and explanations are currently hidden by the instructor. They will appear here once released.
            </span>
          </div>
        ) : (
          (result.questionReview || []).map((q, idx) => (
            <div
              key={q.questionId}
              style={{
                border: `1px solid ${q.isCorrect ? '#a7f3d0' : '#fecaca'}`,
                borderRadius: 10,
                padding: 16,
                marginBottom: 12,
                background: '#fff',
              }}
            >
              <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="badge badge-neutral">Q{idx + 1} · {q.topicTitle}</span>
                <span className={`badge ${q.isCorrect ? 'badge-success' : 'badge-danger'}`}>
                  {q.isCorrect ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                  {q.isCorrect ? 'Correct' : 'Incorrect'}
                </span>
              </div>
              <div style={{ fontWeight: 600, marginBottom: 10 }}>{q.questionText}</div>
              <div className="grid-2" style={{ gap: 8, marginBottom: 8 }}>
                {q.options.map((opt, oi) => {
                  const isRight = oi === q.correctAnswerIndex;
                  const isPicked = oi === q.selectedOptionIndex;
                  let bg = '#f8fafc';
                  let border = '1px solid #e2e8f0';
                  if (isRight) {
                    bg = '#ecfdf5';
                    border = '1.5px solid #059669';
                  } else if (isPicked && !isRight) {
                    bg = '#fef2f2';
                    border = '1.5px solid #dc2626';
                  }
                  return (
                    <div key={oi} style={{ padding: '8px 12px', borderRadius: 8, background: bg, border, fontSize: 13 }}>
                      <strong>{LETTERS[oi]}.</strong> {opt}
                      {isRight && <span style={{ color: '#059669', marginLeft: 6, fontWeight: 600 }}>(Correct)</span>}
                      {isPicked && !isRight && <span style={{ color: '#dc2626', marginLeft: 6, fontWeight: 600 }}>(Your Answer)</span>}
                    </div>
                  );
                })}
              </div>
              {q.explanation && (
                <div style={{ fontSize: 13, color: '#475569', background: '#f8fafc', padding: '8px 12px', borderRadius: 8 }}>
                  <strong>Explanation:</strong> {q.explanation}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
