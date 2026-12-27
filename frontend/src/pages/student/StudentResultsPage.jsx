import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState } from '../../components/UI';

export default function StudentResultsPage() {
  const toast = useToast();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/assessments/results/my', {
        params: { fromDate: fromDate || undefined, toDate: toDate || undefined },
      })
      .then((res) => setResults(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [fromDate, toDate, toast]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Assessment Results</h1>
          <p>Review your scores, pass/fail status, and topic-wise accuracy breakdown.</p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="flex-row">
            <label style={{ fontSize: 13, color: '#475569' }}>From:</label>
            <input type="date" className="form-control" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div className="flex-row">
            <label style={{ fontSize: 13, color: '#475569' }}>To:</label>
            <input type="date" className="form-control" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          {(fromDate || toDate) && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setFromDate(''); setToDate(''); }}>
              Clear Dates
            </button>
          )}
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : results.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No assessment results found"
            description="Complete an assessment to view your graded report here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Course</th>
                  <th>Marks</th>
                  <th>Percentage</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Report</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r._id}>
                    <td style={{ fontWeight: 600 }}>{r.assessment?.title}</td>
                    <td><span className="badge badge-neutral">{r.course?.code}</span></td>
                    <td>{r.resultsReleased ? `${r.obtainedMarks} / ${r.totalMarks}` : '—'}</td>
                    <td>{r.resultsReleased ? <strong>{r.percentage}%</strong> : '—'}</td>
                    <td>
                      {r.resultsReleased ? (
                        <span className={`badge ${r.passed ? 'badge-success' : 'badge-danger'}`}>
                          {r.passed ? 'Pass' : 'Fail'}
                        </span>
                      ) : (
                        <span className="badge badge-warning">Pending Release</span>
                      )}
                    </td>
                    <td>{new Date(r.gradedAt).toLocaleDateString()}</td>
                    <td>
                      <Link to={`/student/results/${r._id}`} className="btn btn-secondary btn-sm">
                        {r.resultsReleased ? 'View Result & Key' : 'View Status'}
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
