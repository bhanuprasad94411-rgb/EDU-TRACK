import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Users,
  ClipboardCheck,
  TrendingUp,
  Sparkles,
  AlertTriangle,
  Bell,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, StatCard } from '../../components/UI';

export default function InstructorDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, reqRes] = await Promise.all([
        api.get('/analytics/instructor'),
        api.get('/courses/pending-requests'),
      ]);
      setData(statsRes.data.data);
      setPendingRequests(reqRes.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleReview = async (reqItem, decision) => {
    try {
      const res = await api.patch(
        `/courses/${reqItem.course?._id}/enroll/${reqItem.student?._id}/review`,
        { decision }
      );
      toast.success(res.data.message);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading instructor dashboard..." />;
  if (!data) return null;

  const { overview, assessmentPerformance, weakTopics, recentResults } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Instructor Dashboard</h1>
          <p>Monitor student progress, identify weak topics, and manage assessments.</p>
        </div>
        <div className="flex-row flex-wrap">
          <Link to="/instructor/ai-questions" className="btn btn-purple">
            <Sparkles size={16} /> AI Question Studio
          </Link>
          <Link to="/instructor/assessments" className="btn btn-primary">
            <ClipboardCheck size={16} /> Assessments
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Assigned Courses"
          value={overview.assignedCourses}
          icon={BookOpen}
          color="#4f46e5"
          bg="#eef2ff"
        />
        <StatCard
          label="Enrolled Students"
          value={overview.totalStudents}
          icon={Users}
          color="#7c3aed"
          bg="#f5f3ff"
        />
        <StatCard
          label="Total Assessments"
          value={overview.totalAssessments}
          helper={`${overview.totalSubmissions} submissions`}
          icon={ClipboardCheck}
          color="#0284c7"
          bg="#f0f9ff"
        />
        <StatCard
          label="Average Score"
          value={`${overview.avgScore}%`}
          helper={`${overview.passPercentage}% pass rate`}
          icon={TrendingUp}
          color="#059669"
          bg="#ecfdf5"
        />
      </div>

      {pendingRequests.length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid #d97706' }}>
          <div className="card-header">
            <div className="flex-row">
              <Bell size={20} color="#d97706" />
              <div>
                <h3 className="card-title">Course Approval Requests ({pendingRequests.length})</h3>
                <p className="card-subtitle">
                  Students waiting for your approval to access your assigned courses
                </p>
              </div>
            </div>
            <Link to="/instructor/courses" className="btn btn-ghost btn-sm">Open Courses</Link>
          </div>
          {pendingRequests.map((item) => (
            <div key={item._id} className="rec-card">
              <div>
                <div className="flex-row flex-wrap" style={{ gap: 6, marginBottom: 4 }}>
                  <span className="badge badge-warning">Approval Needed</span>
                  <span className="badge badge-neutral">{item.course?.code}</span>
                </div>
                <div style={{ fontSize: 14, color: '#1e293b' }}>
                  <strong>{item.student?.name}</strong> ({item.student?.email}) requested enrollment in{' '}
                  <strong>{item.course?.title}</strong>.
                </div>
              </div>
              <div className="flex-row" style={{ gap: 6 }}>
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => handleReview(item, 'approved')}
                >
                  <CheckCircle2 size={14} /> Approve
                </button>
                <button
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => handleReview(item, 'rejected')}
                >
                  <XCircle size={14} /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid-asym">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Assessment Average Scores</h3>
              <p className="card-subtitle">Real-time average percentage per assessment</p>
            </div>
            <Link to="/instructor/analytics" className="btn btn-ghost btn-sm">Full Analytics</Link>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={assessmentPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="title" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="avgScore" name="Avg Score %" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Weak Topics (&lt; 50%)</h3>
              <p className="card-subtitle">Topics where students need extra support</p>
            </div>
            <AlertTriangle size={18} color="#d97706" />
          </div>
          {weakTopics.length === 0 ? (
            <div className="alert-banner alert-success">
              All evaluated topics are currently at or above 50%!
            </div>
          ) : (
            weakTopics.map((t) => (
              <div key={t.topicId} style={{ marginBottom: 14 }}>
                <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{t.topicTitle}</span>
                  <span className="badge badge-danger">{t.percentage}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${t.percentage}%`, background: '#dc2626' }}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  {t.correct} / {t.total} correct answers
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Assessment Submissions</h3>
        </div>
        {recentResults.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: 14 }}>No student submissions yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Assessment</th>
                  <th>Course</th>
                  <th>Score</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentResults.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.student?.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{r.student?.email}</div>
                    </td>
                    <td>{r.assessment?.title}</td>
                    <td><span className="badge badge-neutral">{r.course?.code}</span></td>
                    <td>
                      <strong>{r.percentage}%</strong> ({r.obtainedMarks}/{r.totalMarks})
                    </td>
                    <td>
                      <span className={`badge ${r.passed ? 'badge-success' : 'badge-danger'}`}>
                        {r.passed ? 'Pass' : 'Fail'}
                      </span>
                    </td>
                    <td style={{ color: '#64748b' }}>
                      {new Date(r.gradedAt).toLocaleDateString()}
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
