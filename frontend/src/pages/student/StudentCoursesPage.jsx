import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Layers, FileText, ClipboardCheck } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState } from '../../components/UI';

export default function StudentCoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/courses')
      .then((res) => setCourses(res.data.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Enrolled Courses</h1>
          <p>Access topics, study materials, and track your completion progress.</p>
        </div>
      </div>

      {courses.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="No courses enrolled yet"
            description="Ask your instructor or administrator to enroll you in a course."
          />
        </div>
      ) : (
        <div className="course-grid">
          {courses.map((c) => {
            const pct = c.enrollment?.progressPercent || 0;
            return (
              <div key={c._id} className="course-card">
                <div className="course-banner" style={{ background: c.thumbnailColor || '#3730a3' }}>
                  <span className="badge" style={{ background: 'rgba(255,255,255,0.2)', color: 'white' }}>
                    {c.code}
                  </span>
                  <span className="badge" style={{ background: 'rgba(255,255,255,0.9)', color: '#0f172a' }}>
                    {c.difficulty}
                  </span>
                </div>
                <div className="course-body">
                  <h3 style={{ margin: 0, fontSize: 17 }}>{c.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                    {c.description.slice(0, 120)}{c.description.length > 120 ? '...' : ''}
                  </p>
                  <div style={{ fontSize: 12, color: '#475569' }}>
                    Instructor: <strong>{c.instructor?.name || 'TBA'}</strong>
                  </div>

                  <div>
                    <div className="flex-row" style={{ justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                      <span>Learning Progress</span>
                      <strong>{pct}%</strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="course-meta-row">
                    <span><Layers size={13} /> {c.topicCount} Topics</span>
                    <span><FileText size={13} /> {c.materialCount} Materials</span>
                    <span><ClipboardCheck size={13} /> {c.assessmentCount} Quizzes</span>
                  </div>

                  <Link to={`/student/courses/${c._id}`} className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
                    Open Course
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
