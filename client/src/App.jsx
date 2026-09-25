import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import StudentLayout from './components/StudentLayout';
import Dashboard from './pages/student/Dashboard';
import Search from './pages/student/Search';
import TakeAssessment from './pages/student/TakeAssessment';
import AssessmentResult from './pages/student/AssessmentResult';
import CoursePlaylist from './pages/student/CoursePlaylist';
import './App.css';

// Route Guard for authenticated students
const StudentRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--canvas)' }}>
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'student') {
    return <Navigate to="/login" replace />;
  }

  return <StudentLayout>{children}</StudentLayout>;
};

import StudyBuddies from './pages/student/StudyBuddies';
import StudySessionRoom from './pages/student/StudySessionRoom';
import MyCourses from './pages/student/MyCourses';
import PersonalizedRoadmap from './pages/student/PersonalizedRoadmap';
import Progress from './pages/student/Progress';
import Profile from './pages/student/Profile';

// Simple placeholders for pages built in subsequent milestones
const UnderConstruction = ({ title }) => (
  <div style={{ padding: '40px 20px', textAlign: 'center' }}>
    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', color: 'var(--forest-700)', marginBottom: '12px' }}>
      {title}
    </h2>
    <p style={{ color: 'var(--text-muted)' }}>
      This learning module is currently being calibrated on the trail. Check back shortly.
    </p>
  </div>
);

import AdminLayout from './components/AdminLayout';
import CurriculumManage from './pages/admin/CurriculumManage';
import VideoImport from './pages/admin/VideoImport';
import AdminAnalytics from './pages/admin/AdminAnalytics';
import AdminLogin from './pages/auth/AdminLogin';

// Route Guard for authenticated administrators
const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--canvas)' }}>
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminLayout>{children}</AdminLayout>;
};

function AppRoutes() {
  return (
    <Routes>
      {/* Auth routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      
      {/* Student routes */}
      <Route path="/dashboard" element={
        <StudentRoute>
          <Dashboard />
        </StudentRoute>
      } />
      
      <Route path="/search" element={
        <StudentRoute>
          <Search />
        </StudentRoute>
      } />

      <Route path="/assessment/:id" element={
        <StudentRoute>
          <TakeAssessment />
        </StudentRoute>
      } />

      <Route path="/assessment/:id/result" element={
        <StudentRoute>
          <AssessmentResult />
        </StudentRoute>
      } />
      
      <Route path="/courses" element={
        <StudentRoute>
          <MyCourses />
        </StudentRoute>
      } />

      <Route path="/courses/:id" element={
        <StudentRoute>
          <CoursePlaylist />
        </StudentRoute>
      } />
      
      <Route path="/roadmap" element={
        <StudentRoute>
          <PersonalizedRoadmap />
        </StudentRoute>
      } />
      

      <Route path="/study-sessions" element={
        <StudentRoute>
          <StudyBuddies />
        </StudentRoute>
      } />

      <Route path="/study-sessions/:id" element={
        <StudentRoute>
          <StudySessionRoom />
        </StudentRoute>
      } />
      
      <Route path="/progress" element={
        <StudentRoute>
          <Progress />
        </StudentRoute>
      } />

      <Route path="/profile" element={
        <StudentRoute>
          <Profile />
        </StudentRoute>
      } />

      <Route path="/settings" element={
        <StudentRoute>
          <Profile />
        </StudentRoute>
      } />

      {/* Admin routes (nested under single parent layout) */}
      <Route path="/admin" element={
        <AdminRoute>
          <Outlet />
        </AdminRoute>
      }>
        <Route index element={<Navigate to="curriculum" replace />} />
        <Route path="curriculum" element={<CurriculumManage />} />
        <Route path="videos/import" element={<VideoImport />} />
        <Route path="analytics" element={<AdminAnalytics />} />
      </Route>

      {/* Redirects */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;
