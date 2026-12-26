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
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/UI';

export default function AdminAnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/analytics/admin')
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
          <h1>Platform Reports & Analytics</h1>
          <p>Download real-time CSV reports and inspect course performance metrics.</p>
        </div>
        <div className="flex-row flex-wrap">
          <button className="btn btn-secondary btn-sm" onClick={() => exportCsv('students')}>
            <Download size={15} /> Student Results CSV
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => exportCsv('courses')}>
            <Download size={15} /> Course Report CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => exportCsv('topics')}>
            <Download size={15} /> Topic Report CSV
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <h3 className="card-title">Course Submissions vs Average Score</h3>
        </div>
        <div style={{ width: '100%', height: 320 }}>
          <ResponsiveContainer>
            <BarChart data={data.coursePerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="title" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="enrolledStudents" name="Enrolled Students" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              <Bar dataKey="submissions" name="Submissions" fill="#0284c7" radius={[6, 6, 0, 0]} />
              <Bar dataKey="avgScore" name="Avg Score %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Course Performance Breakdown</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Course Title</th>
                <th>Enrolled Students</th>
                <th>Submissions</th>
                <th>Avg Score</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.coursePerformance.map((c) => (
                <tr key={c._id}>
                  <td><span className="badge badge-neutral">{c.code}</span></td>
                  <td style={{ fontWeight: 600 }}>{c.title}</td>
                  <td>{c.enrolledStudents}</td>
                  <td>{c.submissions}</td>
                  <td><strong>{c.avgScore}%</strong></td>
                  <td>
                    <span className={`badge ${c.isActive ? 'badge-success' : 'badge-danger'}`}>
                      {c.isActive ? 'Active' : 'Inactive'}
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
