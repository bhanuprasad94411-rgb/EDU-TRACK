import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Layers, FileText, ClipboardCheck, Clock, Send, RotateCcw } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState } from '../../components/UI';

const getStatus = (course) => {
  if (!course.enrollment) return 'none';
  return course.enrollment.status || 'approved';
};

export default function StudentCoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | approved | pending
  const [requestingId, setRequestingId] = useState(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/courses');
      setCourses(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const handleRequestEnrollment = async (course) => {
    setRequestingId(course._id);
    try {
      const res = await api.post(`/courses/${course._id}/request-enrollment`);
      toast.success(res.data.message);
      await loadCourses();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRequestingId(null);
    }
  };

  if (loading) return <LoadingSpinner />;

  const enrolledCount = courses.filter((c) => getStatus(c) === 'approved').length;
  const pendingCount = courses.filter((c) => getStatus(c) === 'pending').length;

  const visibleCourses = courses.filter((c) => {
    const st = getStatus(c);
    if (filter === 'approved') return st === 'approved';
    if (filter === 'pending') return st === 'pending';
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Available Courses</h1>
          <p>Browse all active courses and request enrollment. Approved courses unlock immediately.</p>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All Courses ({courses.length})
        </button>
        <button
          className={`tab-btn ${filter === 'approved' ? 'active' : ''}`}
          onClick={() => setFilter('approved')}
        >
          Enrolled ({enrolledCount})
        </button>
        <button
          className={`tab-btn ${filter === 'pending' ? 'active' : ''}`}
          onClick={() => setFilter('pending')}
        >
          Pending ({pendingCount})
        </button>
      </div>

      {visibleCourses.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title={
              filter === 'approved'
                ? 'No enrolled courses yet'
                : filter === 'pending'
                ? 'No pending enrollment requests'
                : 'No courses available yet'
            }
            description={
              filter === 'all'
                ? 'Check back later when new courses are published.'
                : 'Switch to All Courses to request enrollment.'
            }
          />
        </div>
      ) : (
        <div className="course-grid">
          {visibleCourses.map((c) => {
            const status = getStatus(c);
            const pct = c.enrollment?.progressPercent || 0;
            const isBusy = requestingId === c._id;

            return (
              <div key={c._id} className="course-card">
                <div className="course-banner" style={{ background: c.thumbnailColor || '#3730a3' }}>
                  <span className="badge" style={{ background: 'rgba(255,255,255,0.2)', color: 'white' }}>
                    {c.code}
                  </span>
                  <span className="badge" style={{ background: 'rgba(255,255,255,0.92)', color: '#0f172a' }}>
                    {c.difficulty}
                  </span>
                </div>
                <div className="course-body">
                  <div className="flex-row flex-wrap" style={{ justifyContent: 'space-between', gap: 6 }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>{c.title}</h3>
                    {status === 'approved' && <span className="badge badge-success">Enrolled</span>}
                    {status === 'pending' && <span className="badge badge-warning">Pending Approval</span>}
                    {status === 'rejected' && <span className="badge badge-danger">Rejected</span>}
                    {status === 'none' && <span className="badge badge-neutral">Available</span>}
                  </div>

                  <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                    {c.description.slice(0, 120)}{c.description.length > 120 ? '...' : ''}
                  </p>
                  <div style={{ fontSize: 12, color: '#475569' }}>
                    Instructor: <strong>{c.instructor?.name || 'TBA'}</strong>
                  </div>

                  {status === 'approved' && (
                    <div>
                      <div className="flex-row" style={{ justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                        <span>Learning Progress</span>
                        <strong>{pct}%</strong>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}

                  <div className="course-meta-row">
                    <span><Layers size={13} /> {c.topicCount} Topics</span>
                    <span><FileText size={13} /> {c.materialCount} Materials</span>
                    <span><ClipboardCheck size={13} /> {c.assessmentCount} Quizzes</span>
                  </div>

                  {status === 'approved' && (
                    <Link to={`/student/courses/${c._id}`} className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
                      Open Course
                    </Link>
                  )}

                  {status === 'pending' && (
                    <button className="btn btn-secondary btn-sm" disabled style={{ marginTop: 8 }}>
                      <Clock size={14} /> Waiting for Instructor Approval
                    </button>
                  )}

                  {status === 'rejected' && (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ marginTop: 8 }}
                      disabled={isBusy}
                      onClick={() => handleRequestEnrollment(c)}
                    >
                      <RotateCcw size={14} /> {isBusy ? 'Sending...' : 'Request Again'}
                    </button>
                  )}

                  {status === 'none' && (
                    <button
                      className="btn btn-purple btn-sm"
                      style={{ marginTop: 8 }}
                      disabled={isBusy}
                      onClick={() => handleRequestEnrollment(c)}
                    >
                      <Send size={14} /> {isBusy ? 'Sending Request...' : 'Request Enrollment'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
