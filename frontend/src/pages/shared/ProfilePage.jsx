import React, { useState, useRef } from 'react';
import { Save, Lock, Camera, Github, Linkedin, ExternalLink } from 'lucide-react';
import api, { getErrorMessage, API_ORIGIN } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getInitials } from '../../components/UI';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState({
    name: user?.name || '',
    department: user?.department || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    githubUrl: user?.githubUrl || '',
    linkedinUrl: user?.linkedinUrl || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPG, PNG, or WEBP image.');
      return;
    }
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await api.post('/auth/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(res.data.user);
      toast.success('Profile photo updated!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', profile);
      updateUser(res.data.user);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await api.put('/auth/password', {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      toast.success('Password changed successfully.');
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Profile</h1>
          <p>Manage your profile photo, social links, account details, and password.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="flex-row flex-wrap" style={{ marginBottom: 20, gap: 16 }}>
            <div style={{ position: 'relative' }}>
              {user?.avatarUrl ? (
                <img
                  src={`${API_ORIGIN}${user.avatarUrl}`}
                  alt={user?.name}
                  className="avatar"
                  style={{ width: 72, height: 72, objectFit: 'cover', border: '2px solid #e2e8f0' }}
                />
              ) : (
                <div className="avatar" style={{ width: 72, height: 72, fontSize: 22 }}>
                  {getInitials(user?.name)}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                title="Upload profile photo"
                style={{
                  position: 'absolute',
                  right: -4,
                  bottom: -4,
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: '#4f46e5',
                  color: 'white',
                  border: '2px solid white',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <Camera size={14} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={handlePhotoChange}
              />
            </div>

            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontWeight: 700, fontSize: 18 }}>{user?.name}</div>
              <div style={{ fontSize: 13, color: '#64748b' }}>{user?.email}</div>
              <div className="flex-row flex-wrap" style={{ marginTop: 6, gap: 6 }}>
                <span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>
                  {user?.role}
                </span>
                {user?.studentId && <span className="badge badge-neutral">{user.studentId}</span>}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 10px', fontSize: 12 }}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                >
                  <Camera size={12} /> {uploadingPhoto ? 'Uploading...' : 'Change Photo'}
                </button>
              </div>
              {(user?.githubUrl || user?.linkedinUrl) && (
                <div className="flex-row flex-wrap" style={{ marginTop: 8, gap: 10 }}>
                  {user?.githubUrl && (
                    <a
                      href={user.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-row"
                      style={{ fontSize: 12, fontWeight: 600, gap: 4, color: '#0f172a' }}
                    >
                      <Github size={14} /> GitHub <ExternalLink size={11} />
                    </a>
                  )}
                  {user?.linkedinUrl && (
                    <a
                      href={user.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-row"
                      style={{ fontSize: 12, fontWeight: 600, gap: 4, color: '#0284c7' }}
                    >
                      <Linkedin size={14} /> LinkedIn <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label className="form-label">Full name</label>
              <input
                className="form-control"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Department</label>
                <input
                  className="form-control"
                  value={profile.department}
                  onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input
                  className="form-control"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label flex-row" style={{ gap: 6 }}>
                  <Github size={14} /> GitHub URL
                </label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://github.com/username"
                  value={profile.githubUrl}
                  onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label flex-row" style={{ gap: 6 }}>
                  <Linkedin size={14} color="#0284c7" /> LinkedIn URL
                </label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://linkedin.com/in/username"
                  value={profile.linkedinUrl}
                  onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Bio</label>
              <textarea
                className="form-control"
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Tell us about your learning or teaching focus..."
              />
            </div>

            <button className="btn btn-primary" disabled={savingProfile}>
              <Save size={16} />
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="card" style={{ alignSelf: 'start' }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Security & Password</h3>
              <p className="card-subtitle">Update your account password securely.</p>
            </div>
            <Lock size={20} color="#64748b" />
          </div>

          <form onSubmit={handleChangePassword}>
            <div className="form-group">
              <label className="form-label">Current password</label>
              <input
                type="password"
                className="form-control"
                value={pw.currentPassword}
                onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">New password</label>
              <input
                type="password"
                className="form-control"
                value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
                required
                minLength={6}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Confirm new password</label>
              <input
                type="password"
                className="form-control"
                value={pw.confirmPassword}
                onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })}
                required
                minLength={6}
              />
            </div>

            <button className="btn btn-secondary" disabled={savingPw}>
              <Lock size={16} />
              {savingPw ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
