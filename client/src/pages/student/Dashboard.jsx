import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [allRoadmaps, setAllRoadmaps] = useState([]);
  const [loadError, setLoadError] = useState(false);  

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const res = await api.get("/dashboard");
        setDashboardData(res.data);
        
        // Fetch all roadmaps for all courses
        const coursesRes = await api.get('/courses');
        const courses = coursesRes.data || [];
        
        const roadmaps = [];
        for (const course of courses) {
          try {
            const roadmapRes = await api.get(`/courses/${course.id}/roadmap`, {
              params: { timeframe_days: 7 }
            });
            if (roadmapRes.data && roadmapRes.data.roadmapNodes && roadmapRes.data.roadmapNodes.length > 0) {
              roadmaps.push({
                courseId: course.id,
                courseTitle: course.title,
                totalLessons: roadmapRes.data.roadmapNodes.length,
                completedLessons: roadmapRes.data.roadmapNodes.filter(n => n.isCompleted).length,
                nextLesson: roadmapRes.data.roadmapNodes[0],
                roadmapData: roadmapRes.data
              });
            }
          } catch (err) {
            // Course doesn't have a roadmap yet - skip
            console.log(`No roadmap for course: ${course.title}`);
          }
        }
        setAllRoadmaps(roadmaps);
        
      } catch (err) {
        console.error("Error fetching dashboard:", err);
        setDashboardData(null);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading your study space...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="dashboard-empty card">
        <h2 className="empty-title">Couldn't load your dashboard</h2>
        <p className="empty-desc">Something went wrong fetching your stats. Please try refreshing.</p>
      </div>
    );
  }

  // Check if new user with empty state
  const isNewUser = !dashboardData || (dashboardData.studyTimeMinutes === 0 && dashboardData.topicsCompletedCount === 0);

  if (isNewUser) {
    return (
      <div className="dashboard-empty card">
        <h2 className="empty-title">Your study space is ready</h2>
        <p className="empty-desc">
          Your dashboard fills in as you learn. Start by taking a quick assessment to identify your strengths and weaknesses.
        </p>
        <button onClick={() => navigate('/search')} className="btn btn-primary">
          Take First Assessment
        </button>
      </div>
    );
  }

  return (
    <div className="dashboard-view">
      <header className="dashboard-header-block">
        <h1 className="welcome-title">
          Welcome back, {user?.name || "Scholar"}.
        </h1>
        <p className="welcome-desc">
          Ready to make progress on your learning trail today?
        </p>
      </header>

      {/* Stats row */}
      <div className="stats-grid">
        <div className="stat-card stat-card--time card">
          <span className="stat-label">Study time this week</span>
          <div className="stat-value-wrapper">
            <span className="stat-value stat-number">
              {Math.round(dashboardData.studyTimeMinutes)}
            </span>
            <span className="stat-unit">mins</span>
          </div>
        </div>

        <div className="stat-card stat-card--completed card">
          <span className="stat-label">Subtopics completed</span>
          <div className="stat-value-wrapper">
            <span className="stat-value stat-number">
              {dashboardData.topicsCompletedCount}
            </span>
            <span className="stat-unit">Subtopics</span>
          </div>
        </div>

        <div className="stat-card stat-card--streak card">
          <span className="stat-label">Current streak</span>
          <div className="stat-value-wrapper">
            <span className="stat-value stat-number">
              {dashboardData.streakDays}
            </span>
            <span className="stat-unit">days</span>
          </div>
        </div>
      </div>

      {/* Main split widgets */}
      <div className="dashboard-widgets-grid">
        {/* Left Column: All Roadmaps */}
        <div className="widget-left card">
          <div className="widget-header">
            <h3>Your Learning Roadmaps</h3>
            <button
              onClick={() => navigate("/roadmap")}
              className="btn btn-secondary btn-sm"
            >
              View All Roadmaps
            </button>
          </div>

          <div className="roadmap-preview-list">
            {allRoadmaps.length > 0 ? (
              allRoadmaps.map((roadmap, index) => (
                <div key={roadmap.courseId} className="roadmap-preview-node">
                  <div className="node-marker-wrapper">
                    <div className={`node-marker ${index === 0 ? "active" : ""}`}>
                      <svg className="leaf-icon" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 11v1c0 1.66 1.34 3 3 3h1v2.93zm4.9-3.24l-2.9-2.9C15.53 10.28 16 9.2 16 8c0-2.21-1.79-4-4-4S8 5.79 8 8c0 .24.04.47.09.7L4.1 4.7C5.81 3.03 8.28 2 11 2c5.52 0 10 4.48 10 10 0 1.82-.49 3.53-1.1 4.69z" />
                      </svg>
                    </div>
                    {index < allRoadmaps.length - 1 && (
                      <div className="node-connector"></div>
                    )}
                  </div>
                  <div className="node-details">
                    <span className="node-subtopic">{roadmap.courseTitle}</span>
                    <h4 className="node-title">
                      {roadmap.nextLesson?.title || 'No lessons yet'}
                      <span className="roadmap-progress">
                        {roadmap.completedLessons}/{roadmap.totalLessons} completed
                      </span>
                    </h4>
                    <span className="node-day">
                      {roadmap.completedLessons === roadmap.totalLessons ? 'Completed' : `${roadmap.totalLessons - roadmap.completedLessons} lessons remaining`}
                    </span>
                  </div>
                  <button
                    onClick={() => navigate(`/courses/${roadmap.courseId}`)}
                    className="btn btn-primary btn-sm node-action-btn"
                  >
                    Resume
                  </button>
                </div>
              ))
            ) : (
              <p className="no-roadmap-msg">
                No roadmaps generated yet. Go to Roadmaps page to create one!
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Weaknesses Snapshot */}
        <div className="widget-right card">
          <div className="widget-header">
            <h3>Weakness snapshot</h3>
          </div>

          <div className="weakness-snapshot-content">
            {dashboardData.weaknesses && dashboardData.weaknesses.length > 0 ? (
              <div className="weakness-list">
                <p className="weakness-desc-text">
                  Focus on these topics to optimize your learning path:
                </p>
                {dashboardData.weaknesses.map((w) => (
                  <div key={w.id} className="weakness-item">
                    <span className="tag tag-weak">{w.subtopic}</span>
                    <span className="weakness-score stat-number">
                      {w.accuracy}% accuracy
                    </span>
                  </div>
                ))}
                <div className="strengthen-action-box">
                  <Link to="/search" className="strengthen-link">
                    Strengthen a topic →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="no-weakness-box">
                
                <p>No critical weaknesses detected.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;