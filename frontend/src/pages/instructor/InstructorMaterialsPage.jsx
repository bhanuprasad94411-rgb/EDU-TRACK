import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, FileText, Video, Link2, Trash2, ExternalLink } from 'lucide-react';
import api, { getErrorMessage, API_ORIGIN } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

export default function InstructorMaterialsPage() {
  const toast = useToast();
  const [courses, setCourses] = useState([]);
  const [topics, setTopics] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterCourse, setFilterCourse] = useState('');
  const [filterType, setFilterType] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    course: '',
    topic: '',
    subtopic: '',
    title: '',
    description: '',
    type: 'link',
    externalUrl: '',
  });
  const [pdfFile, setPdfFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, mRes] = await Promise.all([
        api.get('/courses'),
        api.get('/materials', {
          params: { courseId: filterCourse || undefined, type: filterType || undefined, search },
        }),
      ]);
      setCourses(cRes.data.data);
      setMaterials(mRes.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filterCourse, filterType, search, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!form.course) {
      setTopics([]);
      return;
    }
    api.get('/topics', { params: { courseId: form.course } }).then((res) => setTopics(res.data.data));
  }, [form.course]);

  const handleUpload = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      if (form.type === 'pdf') {
        if (!pdfFile) {
          toast.error('Please select a PDF file.');
          setUploading(false);
          return;
        }
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        fd.append('file', pdfFile);
        await api.post('/materials', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/materials', form);
      }
      toast.success('Learning material added!');
      setModalOpen(false);
      setForm({ course: '', topic: '', subtopic: '', title: '', description: '', type: 'link', externalUrl: '' });
      setPdfFile(null);
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete "${m.title}"?`)) return;
    try {
      await api.delete(`/materials/${m._id}`);
      toast.success('Material deleted.');
      loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const iconFor = (type) => {
    if (type === 'pdf') return <FileText size={16} color="#dc2626" />;
    if (type === 'video') return <Video size={16} color="#7c3aed" />;
    return <Link2 size={16} color="#0284c7" />;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Learning Materials</h1>
          <p>Upload PDFs (text extracted for AI MCQs), add video lessons, and organize external resources.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={16} /> Add Material
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder="Search materials..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 220 }} value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)}>
            <option value="">All Courses</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
          <select className="form-control" style={{ width: 140 }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">All Types</option>
            <option value="pdf">PDF</option>
            <option value="video">Video</option>
            <option value="link">Link</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : materials.length === 0 ? (
          <EmptyState icon={FileText} title="No materials found" description="Upload a PDF or share a learning link." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Course / Topic</th>
                  <th>Views</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => {
                  const href = m.type === 'pdf' ? `${API_ORIGIN}${m.fileUrl}` : m.externalUrl;
                  return (
                    <tr key={m._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{m.title}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{m.description}</div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">
                          {iconFor(m.type)} {m.type.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{m.course?.code}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{m.topic?.title}</div>
                      </td>
                      <td>{m.views || 0}</td>
                      <td>
                        <div className="flex-row" style={{ gap: 6 }}>
                          <a href={href} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                            <ExternalLink size={14} /> Open
                          </a>
                          <button className="btn btn-ghost btn-icon" onClick={() => handleDelete(m)}>
                            <Trash2 size={15} color="#dc2626" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Learning Material"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="mat-form" disabled={uploading}>
              {uploading ? 'Uploading...' : 'Save Material'}
            </button>
          </>
        }
      >
        <form id="mat-form" onSubmit={handleUpload}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Course</label>
              <select
                className="form-control"
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value, topic: '' })}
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
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                required
              >
                <option value="">Select topic...</option>
                {topics.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Title</label>
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Material Type</label>
              <select
                className="form-control"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="link">External Learning Link</option>
                <option value="video">Video Link (YouTube, etc.)</option>
                <option value="pdf">Upload PDF Document</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Subtopic (optional)</label>
            <input
              className="form-control"
              value={form.subtopic}
              onChange={(e) => setForm({ ...form, subtopic: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          {form.type === 'pdf' ? (
            <div className="form-group">
              <label className="form-label">PDF File (max 15 MB)</label>
              <input
                type="file"
                accept="application/pdf"
                className="form-control"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                required
              />
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">URL</label>
              <input
                type="url"
                className="form-control"
                placeholder="https://..."
                value={form.externalUrl}
                onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
                required
              />
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
