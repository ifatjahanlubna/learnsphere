import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCurrentUser = async () => {
    try {
      const response = await api.get('/auth/me');
      setUser(response.data.user || response.data);
    } catch (err) {
      console.error('Error fetching current user:', err);
      // Only clear credentials if the server explicitly states the session is unauthorized/expired
      if (err.response && (err.response.status === 401 || err.response.status === 403)) {
        localStorage.removeItem('token');
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchCurrentUser();
    } else {
      setLoading(false);
    }
  }, []);

  // Add inside AuthProvider, as a second useEffect in AuthContext.jsx
useEffect(() => {
  const handleStorageChange = (e) => {
    if (e.key === 'token' && !e.newValue) {
      setUser(null);
    }
  };
  window.addEventListener('storage', handleStorageChange);
  return () => window.removeEventListener('storage', handleStorageChange);
}, []);

  const login = async (email, password, requiredRole = null) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/login', { email, password });
      const { token, user: userData } = response.data;

      if (requiredRole && userData.role !== requiredRole) {
        const errorMsg = requiredRole === 'admin'
          ? 'Access Denied: Only administrator accounts can log in here.'
          : 'Access Denied: This portal is for students. Please use the Admin Portal.';
        throw new Error(errorMsg);
      }

      localStorage.setItem('token', token);
      setUser(userData);
      return userData;
    } catch (err) {
      const msg = err.message && !err.response ? err.message : (err.response?.data?.error || 'Invalid credentials');
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, password) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/register', { name, email, password });
      const { token, user: userData } = response.data;
      localStorage.setItem('token', token);
      setUser(userData);
      return userData;
    } catch (err) {
      const msg = err.response?.data?.error || 'Registration failed';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
