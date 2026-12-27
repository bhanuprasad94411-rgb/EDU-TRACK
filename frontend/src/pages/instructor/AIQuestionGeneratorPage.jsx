import React, { useEffect, useState, useCallback } from 'react';
import {
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Edit2,
  Trash2,
  Plus,
  Info,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function AIQuestionGeneratorPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [topics, setTopics] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState('');

  const [genForm, setGenForm] = useState({
    courseId: '',
    topicId: '',
    subtopic: '',
    difficulty: 'Medium',
    count: 3,
    materialId: '',
  });

  const [statusFilter, setStatusFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');

  const [editModal, setEditModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({
    course: '',
    topic: '',
    questionText: '',
    options: ['', '', '', ''],
    correctAnswerIndex: 0,
    explanation: '',
    difficulty: 'Medium',
    marks: 1,
  });

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/questions', {
        params: { courseId: courseFilter || undefined, status: statusFilter || undefined },
      });
      setQuestions(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseFilter, statusFilter, toast]);

  useEffect(() => {
    api.get('/courses').then((res) => {
      setCourses(res.data.data);
      if (res.data.data.length > 0) {
        setGenForm((prev) => ({ ...prev, courseId: res.data.data[0]._id }));
      }
    });
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  useEffect(() => {
    if (!genForm.courseId) {
      setTopics([]);
      setMaterials([]);
      return;
    }
    Promise.all([
      api.get('/topics', { params: { courseId: genForm.courseId } }),
      api.get('/materials', { params: { courseId: genForm.courseId } }),
    ]).then(([tRes, mRes]) => {
      setTopics(tRes.data.data);
      setMaterials(mRes.data.data);
      if (tRes.data.data.length > 0) {
        setGenForm((prev) => ({ ...prev, topicId: tRes.data.data[0]._id }));
      }
    });
  }, [genForm.courseId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!genForm.courseId || !genForm.topicId) {
      toast.error('Please select a course and topic.');
      return;
    }
    setGenerating(true);
    setNotice('');
    try {
      const res = await api.post('/questions/generate-ai', {
        ...genForm,
        count: Number(genForm.count) || 3,
        materialId: genForm.materialId || null,
      });
      if (res.data.notice) setNotice(res.data.notice);
      toast.success(res.data.message);
      setStatusFilter('draft');
      loadQuestions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleApprove = async (q, status) => {
    try {
      await api.patch(`/questions/${q._id}/approve`, { status });
      toast.success(status === 'approved' ? 'Question approved for assessments!' : `Marked as ${status}.`);
      loadQuestions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRegenerate = async (q) => {
    try {
      const res = await api.post(`/questions/${q._id}/regenerate`);
      if (res.data.notice) setNotice(res.data.notice);
      toast.success('Question regenerated as draft.');
      loadQuestions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (q) => {
    if (!window.confirm('Delete this question?')) return;
    try {
      await api.delete(`/questions/${q._id}`);
      toast.success('Question deleted.');
      loadQuestions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleBulkAction = async (action) => {
    if (!action || questions.length === 0) return;
    const filterLabel = statusFilter ? `${statusFilter} ` : '';
    const ids = questions.map((q) => q._id);

    if (action === 'delete') {
      if (!window.confirm(`Permanently delete all ${questions.length} ${filterLabel}question(s) shown below?`)) {
        return;
      }
      try {
        const res = await api.post('/questions/bulk-delete', { ids });
        toast.success(res.data.message);
        loadQuestions();
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
      return;
    }

    const verb = action === 'approved' ? 'approve' : 'reject';
    if (!window.confirm(`${verb === 'approve' ? 'Approve' : 'Reject'} all ${questions.length} ${filterLabel}question(s) shown below?`)) {
      return;
    }
    try {
      const res = await api.patch('/questions/bulk-status', { ids, status: action });
      toast.success(res.data.message);
      loadQuestions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openEdit = (q) => {
    setEditing(q);
    setEditForm({
      course: q.course?._id || q.course,
      topic: q.topic?._id || q.topic,
      questionText: q.questionText,
      options: [...q.options],
      correctAnswerIndex: q.correctAnswerIndex,
      explanation: q.explanation || '',
      difficulty: q.difficulty,
      marks: q.marks || 1,
    });
    setEditModal(true);
  };

  const openManualAdd = () => {
    setEditing(null);
    setEditForm({
      course: genForm.courseId || courses[0]?._id || '',
      topic: genForm.topicId || topics[0]?._id || '',
      questionText: '',
      options: ['', '', '', ''],
      correctAnswerIndex: 0,
      explanation: '',
      difficulty: 'Medium',
      marks: 1,
    });
    setEditModal(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/questions/${editing._id}`, editForm);
        toast.success('Question updated.');
      } else {
        await api.post('/questions', { ...editForm, status: 'approved' });
        toast.success('Manual question added & approved.');
      }
      setEditModal(false);
      loadQuestions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const selectedTopic = topics.find((t) => t._id === genForm.topicId);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>AI Question Studio</h1>
          <p>
            Generate four-option MCQs with explanations. All AI-generated questions are saved as{' '}
            <strong>Draft</strong> and require instructor approval before appearing in assessments.
          </p>
        </div>
        <button className="btn btn-secondary" onClick={openManualAdd}>
          <Plus size={16} /> Add Manual MCQ
        </button>
      </div>

      <div className="card" style={{ marginBottom: 20, borderTop: '4px solid #7c3aed' }}>
        <div className="card-header">
          <div className="flex-row">
            <Sparkles size={20} color="#7c3aed" />
            <div>
              <h3 className="card-title">Generate Questions with AI</h3>
              <p className="card-subtitle">Supports Gemini, OpenAI, and graceful smart template fallback.</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleGenerate}>
          <div className="form-row-3">
            <div className="form-group">
              <label className="form-label">Course</label>
              <select
                className="form-control"
                value={genForm.courseId}
                onChange={(e) => setGenForm({ ...genForm, courseId: e.target.value, topicId: '', subtopic: '', materialId: '' })}
                required
              >
                <option value="">Select course...</option>
                {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Topic</label>
              <select
                className="form-control"
                value={genForm.topicId}
                onChange={(e) => setGenForm({ ...genForm, topicId: e.target.value, subtopic: '' })}
                required
              >
                <option value="">Select topic...</option>
                {topics.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Subtopic (optional)</label>
              <select
                className="form-control"
                value={genForm.subtopic}
                onChange={(e) => setGenForm({ ...genForm, subtopic: e.target.value })}
              >
                <option value="">Any subtopic</option>
                {(selectedTopic?.subtopics || []).map((st) => (
                  <option key={st._id} value={st.title}>{st.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-3">
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select
                className="form-control"
                value={genForm.difficulty}
                onChange={(e) => setGenForm({ ...genForm, difficulty: e.target.value })}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Number of questions (1–15)</label>
              <input
                type="number"
                min={1}
                max={15}
                className="form-control"
                value={genForm.count}
                onChange={(e) => setGenForm({ ...genForm, count: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Ground in Material (optional)</label>
              <select
                className="form-control"
                value={genForm.materialId}
                onChange={(e) => setGenForm({ ...genForm, materialId: e.target.value })}
              >
                <option value="">No specific material</option>
                {materials.map((m) => (
                  <option key={m._id} value={m._id}>{m.title} ({m.type.toUpperCase()})</option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-purple" disabled={generating}>
            <Sparkles size={16} />
            {generating ? 'Generating MCQs...' : 'Generate Draft Questions'}
          </button>
        </form>

        {notice && (
          <div className="alert-banner alert-info" style={{ marginTop: 16, marginBottom: 0 }}>
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{notice}</span>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Question Bank ({questions.length})</h3>
          <div className="flex-row flex-wrap">
            <select
              className="form-control"
              style={{ width: 200 }}
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
            >
              <option value="">All Courses</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
            </select>
            <select
              className="form-control"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Status</option>
              <option value="draft">Draft (Pending Review)</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            {questions.length > 0 && (
              <select
                className="form-control"
                style={{ width: 175 }}
                value=""
                onChange={(e) => handleBulkAction(e.target.value)}
                aria-label="Bulk actions"
              >
                <option value="">Bulk Actions...</option>
                <option value="approved">Approve All ({questions.length})</option>
                <option value="rejected">Reject All ({questions.length})</option>
                <option value="delete">Delete All ({questions.length})</option>
              </select>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : questions.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No questions in this filter"
            description="Use the AI generator above or add a manual MCQ."
          />
        ) : (
          questions.map((q) => (
            <div
              key={q._id}
              style={{
                border: `1.5px solid ${q.status === 'approved' ? '#a7f3d0' : q.status === 'draft' ? '#c7d2fe' : '#fecaca'}`,
                borderRadius: 12,
                padding: 16,
                marginBottom: 14,
                background: '#ffffff',
              }}
            >
              <div className="flex-row flex-wrap" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                  <span className={`badge ${q.status === 'approved' ? 'badge-success' : q.status === 'draft' ? 'badge-purple' : 'badge-danger'}`}>
                    {q.status.toUpperCase()}
                  </span>
                  <span className="badge badge-info">{q.difficulty}</span>
                  <span className="badge badge-neutral">{q.source === 'ai' ? `AI (${q.aiProvider || 'smart'})` : 'Manual'}</span>
                  <span className="badge badge-neutral">{q.course?.code} · {q.topic?.title}</span>
                </div>
                <div className="flex-row" style={{ gap: 6 }}>
                  {q.status !== 'approved' && (
                    <button className="btn btn-success btn-sm" onClick={() => handleApprove(q, 'approved')}>
                      <CheckCircle2 size={14} /> Approve
                    </button>
                  )}
                  {q.status === 'draft' && (
                    <button className="btn btn-ghost btn-sm" onClick={() => handleApprove(q, 'rejected')}>
                      <XCircle size={14} color="#dc2626" /> Reject
                    </button>
                  )}
                  <button className="btn btn-secondary btn-sm" onClick={() => handleRegenerate(q)} title="Regenerate with AI">
                    <RefreshCw size={14} />
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEdit(q)} title="Edit">
                    <Edit2 size={14} />
                  </button>
                  <button className="btn btn-danger-ghost btn-sm" onClick={() => handleDelete(q)} title="Delete question">
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>

              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>{q.questionText}</div>
              <div className="grid-2" style={{ gap: 8, marginBottom: 10 }}>
                {q.options.map((opt, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      fontSize: 13,
                      border: idx === q.correctAnswerIndex ? '1.5px solid #059669' : '1px solid #e2e8f0',
                      background: idx === q.correctAnswerIndex ? '#ecfdf5' : '#f8fafc',
                      fontWeight: idx === q.correctAnswerIndex ? 600 : 400,
                    }}
                  >
                    <strong>{LETTERS[idx]}.</strong> {opt}
                  </div>
                ))}
              </div>
              {q.explanation && (
                <div style={{ fontSize: 13, color: '#475569', background: '#f8fafc', padding: '8px 12px', borderRadius: 8 }}>
                  <strong>Explanation:</strong> {q.explanation}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal
        open={editModal}
        onClose={() => setEditModal(false)}
        title={editing ? 'Edit MCQ Question' : 'Add Manual MCQ Question'}
        large
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setEditModal(false)}>Cancel</button>
            <button className="btn btn-primary" form="q-edit-form">Save Question</button>
          </>
        }
      >
        <form id="q-edit-form" onSubmit={handleSaveEdit}>
          {!editing && (
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Course</label>
                <select
                  className="form-control"
                  value={editForm.course}
                  onChange={(e) => setEditForm({ ...editForm, course: e.target.value })}
                  required
                >
                  {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Topic</label>
                <select
                  className="form-control"
                  value={editForm.topic}
                  onChange={(e) => setEditForm({ ...editForm, topic: e.target.value })}
                  required
                >
                  {topics.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Question Text</label>
            <textarea
              className="form-control"
              value={editForm.questionText}
              onChange={(e) => setEditForm({ ...editForm, questionText: e.target.value })}
              required
            />
          </div>

          <div className="form-row">
            {editForm.options.map((opt, idx) => (
              <div className="form-group" key={idx}>
                <label className="form-label">Option {LETTERS[idx]}</label>
                <input
                  className="form-control"
                  value={opt}
                  onChange={(e) => {
                    const next = [...editForm.options];
                    next[idx] = e.target.value;
                    setEditForm({ ...editForm, options: next });
                  }}
                  required
                />
              </div>
            ))}
          </div>

          <div className="form-row-3">
            <div className="form-group">
              <label className="form-label">Correct Answer</label>
              <select
                className="form-control"
                value={editForm.correctAnswerIndex}
                onChange={(e) => setEditForm({ ...editForm, correctAnswerIndex: Number(e.target.value) })}
              >
                {LETTERS.map((l, i) => <option key={l} value={i}>Option {l}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select
                className="form-control"
                value={editForm.difficulty}
                onChange={(e) => setEditForm({ ...editForm, difficulty: e.target.value })}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Marks</label>
              <input
                type="number"
                min={1}
                className="form-control"
                value={editForm.marks}
                onChange={(e) => setEditForm({ ...editForm, marks: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Explanation</label>
            <textarea
              className="form-control"
              value={editForm.explanation}
              onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
