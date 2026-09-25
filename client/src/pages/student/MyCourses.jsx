import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import './MyCourses.css';

export default function MyCourses() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  useEffect(() => {
    async function fetchCourses() {
      try {
        const res = await api.get('/courses');
        setCourses(res.data);
      } catch {
        setError('Failed to fetch generated courses.');
      } finally {
        setLoading(false);
      }
    }
    fetchCourses();
  }, []);

  const handleDelete = async (courseId) => {
    try {
      await api.delete(`/courses/${courseId}`);
      setCourses(prev => prev.filter(c => c.id !== courseId));
    } catch {
      setError('Failed to delete course. Please try again.');
    } finally {
      setDeleteConfirm(null);
    }
  };

  if (loading) {
    return (
      <div className="courses-loading-screen">
        <div className="loading-spinner"></div>
        <p>Loading your courses...</p>
      </div>
    );
  }

  return (
    <div className="my-courses-page container">
      {/* Delete Confirm Modal */}
      {deleteConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              background: "var(--canvas, #fff)",
              borderRadius: "16px",
              padding: "32px",
              maxWidth: "420px",
              width: "90%",
              boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
            }}
          >
            <h3
              style={{
                marginBottom: "12px",
                color: "var(--text-primary, #1a202c)",
              }}
            >
              Delete Course?
            </h3>
            <p
              style={{
                color: "var(--text-secondary, #718096)",
                marginBottom: "24px",
                lineHeight: 1.6,
              }}
            >
              Are you sure you want to delete{" "}
              <strong>"{deleteConfirm.title}"</strong>? This will permanently
              remove the course and its entire roadmap. This cannot be undone.
            </p>
            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "flex-end",
              }}
            >
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setDeleteConfirm(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-sm"
                style={{ background: "#e53e3e", color: "#fff", border: "none" }}
                onClick={() => handleDelete(deleteConfirm.id)}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="courses-header">
        <h1 className="display-title">My Courses</h1>
        <p className="subtitle">
          Resume your customized learning curriculum modules.
        </p>
      </header>

      {error && <div className="error-alert card">{error}</div>}

      {courses.length === 0 ? (
        <div className="empty-courses card text-center">
          <div className="empty-icon"></div>
          <h2>No Courses Generated Yet</h2>
          <p>
            Take an assessment to generate your first custom, AI-catered study
            track.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => navigate("/search")}
          >
            Explore Subjects
          </button>
        </div>
      ) : (
        <div className="courses-grid">
          {courses.map((course) => (
            <div key={course.id} className="course-card card">
              <div className="course-card-header">
                <span className="course-badge">Personalized Trail</span>
                <span className="course-date">
                  {new Date(
                    course.created_at || course.createdAt,
                  ).toLocaleDateString()}
                </span>
              </div>
              <h3 className="course-title">{course.title}</h3>
              {typeof course.completionPercent === "number" && (
                <div style={{ marginBottom: "10px" }}>
                  <div
                    style={{
                      height: "6px",
                      background: "#edf2f7",
                      borderRadius: "4px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${course.completionPercent}%`,
                        background: "#38a169",
                        transition: "width 0.3s",
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "11px",
                      color: "#718096",
                      fontWeight: 600,
                    }}
                  >
                    {course.completionPercent}% complete
                  </span>
                </div>
              )}
              <p className="course-desc">
                Catered curriculum focusing on your diagnostic highlights.
              </p>
              <div
                className="course-card-footer"
                style={{ display: "flex", gap: "10px", alignItems: "center" }}
              >
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate(`/courses/${course.id}`)}
                >
                  Resume Learning
                </button>
                <button
                  className="btn btn-sm"
                  title="Delete course"
                  style={{
                    background: "transparent",
                    border: "1.5px solid #e53e3e",
                    color: "#e53e3e",
                    borderRadius: "8px",
                    padding: "6px 14px",
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: "500",
                    transition: "all 0.2s",
                  }}
                  onClick={() => setDeleteConfirm(course)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
