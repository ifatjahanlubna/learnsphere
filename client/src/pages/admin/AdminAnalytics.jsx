// client/src/pages/admin/AdminAnalytics.jsx
import React, { useState, useEffect } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  Filler,
} from 'chart.js';
import api from '../../api/axios';
import './AdminAnalytics.css';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  Filler
);

export default function AdminAnalytics() {
  const [metrics, setMetrics] = useState(null);
  const [topSubtopics, setTopSubtopics] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [timeRange, setTimeRange] = useState('week');

  useEffect(() => {
    async function fetchAnalytics() {
      setLoading(true);
      try {
        const res = await api.get('/admin/analytics', {
          params: { range: timeRange }
        });
        setMetrics(res.data.metrics);
        setTopSubtopics(res.data.popularSubtopics || []);
        setRecentActivity(res.data.recentActivity || []);
      } catch (err) {
        setError('Failed to fetch user analytics.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchAnalytics();
  }, [timeRange]);

  if (loading) {
    return (
      <div className="telemetry-loading">
        <div className="loading-spinner"></div>
        <p>Loading user analytics...</p>
      </div>
    );
  }

  if (error) {
    return <div className="error-banner card">{error}</div>;
  }

  const totalStudents = metrics?.totalStudents || 0;
  const totalAssessments = metrics?.totalAssessments || 0;
  const avgScore = metrics?.avgScore || 0;
  const completionRate = metrics?.completionRate || 0;
  const totalCourses = metrics?.totalCourses || 0;

  // Helper to format date safely
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Date not recorded';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return 'Invalid date';
      return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Invalid date';
    }
  };

  // Helper to get activity description
  const getActivityDescription = (log) => {
    const meta = log.metadata_json || {};
    switch (log.activity_type) {
      case 'assessment_completed':
        const score = meta.score || meta.score_percent || '?';
        return ` scored ${score}% on an assessment`;
      case 'course_generated':
        return ` generated a new course${meta.title ? `: "${meta.title}"` : ''}`;
      case 'study_session_joined':
        return ' joined a study session';
      case 'video_watched':
        return ` watched "${meta.title || 'a video'}"`;
      case 'user_login':
        return ' logged in';
      default:
        return ` performed "${log.activity_type}"`;
    }
  };

  // Helper to get activity label
  const getActivityLabel = (type) => {
    const labels = {
      'assessment_completed': 'Assessment',
      'course_generated': 'Course',
      'study_session_joined': 'Study Session',
      'video_watched': 'Video',
      'user_login': 'Login'
    };
    return labels[type] || 'Activity';
  };

  // Helper to get badge class
  const getBadgeClass = (type) => {
    const classes = {
      'assessment_completed': 'assessment',
      'course_generated': 'course',
      'study_session_joined': 'study-session',
      'video_watched': 'video',
      'user_login': 'login'
    };
    return classes[type] || 'activity';
  };

  // Top subtopics chart data
  const subtopicChartData = {
    labels: topSubtopics.map(t => t.name || 'Unknown'),
    datasets: [
      {
        label: 'Assessments',
        data: topSubtopics.map(t => t.assessmentCount || 0),
        backgroundColor: ['#5FC993', '#2B6CB0', '#E2A33B', '#6B46C1', '#E53E3E'],
        borderColor: ['#4EB983', '#2B6CB0', '#D4952F', '#5B3BA8', '#C53030'],
        borderWidth: 2,
        borderRadius: 8,
      },
    ],
  };

  // Doughnut chart data for engagement breakdown
  const doughnutData = {
    labels: ['Assessments', 'Study Sessions', 'Courses', 'Videos'],
    datasets: [
      {
        data: [
          totalAssessments || 1,
          recentActivity.filter(a => a.activity_type === 'study_session_joined').length || 1,
          totalCourses || 1,
          recentActivity.filter(a => a.activity_type === 'video_watched').length || 1,
        ],
        backgroundColor: ['#5FC993', '#2B6CB0', '#E2A33B', '#E53E3E'],
        borderColor: ['#4EB983', '#2B6CB0', '#D4952F', '#C53030'],
        borderWidth: 2,
      },
    ],
  };

  // Chart options
  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: 'rgba(22, 32, 27, 0.9)',
        titleColor: '#FFFFFF',
        bodyColor: '#E6F2EA',
        cornerRadius: 8,
        padding: 12,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(22, 32, 27, 0.06)',
        },
        ticks: {
          font: {
            size: 11,
          },
        },
      },
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: {
            size: 11,
          },
        },
      },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          padding: 16,
          usePointStyle: true,
          pointStyle: 'circle',
          font: {
            size: 12,
            weight: '500',
          },
        },
      },
      tooltip: {
        backgroundColor: 'rgba(22, 32, 27, 0.9)',
        titleColor: '#FFFFFF',
        bodyColor: '#E6F2EA',
        cornerRadius: 8,
        padding: 12,
        callbacks: {
          label: function(context) {
            const total = context.dataset.data.reduce((a, b) => a + b, 0);
            const percentage = ((context.parsed / total) * 100).toFixed(1);
            return `${context.label}: ${context.parsed} (${percentage}%)`;
          }
        }
      },
    },
    cutout: '70%',
  };

  return (
    <div className="admin-analytics-page">
      <header className="page-header-block">
        <h1 className="display-title">User Analytics</h1>
        <p className="subtitle">
          Real data on how students are using LearnSphere — engagement, performance, and learning patterns.
        </p>
      </header>

      {/* Time Range Filter */}
      <div className="time-filter-bar">
        <button 
          className={`filter-btn ${timeRange === 'week' ? 'active' : ''}`}
          onClick={() => setTimeRange('week')}
        >
          This Week
        </button>
        <button 
          className={`filter-btn ${timeRange === 'month' ? 'active' : ''}`}
          onClick={() => setTimeRange('month')}
        >
          This Month
        </button>
        <button 
          className={`filter-btn ${timeRange === 'all' ? 'active' : ''}`}
          onClick={() => setTimeRange('all')}
        >
          All Time
        </button>
      </div>

      {/* Key Stats Cards */}
      <div className="stats-tiles-grid">
        <div className="stat-tile-item card">
          <span className="stat-number-mono">{totalStudents}</span>
          <span className="stat-label-title">Total Students</span>
        </div>

        <div className="stat-tile-item card">
          <span className="stat-number-mono">{totalAssessments}</span>
          <span className="stat-label-title">Assessments Taken</span>
          <span className="stat-sub">Avg. score: {avgScore}%</span>
        </div>

        <div className="stat-tile-item card">
          <span className="stat-number-mono">{totalCourses}</span>
          <span className="stat-label-title">Courses Generated</span>
        </div>

        <div className="stat-tile-item card">
          <span className="stat-number-mono">{completionRate}%</span>
          <span className="stat-label-title">Course Completion</span>
          <span className="stat-sub">Average across all courses</span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="charts-grid">
        
        {/* Bar Chart: Most Studied Subtopics */}
        <div className="chart-card card">
          <div className="chart-card-header">
            <h3>Most Studied Subtopics</h3>
            <span className="info-badge">By assessment count</span>
          </div>
          <div className="chart-container">
            {topSubtopics.length > 0 ? (
              <Bar data={subtopicChartData} options={barOptions} />
            ) : (
              <p className="empty-chart-text">No assessments taken yet.</p>
            )}
          </div>
        </div>

        {/* Doughnut Chart: Engagement Breakdown */}
        <div className="chart-card card">
          <div className="chart-card-header">
            <h3>Engagement Breakdown</h3>
            <span className="info-badge">Activity distribution</span>
          </div>
          <div className="chart-container doughnut-container">
            <Doughnut data={doughnutData} options={doughnutOptions} />
          </div>
        </div>

      </div>

      {/* Two Column Layout */}
      <div className="analytics-grid">
        
        {/* Most Studied Subtopics List */}
        <div className="analytics-card card">
          <div className="analytics-card-header">
            <h3>Subtopics Detail</h3>
            <span className="info-badge">Ranked by assessments</span>
          </div>
          <div className="topics-list">
            {topSubtopics.length === 0 ? (
              <p className="empty-info-text">No assessments taken yet.</p>
            ) : (
              topSubtopics.map((topic, idx) => (
                <div key={topic.id} className="topic-row">
                  <div className="topic-rank">{idx + 1}</div>
                  <div className="topic-info">
                    <span className="topic-name">{topic.name}</span>
                    <span className="topic-meta">
                      {topic.subject} → {topic.topic}
                    </span>
                  </div>
                  <div className="topic-count">
                    <span className="count-number">{topic.assessmentCount}</span>
                    <span className="count-label">assessments</span>
                  </div>
                  <div className="topic-bar-bg">
                    <div 
                      className="topic-bar-fill" 
                      style={{ 
                        width: `${Math.min(100, (topic.assessmentCount / (topSubtopics[0]?.assessmentCount || 1)) * 100)}%` 
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Student Activity Feed */}
        <div className="analytics-card card">
          <div className="analytics-card-header">
            <h3>Student Engagement</h3>
            <span className="info-badge">Last 10 activities</span>
          </div>
          <div className="activity-feed">
            {recentActivity.length === 0 ? (
              <p className="empty-info-text">No recent student activity.</p>
            ) : (
              recentActivity.map((log) => (
                <div key={log.id} className="activity-item">
                  <div className={`activity-type-badge ${getBadgeClass(log.activity_type)}`}>
                    {getActivityLabel(log.activity_type)}
                  </div>
                  <div className="activity-details">
                    <span className="activity-text">
                      {log.user_name || 'A student'}
                      <span className="activity-action">{getActivityDescription(log)}</span>
                    </span>
                    <span className="activity-time">{formatDate(log.created_at)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}