import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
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
import { LoadingSpinner } from '../../components/UI';

const COLORS = ['#059669', '#dc2626'];

export default function InstructorAnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/instructor')
      .then((res) => setData(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  const exportCsv = async (type) => {
    try {
      const res = await api.get(`/analytics/reports/export?type=${type}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `edutrack-${type}-report.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${type} CSV report.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Performance Analytics & Reports</h1>
          <p>Course-wise averages, topic accuracy, student rankings, and downloadable CSV reports.</p>
        </div>
        <div className="flex-row flex-wrap">
          <button className="btn btn-secondary btn-sm" onClick={() => exportCsv('students')}>
            <Download size={15} /> Student Results CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => exportCsv('topics')}>
            <Download size={15} /> Topic Accuracy CSV
          </button>
        </div>
      </div>

      <div className="grid-asym">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Topic-wise Accuracy</h3>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <BarChart data={data.topicPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="topicTitle" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="percentage" name="Accuracy %">
                  {data.topicPerformance.map((t) => (
                    <Cell key={t.topicId} fill={t.isWeak ? '#dc2626' : '#4f46e5'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Pass vs Fail Distribution</h3>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={data.passFailDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={56}
                  outerRadius={88}
                >
                  {data.passFailDistribution.map((e, idx) => (
                    <Cell key={e.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Student Ranking</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>Roll ID</th>
                <th>Attempts</th>
                <th>Passed</th>
                <th>Avg Score</th>
              </tr>
            </thead>
            <tbody>
              {data.studentRanking.map((s, idx) => (
                <tr key={s.studentId}>
                  <td><strong>#{idx + 1}</strong></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>{s.email}</div>
                  </td>
                  <td><span className="badge badge-neutral">{s.rollId || '—'}</span></td>
                  <td>{s.attempts}</td>
                  <td>{s.passedCount}</td>
                  <td>
                    <span className={`badge ${s.avgScore >= 50 ? 'badge-success' : 'badge-danger'}`}>
                      {s.avgScore}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
