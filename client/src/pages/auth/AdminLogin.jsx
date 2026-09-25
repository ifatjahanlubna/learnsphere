import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './AdminAuth.css';

const AdminLogin = () => {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();

  React.useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        navigate('/admin/curriculum');
      }
    }
  }, [user, navigate]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    let isValid = true;
    if (!email) {
      setEmailError('Admin email is required');
      isValid = false;
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      setEmailError('Invalid email format');
      isValid = false;
    } else {
      setEmailError('');
    }

    if (!password) {
      setPasswordError('Password is required');
      isValid = false;
    } else {
      setPasswordError('');
    }

    return isValid;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setGeneralError('');
    try {
      await login(email, password, 'admin');
      navigate('/admin/curriculum');
    } catch (err) {
      setGeneralError(err.message || 'Authentication failed. Please verify admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-auth-container">
      {/* Decorative growth-path outline motif bleeding off the edge */}
      <svg className="auth-path-motif" viewBox="0 0 800 600" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M-100 100 C 150 150, 200 450, 450 400 C 700 350, 600 700, 900 800" stroke="#BFE3CE" strokeWidth="2.5" strokeDasharray="6 6" />
        <path d="M-50 150 C 200 200, 250 500, 500 450" stroke="#E6F2EA" strokeWidth="1.5" />
      </svg>

      <div className="admin-auth-card">
        <div className="admin-badge">
          <span className="admin-badge-icon">️</span> CONTROL CENTER ACCESS
        </div>

        <div className="admin-auth-header">
          <span className="admin-auth-logo">LearnSphere <span className="admin-logo-tag">Admin</span></span>
        </div>

        {generalError && (
          <div className="admin-auth-general-error">
            <span className="error-icon">️</span> {generalError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="admin-auth-form" noValidate>
          <div className="admin-form-group">
            <label htmlFor="admin-email">Administrator Email</label>
            <input
              type="email"
              id="admin-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={emailError ? 'admin-input-error' : ''}
              placeholder="admin@learnsphere.com"
              required
            />
            {emailError && <span className="admin-field-error">{emailError}</span>}
          </div>

          <div className="admin-form-group">
            <div className="admin-label-wrapper">
              <label htmlFor="admin-password">Password</label>
            </div>
            <input
              type="password"
              id="admin-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={passwordError ? 'admin-input-error' : ''}
              placeholder="••••••••••••"
              required
            />
            {passwordError && <span className="admin-field-error">{passwordError}</span>}
          </div>

          <button type="submit" className="admin-btn-primary" disabled={loading}>
            {loading ? 'Authenticating Admin...' : 'Authenticate & Enter Portal'}
          </button>
        </form>

      </div>
    </div>
  );
};

export default AdminLogin;
