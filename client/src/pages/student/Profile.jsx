import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import './Profile.css';

export default function Profile() {
  const { user, setUser } = useAuth();
  const location = useLocation();

  // Determine view directly from current URL path
  const isSettingsPage = location.pathname === '/settings';

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [profileImage, setProfileImage] = useState(user?.profile_image || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Handle local image file upload (base64)
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setError('Image file must be under 2MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setProfileImage(reader.result);
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      const res = await api.patch('/auth/profile', {
        name: name.trim(),
        profile_image: profileImage
      });

      if (res.data.status === 'success') {
        setUser(res.data.user);
        setMessage('Profile updated successfully!');
        setTimeout(() => setMessage(''), 4000); 
      } else {
        setError('Failed to update profile.');
        setTimeout(() => setMessage(''), 4000); 
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile.');
      setTimeout(() => setMessage(''), 4000); 
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMessage('');
    setPasswordError('');

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setPasswordMessage('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="profile-page container">
      <header className="profile-header">
        <h1 className="display-title">{isSettingsPage ? 'Account Settings' : 'Profile Settings'}</h1>
        <p className="subtitle">
          {isSettingsPage 
            ? 'Manage your password and account security settings.'
            : 'Manage your personal learning identities and custom avatars.'}
        </p>
      </header>

      {/* Dynamic Tab / View rendering */}
      {!isSettingsPage ? (
        <div className="profile-container-grid">
          <div className="profile-card card">
            <form onSubmit={handleSave} className="profile-form">
              {message && <div className="alert alert-success">{message}</div>}
              {error && <div className="alert alert-danger">{error}</div>}

              {/* Avatar Section */}
              <div className="avatar-selection-wrapper">
                <label className="form-label">Profile Image</label>
                <div className="avatar-preview-container">
                  <div className="avatar-preview-large">
                    {profileImage ? (
                      <img src={profileImage} alt="Avatar Preview" />
                    ) : (
                      <span className="avatar-initials">
                        {name ? name.charAt(0).toUpperCase() : 'S'}
                      </span>
                    )}
                  </div>
                  <div className="avatar-upload-options">
                    <label htmlFor="file-upload" className="btn btn-secondary btn-sm">
                      Upload Custom Image
                    </label>
                    <input
                      id="file-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                    {profileImage && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#e53e3e', borderColor: '#feb2b2', marginTop: '6px' }}
                        onClick={() => {
                          setProfileImage('');
                          setError('');
                        }}
                      >
                        Remove Image
                      </button>
                    )}
                    <p className="upload-tip">Supports JPG, PNG (Max 2MB)</p>
                  </div>
                </div>
              </div>

              {/* Read-only Email Field */}
              <div className="form-group">
                <label className="form-label">Email Address (Read-only)</label>
                <input
                  type="email"
                  className="form-control read-only-input"
                  value={user?.email || ''}
                  disabled
                />
              </div>

              {/* Name Field */}
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                  minLength={2}
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        /* Change Password View for /settings */
        <div className="profile-container-grid">
          <div className="profile-card card">
            <div className="profile-section-header">
              <h2 className="profile-section-title">Change Password</h2>
              <p className="profile-section-subtitle">Update the password you use to sign in.</p>
            </div>

            <form onSubmit={handleChangePassword} className="profile-form">
              {passwordMessage && <div className="alert alert-success">{passwordMessage}</div>}
              {passwordError && <div className="alert alert-danger">{passwordError}</div>}

              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  minLength={6}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  minLength={6}
                  required
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={changingPassword}>
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
