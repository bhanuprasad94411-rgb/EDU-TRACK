import React, { useEffect, useState, useCallback } from 'react';
import { Plus, BookOpen, Layers, Trash2, Users, CheckCircle2, XCircle, Clock } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

export default function InstructorCoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [courseModal, setCourseModal] = useState(false);
  const [courseForm, setCourseForm] = useState({
    title: '',
    code: '',
    description: '',
    category: 'Computer Science',
    difficulty: 'Beginner',
  });

  const [topicModal, setTopicModal] = useState(false);
  const [topicForm, setTopicForm] = useState({ title: '', description: '', subtopicsText: '', order: 1 });

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/courses');
      setCourses(res.data.data);
      if (res.data.data.length > 0 && !selected) {
        setSelected(res.data.data[0]._id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast, selected]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const loadDetail = useCallback(async (id) => {
    if (!id) return;
    setLoadingDetail(true);
    try {
      const res = await api.get(`/courses/${id}`);
      setDetail(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingDetail(false);
    }
  }, [toast]);

  useEffect(() => {
    if (selected) loadDetail(selected);
  }, [selected, loadDetail]);

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/courses', courseForm);
      toast.success('Course created!');
      setCourseModal(false);
      setCourseForm({ title: '', code: '', description: '', category: 'Computer Science', difficulty: 'Beginner' });
      setSelected(res.data.data._id);
      loadCourses();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateTopic = async (e) => {
    e.preventDefault();
    const subtopics = topicForm.subtopicsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title) => ({ title }));
    try {
      await api.post('/topics', {
        course: selected,
        title: topicForm.title,
        description: topicForm.description,
        order: Number(topicForm.order) || 1,
        subtopics,
      });
      toast.success('Topic added!');
      setTopicModal(false);
      setTopicForm({ title: '', description: '', subtopicsText: '', order: 1 });
      loadDetail(selected);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const deleteTopic = async (topicId) => {
    if (!window.confirm('Delete this topic?')) return;
    try {
      await api.delete(`/topics/${topicId}`);
      toast.success('Topic deleted.');
      loadDetail(selected);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const reviewRequest = async (studentId, decision) => {
    try {
      const res = await api.patch(`/courses/${selected}/enroll/${studentId}/review`, { decision });
      toast.success(res.data.message);
      await Promise.all([loadDetail(selected), loadCourses()]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Courses & Topics</h1>
          <p>Organize your assigned courses into structured topics, subtopics, and view enrolled learners.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCourseModal(true)}>
          <Plus size={16} /> New Course
        </button>
      </div>

      {courses.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title="No assigned courses yet"
            description="Create a course to organize topics, upload materials, and build assessments."
          />
        </div>
      ) : (
        <div className="grid-asym" style={{ gridTemplateColumns: '320px 1fr' }}>
          <div className="card" style={{ padding: 12, alignSelf: 'start' }}>
            {courses.map((c) => (
              <button
                key={c._id}
                onClick={() => setSelected(c._id)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: 12,
                  borderRadius: 10,
                  border: selected === c._id ? '1.5px solid #4f46e5' : '1px solid transparent',
                  background: selected === c._id ? '#eef2ff' : 'transparent',
                  cursor: 'pointer',
                  marginBottom: 6,
                }}
              >
                <div className="flex-row" style={{ justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{c.title}</div>
                  {c.pendingCount > 0 && (
                    <span className="badge badge-warning">{c.pendingCount} pending</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                  {c.code} · {c.studentCount} students · {c.topicCount} topics
                </div>
              </button>
            ))}
          </div>

          <div className="card">
            {loadingDetail || !detail ? (
              <LoadingSpinner label="Loading course details..." />
            ) : (
              <>
                <div className="card-header">
                  <div>
                    <div className="flex-row">
                      <span className="badge badge-primary">{detail.code}</span>
                      <span className="badge badge-info">{detail.difficulty}</span>
                    </div>
                    <h2 style={{ margin: '8px 0 4px', fontSize: 21 }}>{detail.title}</h2>
                    <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>{detail.description}</p>
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => setTopicModal(true)}>
                    <Plus size={15} /> Add Topic
                  </button>
                </div>

                <h4 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 22 }}>
                  <Layers size={17} color="#4f46e5" /> Topics & Subtopics ({detail.topics?.length || 0})
                </h4>

                {!detail.topics?.length ? (
                  <p style={{ color: '#64748b', fontSize: 14 }}>No topics yet. Add topics to structure assessments.</p>
                ) : (
                  detail.topics.map((t) => (
                    <div
                      key={t._id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        padding: 14,
                        marginBottom: 10,
                        background: '#f8fafc',
                      }}
                    >
                      <div className="flex-row" style={{ justifyContent: 'space-between' }}>
                        <div>
                          <strong style={{ fontSize: 15 }}>{t.title}</strong>
                          {t.description && (
                            <p style={{ margin: '3px 0 0', fontSize: 13, color: '#64748b' }}>{t.description}</p>
                          )}
                        </div>
                        <button className="btn btn-ghost btn-icon" onClick={() => deleteTopic(t._id)}>
                          <Trash2 size={15} color="#dc2626" />
                        </button>
                      </div>
                      {t.subtopics?.length > 0 && (
                        <div className="flex-row flex-wrap" style={{ marginTop: 10, gap: 6 }}>
                          {t.subtopics.map((st) => (
                            <span key={st._id} className="badge badge-purple">{st.title}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}

                <h4 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 26 }}>
                  <Clock size={17} color="#d97706" /> Pending Enrollment Requests ({detail.pendingEnrollments?.length || 0})
                </h4>
                {!detail.pendingEnrollments?.length ? (
                  <p style={{ color: '#64748b', fontSize: 14 }}>No pending enrollment requests for this course.</p>
                ) : (
                  <div className="table-wrap" style={{ marginBottom: 14 }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Email</th>
                          <th>Requested</th>
                          <th>Decision</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.pendingEnrollments.map((e) => (
                          <tr key={e._id}>
                            <td style={{ fontWeight: 600 }}>{e.student?.name}</td>
                            <td style={{ color: '#64748b' }}>{e.student?.email}</td>
                            <td style={{ fontSize: 12, color: '#64748b' }}>
                              {new Date(e.requestedAt || e.createdAt).toLocaleDateString()}
                            </td>
                            <td>
                              <div className="flex-row" style={{ gap: 6 }}>
                                <button
                                  className="btn btn-success btn-sm"
                                  onClick={() => reviewRequest(e.student?._id, 'approved')}
                                >
                                  <CheckCircle2 size={14} /> Approve
                                </button>
                                <button
                                  className="btn btn-danger-ghost btn-sm"
                                  onClick={() => reviewRequest(e.student?._id, 'rejected')}
                                >
                                  <XCircle size={14} /> Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <h4 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 26 }}>
                  <Users size={17} color="#4f46e5" /> Enrolled Students ({detail.enrollments?.length || 0})
                </h4>
                {!detail.enrollments?.length ? (
                  <p style={{ color: '#64748b', fontSize: 14 }}>No students enrolled yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Learning Progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.enrollments.map((e) => (
                          <tr key={e._id}>
                            <td style={{ fontWeight: 600 }}>{e.student?.name}</td>
                            <td style={{ color: '#64748b' }}>{e.student?.email}</td>
                            <td style={{ width: 180 }}>
                              <div className="flex-row">
                                <div className="progress-track">
                                  <div className="progress-fill" style={{ width: `${e.progressPercent || 0}%` }} />
                                </div>
                                <span style={{ fontSize: 12, fontWeight: 600 }}>{e.progressPercent || 0}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <Modal
        open={courseModal}
        onClose={() => setCourseModal(false)}
        title="Create New Course"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setCourseModal(false)}>Cancel</button>
            <button className="btn btn-primary" form="inst-course-form">Create Course</button>
          </>
        }
      >
        <form id="inst-course-form" onSubmit={handleCreateCourse}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Course title</label>
              <input
                className="form-control"
                value={courseForm.title}
                onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Code</label>
              <input
                className="form-control"
                value={courseForm.code}
                onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Category</label>
              <input
                className="form-control"
                value={courseForm.category}
                onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select
                className="form-control"
                value={courseForm.difficulty}
                onChange={(e) => setCourseForm({ ...courseForm, difficulty: e.target.value })}
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={topicModal}
        onClose={() => setTopicModal(false)}
        title="Add Course Topic"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setTopicModal(false)}>Cancel</button>
            <button className="btn btn-primary" form="topic-form">Save Topic</button>
          </>
        }
      >
        <form id="topic-form" onSubmit={handleCreateTopic}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Topic title</label>
              <input
                className="form-control"
                value={topicForm.title}
                onChange={(e) => setTopicForm({ ...topicForm, title: e.target.value })}
                placeholder="e.g. Recursion & Backtracking"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Order</label>
              <input
                type="number"
                className="form-control"
                value={topicForm.order}
                onChange={(e) => setTopicForm({ ...topicForm, order: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={topicForm.description}
              onChange={(e) => setTopicForm({ ...topicForm, description: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Subtopics (one per line)</label>
            <textarea
              className="form-control"
              value={topicForm.subtopicsText}
              onChange={(e) => setTopicForm({ ...topicForm, subtopicsText: e.target.value })}
              placeholder={'Base Case & Call Stack\nMemoization'}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
