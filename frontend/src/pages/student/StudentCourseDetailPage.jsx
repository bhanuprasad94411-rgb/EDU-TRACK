import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Video,
  Link2,
  ClipboardCheck,
} from 'lucide-react';
import api, { getErrorMessage, API_ORIGIN } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner } from '../../components/UI';

export default function StudentCourseDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/courses/${id}`);
      setCourse(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleDone = async (materialId) => {
    try {
      const res = await api.post(`/courses/${id}/materials/${materialId}/progress`);
      toast.success(res.data.message);
      setCourse((prev) => ({ ...prev, myEnrollment: res.data.data }));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!course) return null;

  const completedIds = new Set((course.myEnrollment?.completedMaterials || []).map(String));
  const progress = course.myEnrollment?.progressPercent || 0;

  return (
    <div>
      <Link to="/student/courses" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        <ArrowLeft size={16} /> Back to My Courses
      </Link>

      <div className="card" style={{ marginBottom: 20, borderTop: `4px solid ${course.thumbnailColor || '#4f46e5'}` }}>
        <div className="flex-row flex-wrap" style={{ justifyContent: 'space-between', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="flex-row" style={{ gap: 8, marginBottom: 8 }}>
              <span className="badge badge-primary">{course.code}</span>
              <span className="badge badge-info">{course.difficulty}</span>
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: 24 }}>{course.title}</h1>
            <p style={{ margin: 0, color: '#64748b' }}>{course.description}</p>
            <div style={{ marginTop: 10, fontSize: 13 }}>
              Instructor: <strong>{course.instructor?.name || 'TBA'}</strong>
            </div>
          </div>
          <div style={{ width: 220 }}>
            <div className="flex-row" style={{ justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span>Your Progress</span>
              <strong>{progress}%</strong>
            </div>
            <div className="progress-track" style={{ height: 10 }}>
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </div>

      {course.topics?.map((topic) => {
        const topicMaterials = (course.materials || []).filter(
          (m) => String(m.topic?._id || m.topic) === String(topic._id)
        );
        return (
          <div key={topic._id} className="card" style={{ marginBottom: 16 }}>
            <div style={{ marginBottom: 12 }}>
              <h3 style={{ margin: '0 0 4px', fontSize: 17 }}>{topic.title}</h3>
              {topic.description && <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>{topic.description}</p>}
              {topic.subtopics?.length > 0 && (
                <div className="flex-row flex-wrap" style={{ gap: 6, marginTop: 8 }}>
                  {topic.subtopics.map((st) => (
                    <span key={st._id} className="badge badge-purple">{st.title}</span>
                  ))}
                </div>
              )}
            </div>

            {topicMaterials.length === 0 ? (
              <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>No learning materials added yet.</p>
            ) : (
              topicMaterials.map((m) => {
                const done = completedIds.has(String(m._id));
                const href = m.type === 'pdf' ? `${API_ORIGIN}${m.fileUrl}` : m.externalUrl;
                const Icon = m.type === 'pdf' ? FileText : m.type === 'video' ? Video : Link2;
                return (
                  <div
                    key={m._id}
                    className="flex-row flex-wrap"
                    style={{
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      border: '1px solid #e2e8f0',
                      borderRadius: 10,
                      marginBottom: 8,
                      background: done ? '#ecfdf5' : '#f8fafc',
                    }}
                  >
                    <div className="flex-row" style={{ gap: 12, flex: 1 }}>
                      <button
                        className="btn btn-ghost btn-icon"
                        onClick={() => toggleDone(m._id)}
                        title={done ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {done ? <CheckCircle2 size={20} color="#059669" /> : <Circle size={20} color="#94a3b8" />}
                      </button>
                      <Icon size={18} color="#4f46e5" />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>{m.title}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{m.description}</div>
                      </div>
                    </div>
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm"
                      onClick={() => api.post(`/materials/${m._id}/view`).catch(() => {})}
                    >
                      <ExternalLink size={14} /> Open {m.type.toUpperCase()}
                    </a>
                  </div>
                );
              })
            )}
          </div>
        );
      })}

      {course.assessments?.length > 0 && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>
            <ClipboardCheck size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Published Assessments
          </h3>
          {course.assessments.map((a) => (
            <div
              key={a._id}
              className="flex-row flex-wrap"
              style={{
                justifyContent: 'space-between',
                padding: 12,
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                marginBottom: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{a.title}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {a.questionCount} questions · {a.durationMinutes} min · Passing: {a.passingMarks}/{a.totalMarks}
                </div>
              </div>
              <Link to={`/student/assessments/${a._id}/take`} className="btn btn-primary btn-sm">
                Open Assessment
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
