import React from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './AdminLayout.css';

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="admin-layout-wrapper">
      {/* Dark control room header */}
      <header className="admin-topbar">
        <div className="topbar-left">
          <div className="admin-logo" onClick={() => navigate('/admin/curriculum')}>
            LearnSphere <span className="logo-badge">Control Room</span>
          </div>
          <nav className="topbar-nav">
            <NavLink 
              to="/admin/curriculum" 
              className={({ isActive }) => `nav-link-item ${isActive ? 'active' : ''}`}
            >
              Curriculum Manager
            </NavLink>
            <NavLink 
              to="/admin/videos/import" 
              className={({ isActive }) => `nav-link-item ${isActive ? 'active' : ''}`}
            >
              Video Import
            </NavLink>
            <NavLink 
              to="/admin/analytics" 
              className={({ isActive }) => `nav-link-item ${isActive ? 'active' : ''}`}
            >
              System Telemetry
            </NavLink>
          </nav>
        </div>

        <div className="topbar-right">
          <div className="admin-profile-info">
            <span className="admin-avatar"></span>
            <div className="admin-meta">
              <span className="admin-name">{user?.name || 'Administrator'}</span>
              <span className="admin-role-badge">Admin</span>
            </div>
          </div>
          <button className="btn-logout-admin" onClick={handleLogout}>
            Exit
          </button>
        </div>
      </header>

      {/* Main Admin Content */}
      <main className="admin-main-viewport">
        <div className="admin-container">
          {children || <Outlet />}
        </div>
      </main>
    </div>
  );
}
