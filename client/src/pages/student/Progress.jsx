import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import './Progress.css';

export default function Progress() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadProgress() {
      try {
        const res = await api.get('/progress');
        setData(res.data);
      } catch (err) {
        setError('Failed to fetch progress metrics.');
      } finally {
        setLoading(false);
      }
    }
    loadProgress();
  }, []);

  if (loading) {
    return (
      <div className="progress-loading-screen">
        <div className="loading-spinner"></div>
        <p>Analyzing your learning history...</p>
      </div>
    );
  }

  const trends = data?.subtopicTrends || [];
  const courses = data?.courses || [];
  const logs = data?.activityLog || [];

  return (
    <div className="progress-page container">
      <header className="progress-header">
        <h1 className="display-title">My Progress</h1>
        <p className="subtitle">Your full learning history — trends, courses, and activity over time.</p>
      </header>

      {error && <div className="error-alert card">{error}</div>}

      {/* Score trends per subtopic */}
      <div className="progress-card-accuracy card" style={{ marginBottom: '20px' }}>
        <h3 className="section-subtitle">Score Trends by Subtopic</h3>
        <div className="accuracy-list">
          {trends.length > 0 ? (
            trends.map((t, i) => {
              const first = t.attempts[0]?.score;
              const last = t.attempts[t.attempts.length - 1]?.score;
              const improved = t.attempts.length > 1 && last > first;
              return (
                <div key={i} className="accuracy-item-row" style={{ marginBottom: '16px' }}>
                  <div className="item-row-header">
                    <span className="accuracy-subtopic">{t.subtopic}</span>
                    {t.attempts.length > 1 && (
                      <span
                        className="stat-number"
                        style={{ fontSize: '12px', fontWeight: 700, color: improved ? '#2f855a' : '#718096' }}
                      >
                        {improved ? '↑' : ''} {first}% → {last}%
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                    {t.attempts.map((a, idx) => (
                      <span
                        key={idx}
                        title={new Date(a.date).toLocaleDateString()}
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: '10px',
                          background: a.score < 70 ? '#fff5f5' : a.score <= 85 ? '#fffaf0' : '#f0fff4',
                          color: a.score < 70 ? '#c53030' : a.score <= 85 ? '#b7791f' : '#2f855a',
                          border: `1px solid ${a.score < 70 ? '#fed7d7' : a.score <= 85 ? '#feebc8' : '#c6f6d5'}`,
                        }}
                      >
                        Attempt {idx + 1}: {a.score}%
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          ) : (
            <p className="no-accuracy-msg">No assessments taken yet — trends will appear here after your first one.</p>
          )}
        </div>
      </div>

      {/* Course completion history */}
      <div className="progress-card-stats card" style={{ marginBottom: '20px' }}>
        <h3 className="section-subtitle">Course Completion History</h3>
        <div className="stats-list">
          {courses.length > 0 ? (
            courses.map((c) => (
              <div key={c.id} style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span className="stat-label" style={{ fontWeight: 600 }}>{c.title}</span>
                  <span className="stat-number" style={{ fontSize: '12px' }}>
                    {c.completedVideos}/{c.totalVideos} videos
                  </span>
                </div>
                <div style={{ height: '6px', background: '#edf2f7', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${c.completionPercent}%`,
                      background: c.completionPercent === 100 ? '#38a169' : '#3182ce',
                      transition: 'width 0.3s',
                    }}
                  />
                </div>
                <span style={{ fontSize: '11px', color: '#718096' }}>
                  {new Date(c.createdAt).toLocaleDateString()} &bull; {c.completionPercent}% complete
                </span>
              </div>
            ))
          ) : (
            <p className="no-accuracy-msg">No courses generated yet.</p>
          )}
        </div>
      </div>

      {/* Full activity log */}
      <div className="progress-history card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 className="section-subtitle" style={{ margin: 0 }}>Full Activity History</h3>
          {logs.length > 0 && (
            <button
              className="btn btn-secondary btn-sm"
              style={{ color: '#e53e3e', borderColor: '#feb2b2' }}
              onClick={async () => {
                if (window.confirm('Are you sure you want to clear your activity history?')) {
                  try {
                    await api.delete('/progress/activity-log');
                    setData((prev) => ({ ...prev, activityLog: [] }));
                  } catch (err) {
                    alert('Failed to clear activity history.');
                  }
                }
              }}
            >
              Clear History
            </button>
          )}
        </div>
        <div className="history-timeline">
          {logs.length > 0 ? (
            logs.map((log) => (
              <div key={log.id} className="history-row">
                <div className="history-dot"></div>
                <div className="history-details">
                  <div className="history-action-text capitalize">
                    {log.activity_type.replace(/_/g, ' ')}
                    {log.duration_minutes ? ` · ${log.duration_minutes} min` : ''}
                  </div>
                  <div className="history-date">
                    {new Date(log.created_at || log.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="no-history-msg">No activity yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}