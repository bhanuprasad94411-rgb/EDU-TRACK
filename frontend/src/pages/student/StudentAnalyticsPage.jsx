import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/UI';

export default function StudentAnalyticsPage() {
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

  if (loading) return <LoadingSpinner />;
  if (!data) return null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Learning Analytics</h1>
          <p>Identify your strongest areas and target topics below 50% for improvement.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Topic-wise Accuracy</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={data.topicPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="topicTitle" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="percentage" name="Accuracy %">
                  {data.topicPerformance.map((t) => (
                    <Cell key={t.topicId} fill={t.percentage < 50 ? '#dc2626' : '#4f46e5'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Course-wise Average Scores</h3>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={data.courseScores}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="code" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="avgScore" name="Avg Score %" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ color: '#059669', marginBottom: 12 }}>Strong Topics (≥ 70%)</h3>
          {data.strongTopics.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>Keep practicing to unlock strong topics!</p>
          ) : (
            data.strongTopics.map((t) => (
              <div key={t.topicId} className="flex-row" style={{ justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ fontWeight: 600 }}>{t.topicTitle}</span>
                <span className="badge badge-success">{t.percentage}%</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h3 className="card-title" style={{ color: '#dc2626', marginBottom: 12 }}>Weak Topics (&lt; 50%)</h3>
          {data.weakTopics.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 14 }}>No weak topics right now. Great job!</p>
          ) : (
            data.weakTopics.map((t) => (
              <div key={t.topicId} className="flex-row" style={{ justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ fontWeight: 600 }}>{t.topicTitle}</span>
                <span className="badge badge-danger">{t.percentage}%</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
