import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Edit2, Trash2, Power, Users } from 'lucide-react';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { LoadingSpinner, EmptyState, Modal } from '../../components/UI';

export default function ManageUsersPage({ role }) {
  const toast = useToast();
  const label = role === 'instructor' ? 'Instructor' : 'Student';

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: '',
    studentId: '',
    phone: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', {
        params: { role, search, status: statusFilter, sortBy, page, limit: 10 },
      });
      setUsers(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [role, search, statusFilter, sortBy, page, toast]);

  useEffect(() => {
    const timer = setTimeout(fetchUsers, 200);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', email: '', password: '', department: '', studentId: '', phone: '' });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      department: u.department || '',
      studentId: u.studentId || '',
      phone: u.phone || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await api.put(`/users/${editing._id}`, payload);
        toast.success(`${label} updated.`);
      } else {
        await api.post('/users', { ...form, role });
        toast.success(`${label} added.`);
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u) => {
    try {
      await api.put(`/users/${u._id}`, { isActive: !u.isActive });
      toast.success(`${u.name} ${u.isActive ? 'deactivated' : 'activated'}.`);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Permanently delete ${u.name}?`)) return;
    try {
      await api.delete(`/users/${u._id}`);
      toast.success(`${u.name} deleted.`);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{label} Management</h1>
          <p>Add, edit, search, filter, and manage {label.toLowerCase()} accounts.</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add {label}
        </button>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              className="form-control"
              placeholder={`Search ${label.toLowerCase()}s by name, email...`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="form-control"
            style={{ width: 160 }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            className="form-control"
            style={{ width: 170 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="createdAt">Sort: Newest</option>
            <option value="name">Sort: Name</option>
            <option value="email">Sort: Email</option>
            <option value="department">Sort: Department</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title={`No ${label.toLowerCase()}s found`}
            description="Try adjusting your search or add a new account."
            action={
              <button className="btn btn-primary btn-sm" onClick={openAdd}>
                <Plus size={15} /> Add {label}
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    {role === 'student' && <th>Student ID</th>}
                    <th>Department</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td style={{ color: '#475569' }}>{u.email}</td>
                      {role === 'student' && (
                        <td><span className="badge badge-neutral">{u.studentId || '—'}</span></td>
                      )}
                      <td>{u.department || '—'}</td>
                      <td>
                        <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="flex-row" style={{ gap: 6 }}>
                          <button className="btn btn-ghost btn-icon" title="Edit" onClick={() => openEdit(u)}>
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            title={u.isActive ? 'Deactivate' : 'Activate'}
                            onClick={() => toggleActive(u)}
                          >
                            <Power size={15} color={u.isActive ? '#d97706' : '#059669'} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Delete"
                            onClick={() => handleDelete(u)}
                          >
                            <Trash2 size={15} color="#dc2626" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing {users.length} of {pagination.total} {label.toLowerCase()}s
              </span>
              <div className="flex-row">
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span>Page {pagination.page} / {pagination.totalPages}</span>
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${label}` : `Add New ${label}`}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button className="btn btn-primary" form="user-form" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : `Create ${label}`}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Full name</label>
            <input
              className="form-control"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Department</label>
              <input
                className="form-control"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">
                {editing ? 'New Password (optional)' : 'Initial Password'}
              </label>
              <input
                type="password"
                className="form-control"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editing ? 'Leave blank to keep current' : 'Default: EduTrack@123'}
              />
            </div>
            {role === 'student' && (
              <div className="form-group">
                <label className="form-label">Student ID</label>
                <input
                  className="form-control"
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  placeholder="Auto-generated if blank"
                />
              </div>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
