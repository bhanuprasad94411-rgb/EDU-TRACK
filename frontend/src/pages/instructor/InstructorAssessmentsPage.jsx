import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Eye, EyeOff, Send, Trash2, Users, ClipboardCheck, Edit2 } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

const toLocalInputValue = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toIsoOrNull = (val) => (val ? new Date(val).toISOString() : null);

export default function InstructorAssessmentsPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [approvedQuestions, setApprovedQuestions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    course: '',
    durationMinutes: 15,
    passingMarks: 2,
    difficulty: 'Medium',
    availableFrom: '',
    availableUntil: '',
    questions: [],
  });

  const [subModal, setSubModal] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [submissions, setSubmissions] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes] = await Promise.all([api.get('/courses'), api.get('/assessments')]);
      setCourses(cRes.data.data);
      setAssessments(aRes.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!form.course) {
      setApprovedQuestions([]);
      return;
    }
    api
      .get('/questions', { params: { courseId: form.course, status: 'approved' } })
      .then((res) => setApprovedQuestions(res.data.data));
  }, [form.course]);

  const toggleQ = (id) => {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.includes(id)
        ? prev.questions.filter((q) => q !== id)
        : [...prev.questions, id],
    }));
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: '',
      description: '',
      course: '',
      durationMinutes: 15,
      passingMarks: 2,
      difficulty: 'Medium',
      availableFrom: '',
      availableUntil: '',
      questions: [],
    });
    setModalOpen(true);
  };

  const openEdit = async (a) => {
    try {
      const res = await api.get(`/assessments/${a._id}`);
      const full = res.data.data;
      setEditingId(full._id);
      setForm({
        title: full.title || '',
        description: full.description || '',
        course: full.course?._id || full.course || '',
        durationMinutes: full.durationMinutes || 15,
        passingMarks: full.passingMarks ?? 2,
        difficulty: full.difficulty || 'Medium',
        availableFrom: toLocalInputValue(full.availableFrom),
        availableUntil: toLocalInputValue(full.availableUntil),
        questions: (full.questions || []).map((q) => (typeof q === 'string' ? q : q._id)),
      });
      setModalOpen(true);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.availableFrom && form.availableUntil && new Date(form.availableUntil) <= new Date(form.availableFrom)) {
      toast.error('Closing time must be later than opening time.');
      return;
    }
    const payload = {
      ...form,
      durationMinutes: Number(form.durationMinutes),
      passingMarks: Number(form.passingMarks),
      availableFrom: toIsoOrNull(form.availableFrom),
      availableUntil: toIsoOrNull(form.availableUntil),
    };
    try {
      if (editingId) {
        await api.put(`/assessments/${editingId}`, payload);
        toast.success('Assessment updated!');
      } else {
        await api.post('/assessments', payload);
        toast.success('Assessment created as draft! Publish it when ready.');
      }
      setModalOpen(false);
      setEditingId(null);
      setForm({
        title: '',
        description: '',
        course: '',
        durationMinutes: 15,
        passingMarks: 2,
        difficulty: 'Medium',
        availableFrom: '',
        availableUntil: '',
        questions: [],
      });
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const togglePublish = async (a) => {
    const next = a.status === 'published' ? 'draft' : 'published';
    try {
      await api.patch(`/assessments/${a._id}/publish`, { status: next });
      toast.success(next === 'published' ? 'Assessment published!' : 'Moved back to draft.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleRelease = async (a) => {
    try {
      const res = await api.patch(`/assessments/${a._id}/release-results`, {
        resultsReleased: !a.resultsReleased,
      });
      toast.success(res.data.message);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openSubmissions = async (a) => {
    setActiveAssessment(a);
    setSubModal(true);
    try {
      const res = await api.get(`/assessments/${a._id}/submissions`);
      setSubmissions(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete assessment "${a.title}"?`)) return;
    try {
      await api.delete(`/assessments/${a._id}`);
      toast.success('Assessment deleted.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Assessments Management</h1>
          <p>Assemble instructor-approved questions into timed exams, publish them, and control result visibility.</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Create Assessment
        </button>
      </div>

      <div className="card">
        {loading ? (
          <LoadingSpinner />
        ) : assessments.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No assessments yet"
            description="Create an assessment using approved questions from your question bank."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Course</th>
                  <th>Config</th>
                  <th>Status</th>
                  <th>Answer Visibility</th>
                  <th>Submissions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assessments.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{a.title}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {a.questionCount} Qs · {a.totalMarks} marks (pass: {a.passingMarks})
                      </div>
                    </td>
                    <td><span className="badge badge-neutral">{a.course?.code}</span></td>
                    <td style={{ fontSize: 13 }}>
                      <div>{a.durationMinutes} min · {a.difficulty}</div>
                      {(a.availableFrom || a.availableUntil) && (
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          {a.availableFrom ? `From: ${new Date(a.availableFrom).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Open now'}
                          {' · '}
                          {a.availableUntil ? `Until: ${new Date(a.availableUntil).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'No close'}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${a.status === 'published' ? 'badge-success' : 'badge-warning'}`}>
                        {a.status}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleRelease(a)}>
                        {a.resultsReleased ? <Eye size={14} color="#059669" /> : <EyeOff size={14} color="#64748b" />}
                        {a.resultsReleased ? 'Released' : 'Hidden'}
                      </button>
                    </td>
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => openSubmissions(a)}>
                        <Users size={14} /> {a.submissionCount || 0}
                        {a.avgScore !== null && a.avgScore !== undefined ? ` (${a.avgScore}%)` : ''}
                      </button>
                    </td>
                    <td>
                      <div className="flex-row" style={{ gap: 6 }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEdit(a)}
                          title="Edit assessment & add approved questions"
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                        <button
                          className={`btn btn-sm ${a.status === 'published' ? 'btn-secondary' : 'btn-primary'}`}
                          onClick={() => togglePublish(a)}
                        >
                          <Send size={13} /> {a.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                        <button className="btn btn-ghost btn-icon" onClick={() => handleDelete(a)} title="Delete assessment">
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
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingId(null);
        }}
        title={editingId ? 'Edit Assessment' : 'Create Assessment'}
        large
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => {
                setModalOpen(false);
                setEditingId(null);
              }}
            >
              Cancel
            </button>
            <button className="btn btn-primary" form="assess-form">
              {editingId ? 'Save Changes' : 'Save Draft Assessment'}
            </button>
          </>
        }
      >
        <form id="assess-form" onSubmit={handleCreate}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Assessment Title</label>
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Course</label>
              <select
                className="form-control"
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value, questions: [] })}
                required
              >
                <option value="">Select course...</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-row-3">
            <div className="form-group">
              <label className="form-label">Duration (minutes)</label>
              <input
                type="number"
                min={1}
                className="form-control"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Passing Marks</label>
              <input
                type="number"
                min={0}
                className="form-control"
                value={form.passingMarks}
                onChange={(e) => setForm({ ...form, passingMarks: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select
                className="form-control"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
                <option>Mixed</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Opening Date &amp; Time (optional)</label>
              <input
                type="datetime-local"
                className="form-control"
                value={form.availableFrom}
                onChange={(e) => setForm({ ...form, availableFrom: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Closing Date &amp; Time (optional)</label>
              <input
                type="datetime-local"
                className="form-control"
                value={form.availableUntil}
                onChange={(e) => setForm({ ...form, availableUntil: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">
              Select Approved Questions ({form.questions.length} selected)
            </label>
            {approvedQuestions.length === 0 ? (
              <div className="alert-banner alert-warning" style={{ marginBottom: 0 }}>
                No approved questions found for this course yet. Approve questions in the AI Question Studio first.
              </div>
            ) : (
              <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10, padding: 10 }}>
                {approvedQuestions.map((q) => (
                  <label
                    key={q._id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: form.questions.includes(q._id) ? '#eef2ff' : 'transparent',
                      marginBottom: 4,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={form.questions.includes(q._id)}
                      onChange={() => toggleQ(q._id)}
                      style={{ marginTop: 4 }}
                    />
                    <div style={{ fontSize: 13 }}>
                      <div style={{ fontWeight: 600 }}>{q.questionText}</div>
                      <div style={{ color: '#64748b', fontSize: 12 }}>
                        {q.topic?.title} · {q.difficulty} · {q.marks || 1} mark(s)
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        open={subModal}
        onClose={() => setSubModal(false)}
        title={`Submissions — ${activeAssessment?.title || ''}`}
        large
      >
        {submissions.length === 0 ? (
          <p style={{ color: '#64748b' }}>No students have submitted this assessment yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Marks</th>
                  <th>Percentage</th>
                  <th>Status</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.student?.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{s.student?.email}</div>
                    </td>
                    <td>{s.obtainedMarks} / {s.totalMarks}</td>
                    <td><strong>{s.percentage}%</strong></td>
                    <td>
                      <span className={`badge ${s.passed ? 'badge-success' : 'badge-danger'}`}>
                        {s.passed ? 'Pass' : 'Fail'}
                      </span>
                    </td>
                    <td>{new Date(s.gradedAt).toLocaleString()}</td>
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
