import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  Trophy,
  Lightbulb,
  ExternalLink,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getErrorMessage, API_ORIGIN } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, StatCard } from '../../components/UI';

export default function StudentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/student')
      .then((res) => setData(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const markRecViewed = async (rec) => {
    try {
      await api.patch(`/recommendations/${rec._id}/view`);
      const href = rec.material?.type === 'pdf'
        ? `${API_ORIGIN}${rec.material.fileUrl}`
        : rec.material?.externalUrl;
      if (href) window.open(href, '_blank', 'noreferrer');
      setData((prev) => ({
        ...prev,
        recommendations: prev.recommendations.map((r) =>
          r._id === rec._id ? { ...r, status: 'viewed' } : r
        ),
      }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading your learning dashboard..." />;
  if (!data) return null;

  const { overview, progressTimeline, courseScores, recommendations, recentResults } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome back, {user?.name?.split(' ')[0]}!</h1>
          <p>Track your courses, upcoming assessments, and personalized topic recommendations.</p>
        </div>
        <Link to="/student/assessments" className="btn btn-primary">
          <ClipboardCheck size={16} /> View Assessments
        </Link>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Enrolled Courses"
          value={overview.enrolledCourses}
          helper={`${overview.avgLearningProgress}% avg progress`}
          icon={BookOpen}
          color="#4f46e5"
          bg="#eef2ff"
        />
        <StatCard
          label="Available Assessments"
          value={overview.availableAssessments}
          helper={`${overview.completedAssessments} completed`}
          icon={ClipboardCheck}
          color="#7c3aed"
          bg="#f5f3ff"
        />
        <StatCard
          label="Average Score"
          value={`${overview.overallScore}%`}
          helper="Across graded attempts"
          icon={Trophy}
          color="#059669"
          bg="#ecfdf5"
        />
        <StatCard
          label="Recommended Items"
          value={overview.activeRecommendations}
          helper="Weak topics (< 50%)"
          icon={Lightbulb}
          color="#d97706"
          bg="#fffbeb"
        />
      </div>

      {recommendations.length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid #d97706' }}>
          <div className="card-header">
            <div className="flex-row">
              <Lightbulb size={20} color="#d97706" />
              <div>
                <h3 className="card-title">Personalized Recommendations</h3>
                <p className="card-subtitle">
                  Automatically triggered for topics where you scored below 50%
                </p>
              </div>
            </div>
            <Link to="/student/recommendations" className="btn btn-ghost btn-sm">View All</Link>
          </div>

          {recommendations.slice(0, 3).map((rec) => (
            <div key={rec._id} className="rec-card">
              <div>
                <div className="flex-row flex-wrap" style={{ gap: 6, marginBottom: 4 }}>
                  <span className="badge badge-danger">{rec.topicTitle}: {rec.scorePercent}%</span>
                  <span className="badge badge-neutral">{rec.course?.code}</span>
                  {rec.status === 'viewed' && <span className="badge badge-success">Viewed</span>}
                </div>
                <div style={{ fontSize: 14, color: '#1e293b' }}>{rec.message}</div>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => markRecViewed(rec)}>
                <ExternalLink size={14} /> Open
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid-asym">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Score Progress Over Time</h3>
              <p className="card-subtitle">Your graded assessment trajectory</p>
            </div>
            <TrendingUp size={18} color="#4f46e5" />
          </div>
          {progressTimeline.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>
              Complete an assessment to visualize your progress trend.
            </p>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={progressTimeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score %"
                    stroke="#4f46e5"
                    strokeWidth={3}
                    dot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Course Learning Progress</h3>
            <Link to="/student/courses" className="btn btn-ghost btn-sm">My Courses</Link>
          </div>
          {courseScores.map((c) => (
            <div key={c.courseId} style={{ marginBottom: 16 }}>
              <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 5 }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{c.title}</span>
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  {c.progressPercent}% done · Avg {c.avgScore}%
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${c.progressPercent}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Results</h3>
          <Link to="/student/results" className="btn btn-ghost btn-sm">View All</Link>
        </div>
        {recentResults.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: 14 }}>You have not completed any assessments yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Course</th>
                  <th>Score</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentResults.map((r) => (
                  <tr key={r._id}>
                    <td style={{ fontWeight: 600 }}>{r.assessment?.title}</td>
                    <td><span className="badge badge-neutral">{r.course?.code}</span></td>
                    <td>
                      {r.resultsReleased ? (
                        <><strong>{r.percentage}%</strong> ({r.obtainedMarks}/{r.totalMarks})</>
                      ) : (
                        <span style={{ color: '#64748b' }}>Awaiting Release</span>
                      )}
                    </td>
                    <td>
                      {r.resultsReleased ? (
                        <span className={`badge ${r.passed ? 'badge-success' : 'badge-danger'}`}>
                          {r.passed ? 'Pass' : 'Fail'}
                        </span>
                      ) : (
                        <span className="badge badge-warning">Pending</span>
                      )}
                    </td>
                    <td>
                      <Link to={`/student/results/${r._id}`} className="btn btn-secondary btn-sm">
                        {r.resultsReleased ? 'View Report' : 'View Status'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
