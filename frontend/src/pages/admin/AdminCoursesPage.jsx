import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Edit2, Trash2, Users, BookOpen, Power } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

const COLOR_OPTIONS = ['#3730a3', '#6d28d9', '#0f766e', '#0369a1', '#b45309', '#be123c'];

export default function AdminCoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');

  const [courseModal, setCourseModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '',
    code: '',
    description: '',
    category: 'Computer Science',
    difficulty: 'Beginner',
    instructor: '',
    thumbnailColor: '#3730a3',
  });
  const [saving, setSaving] = useState(false);

  const [enrollModal, setEnrollModal] = useState(false);
  const [activeCourse, setActiveCourse] = useState(null);
  const [enrolledList, setEnrolledList] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, iRes, sRes] = await Promise.all([
        api.get('/courses', { params: { search, difficulty } }),
        api.get('/users', { params: { role: 'instructor', limit: 100 } }),
        api.get('/users', { params: { role: 'student', limit: 100 } }),
      ]);
      setCourses(cRes.data.data);
      setInstructors(iRes.data.data);
      setStudents(sRes.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, difficulty, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      code: '',
      description: '',
      category: 'Computer Science',
      difficulty: 'Beginner',
      instructor: instructors[0]?._id || '',
      thumbnailColor: '#3730a3',
    });
    setCourseModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      title: c.title,
      code: c.code,
      description: c.description,
      category: c.category || 'Computer Science',
      difficulty: c.difficulty || 'Beginner',
      instructor: c.instructor?._id || '',
      thumbnailColor: c.thumbnailColor || '#3730a3',
    });
    setCourseModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/courses/${editing._id}`, form);
        toast.success('Course updated.');
      } else {
        await api.post('/courses', form);
        toast.success('Course created.');
      }
      setCourseModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c) => {
    try {
      await api.put(`/courses/${c._id}`, { isActive: !c.isActive });
      toast.success(`Course ${c.isActive ? 'deactivated' : 'activated'}.`);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete course "${c.title}" and its topics/assessments?`)) return;
    try {
      await api.delete(`/courses/${c._id}`);
      toast.success('Course deleted.');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openEnrollments = async (c) => {
    setActiveCourse(c);
    setEnrollModal(true);
    try {
      const res = await api.get(`/courses/${c._id}`);
      setEnrolledList(res.data.data.enrollments || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleEnroll = async () => {
    if (!selectedStudentId || !activeCourse) return;
    try {
      await api.post(`/courses/${activeCourse._id}/enroll`, { studentId: selectedStudentId });
      toast.success('Student enrolled!');
      setSelectedStudentId('');
      const res = await api.get(`/courses/${activeCourse._id}`);
      setEnrolledList(res.data.data.enrollments || []);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleUnenroll = async (studentId) => {
    try {
      await api.delete(`/courses/${activeCourse._id}/enroll/${studentId}`);
      toast.success('Student removed from course.');
      const res = await api.get(`/courses/${activeCourse._id}`);
      setEnrolledList(res.data.data.enrollments || []);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Course Management</h1>
          <p>Create courses, assign instructors, toggle status, and manage student enrollments.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Create Course
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search courses by title or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="form-control"
            style={{ width: 170 }}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
          >
            <option value="">All Levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses found"
            description="Create your first course to start adding topics and assessments."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Instructor</th>
                  <th>Level</th>
                  <th>Students</th>
                  <th>Assessments</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{c.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {c.code} · {c.category}
                      </div>
                    </td>
                    <td>{c.instructor?.name || <span style={{ color: '#94a3b8' }}>Unassigned</span>}</td>
                    <td><span className="badge badge-info">{c.difficulty}</span></td>
                    <td>{c.studentCount}</td>
                    <td>{c.assessmentCount}</td>
                    <td>
                      <span className={`badge ${c.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="flex-row" style={{ gap: 4 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEnrollments(c)}>
                          <Users size={14} /> Enroll
                        </button>
                        <button className="btn btn-ghost btn-icon" onClick={() => openEdit(c)} title="Edit">
                          <Edit2 size={15} />
                        </button>
                        <button className="btn btn-ghost btn-icon" onClick={() => toggleActive(c)} title="Toggle Status">
                          <Power size={15} color={c.isActive ? '#d97706' : '#059669'} />
                        </button>
                        <button className="btn btn-ghost btn-icon" onClick={() => handleDelete(c)} title="Delete">
                          <Trash2 size={15} color="#dc2626" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={courseModal}
        onClose={() => setCourseModal(false)}
        title={editing ? 'Edit Course' : 'Create New Course'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setCourseModal(false)}>Cancel</button>
            <button className="btn btn-primary" form="course-form" disabled={saving}>
              {saving ? 'Saving...' : 'Save Course'}
            </button>
          </>
        }
      >
        <form id="course-form" onSubmit={handleSave}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Course title</label>
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Course code</label>
              <input
                className="form-control"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="CS101"
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>
          <div className="form-row-3">
            <div className="form-group">
              <label className="form-label">Category</label>
              <input
                className="form-control"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select
                className="form-control"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Banner Color</label>
              <div className="flex-row" style={{ gap: 6, marginTop: 6 }}>
                {COLOR_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setForm({ ...form, thumbnailColor: hex })}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: hex,
                      border: form.thumbnailColor === hex ? '3px solid #0f172a' : '2px solid white',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Assigned Instructor</label>
            <select
              className="form-control"
              value={form.instructor}
              onChange={(e) => setForm({ ...form, instructor: e.target.value })}
            >
              <option value="">-- Unassigned --</option>
              {instructors.map((inst) => (
                <option key={inst._id} value={inst._id}>
                  {inst.name} ({inst.email})
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

      <Modal
        open={enrollModal}
        onClose={() => setEnrollModal(false)}
        title={`Enrollments — ${activeCourse?.title || ''}`}
      >
        <div className="flex-row" style={{ marginBottom: 16 }}>
          <select
            className="form-control"
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
          >
            <option value="">Select a student to enroll...</option>
            {students.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.email})
              </option>
            ))}
          </select>
          <button className="btn btn-primary" onClick={handleEnroll} disabled={!selectedStudentId}>
            Enroll
          </button>
        </div>

        {enrolledList.length === 0 ? (
          <p style={{ color: '#64748b', fontSize: 14 }}>No students enrolled yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Progress</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {enrolledList.map((e) => (
                  <tr key={e._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{e.student?.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{e.student?.email}</div>
                    </td>
                    <td>{e.progressPercent || 0}%</td>
                    <td>
                      <button
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => handleUnenroll(e.student?._id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}
