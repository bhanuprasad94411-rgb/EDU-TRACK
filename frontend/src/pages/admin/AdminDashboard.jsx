import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Users,
  BookOpen,
  ClipboardCheck,
  TrendingUp,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, StatCard } from '../../components/UI';

const PIE_COLORS = ['#059669', '#dc2626'];

export default function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/analytics/admin');
        setData(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [toast]);

  const downloadCsv = async (type) => {
    try {
      const res = await api.get(`/analytics/reports/export?type=${type}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `edutrack-${type}-report.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${type} CSV report.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading platform analytics..." />;
  if (!data) return null;

  const { overview, coursePerformance, passFailDistribution, recentActivities, instructorActivity } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Live platform overview calculated directly from MongoDB records.</p>
        </div>
        <div className="flex-row flex-wrap">
          <button className="btn btn-secondary btn-sm" onClick={() => downloadCsv('students')}>
            <Download size={15} /> Export Results CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => downloadCsv('courses')}>
            <Download size={15} /> Export Courses CSV
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total Students"
          value={overview.totalStudents}
          helper="Registered learners"
          icon={GraduationCap}
          color="#4f46e5"
          bg="#eef2ff"
        />
        <StatCard
          label="Total Instructors"
          value={overview.totalInstructors}
          helper="Active faculty accounts"
          icon={Users}
          color="#7c3aed"
          bg="#f5f3ff"
        />
        <StatCard
          label="Total Courses"
          value={overview.totalCourses}
          helper={`${overview.activeCourses} active`}
          icon={BookOpen}
          color="#0284c7"
          bg="#f0f9ff"
        />
        <StatCard
          label="Total Assessments"
          value={overview.totalAssessments}
          helper={`${overview.totalSubmissions} submissions`}
          icon={ClipboardCheck}
          color="#d97706"
          bg="#fffbeb"
        />
        <StatCard
          label="Platform Avg Score"
          value={`${overview.avgPlatformScore}%`}
          helper={`${overview.passRate}% overall pass rate`}
          icon={TrendingUp}
          color="#059669"
          bg="#ecfdf5"
        />
      </div>

      <div className="grid-asym">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Course Enrollment & Avg Score</h3>
              <p className="card-subtitle">Comparison across all platform courses</p>
            </div>
            <Link to="/admin/courses" className="btn btn-ghost btn-sm">Manage Courses</Link>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={coursePerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="enrolledStudents" name="Enrolled" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avgScore" name="Avg Score %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Pass / Fail Ratio</h3>
              <p className="card-subtitle">All graded assessment attempts</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={passFailDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={58}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {passFailDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid-asym">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Platform Activity</h3>
          </div>
          {recentActivities.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>No recent activity recorded.</p>
          ) : (
            recentActivities.map((act) => (
              <div key={act._id} className="activity-item">
                <div className="activity-dot" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, color: '#1e293b' }}>{act.description}</div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    <span style={{ textTransform: 'capitalize' }}>{act.role}</span> ·{' '}
                    {new Date(act.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Instructor Activity</h3>
            <Link to="/admin/instructors" className="btn btn-ghost btn-sm">View All</Link>
          </div>
          {instructorActivity.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>No instructor activity yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Instructor</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {instructorActivity.map((inst) => (
                    <tr key={inst._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{inst.name}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{inst.email}</div>
                      </td>
                      <td><span className="badge badge-purple">{inst.actions}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
