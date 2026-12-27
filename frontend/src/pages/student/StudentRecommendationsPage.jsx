import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Lightbulb, ExternalLink, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage, API_ORIGIN } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState } from '../../components/UI';

export default function StudentRecommendationsPage() {
  const toast = useToast();
  const [recs, setRecs] = useState([]);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/recommendations', {
        params: { includeResolved: String(includeResolved) },
      });
      setRecs(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [includeResolved, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const topicOptions = useMemo(() => {
    const set = new Set();
    for (const r of recs) {
      const key = r.topicTitle || r.topic?.title;
      if (key) set.add(key);
    }
    return Array.from(set).sort();
  }, [recs]);

  const visibleRecs = useMemo(() => {
    if (!selectedTopic) return recs;
    return recs.filter((r) => (r.topicTitle || r.topic?.title) === selectedTopic);
  }, [recs, selectedTopic]);

  const handleOpen = async (rec) => {
    try {
      await api.patch(`/recommendations/${rec._id}/view`);
      const href =
        rec.material?.type === 'pdf'
          ? `${API_ORIGIN}${rec.material.fileUrl}`
          : rec.material?.externalUrl;
      if (href) window.open(href, '_blank', 'noreferrer');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Personalized Learning Recommendations</h1>
          <p>
            Automatically targets the exact weak topic or subtopic where your score is below{' '}
            <strong>50%</strong>. Recommendations resolve automatically once you improve.
          </p>
        </div>
        <div className="flex-row flex-wrap" style={{ gap: 12 }}>
          <select
            className="form-control"
            style={{ width: 220 }}
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            aria-label="Filter by topic"
          >
            <option value="">All Weak Topics</option>
            {topicOptions.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <label className="flex-row" style={{ fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
            />
            Show resolved
          </label>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <LoadingSpinner />
        ) : visibleRecs.length === 0 ? (
          <EmptyState
            icon={Lightbulb}
            title="All caught up!"
            description={
              selectedTopic
                ? `No recommendations found for "${selectedTopic}".`
                : 'You have no active weak-topic recommendations right now. Keep up the great work!'
            }
          />
        ) : (
          visibleRecs.map((rec) => (
            <div
              key={rec._id}
              className="rec-card"
              style={
                rec.status === 'resolved'
                  ? { background: '#ecfdf5', borderColor: '#a7f3d0' }
                  : undefined
              }
            >
              <div style={{ flex: 1 }}>
                <div className="flex-row flex-wrap" style={{ gap: 6, marginBottom: 6 }}>
                  <span className={`badge ${rec.status === 'resolved' ? 'badge-success' : 'badge-danger'}`}>
                    {rec.topicTitle}: {rec.scorePercent}%
                  </span>
                  <span className="badge badge-neutral">{rec.course?.title}</span>
                  {rec.status === 'viewed' && <span className="badge badge-info">Viewed</span>}
                  {rec.status === 'resolved' && (
                    <span className="badge badge-success">
                      <CheckCircle2 size={12} /> Resolved
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>
                  {rec.material?.title}
                </div>
                <div style={{ fontSize: 13, color: '#334155' }}>{rec.message}</div>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => handleOpen(rec)}>
                <ExternalLink size={14} /> Study Material
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
