import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import './AssessmentResult.css';

export default function AssessmentResult() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [scorecard, setScorecard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [expandedIndex, setExpandedIndex] = useState(null);

  useEffect(() => {
    async function loadResults() {
      try {
        const res = await api.get(`/assessments/${id}/result`);
        setSession(res.data.session);
        setScorecard(res.data.scorecard);
      } catch (err) {
        setError('Failed to load assessment results.');
      } finally {
        setLoading(false);
      }
    }
    loadResults();
  }, [id]);

  const handleGenerateCourse = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const res = await api.post('/courses/generate', {
        assessment_id: id,
      });
      const course = res.data;
      navigate(`/courses/${course.id}`);
    } catch (err) {
      setError('Failed to generate customized course playlist.');
      setGenerating(false);
    }
  };

  const toggleExpand = (idx) => {
    setExpandedIndex(expandedIndex === idx ? null : idx);
  };

  if (loading) {
    return (
      <div className="result-loading-screen">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="result-error-screen container">
        <div className="card error-card text-center">
          <h2>Oops!</h2>
          <p>{error}</p>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const score = parseFloat(session.score || 0);
  let feedbackMessage = '';
  let scoreClass = 'mint';

  if (score < 70) {
    feedbackMessage = 'We noticed some gaps. Let’s strengthen this subtopic together.';
    scoreClass = 'clay';
  } else if (score <= 85) {
    feedbackMessage = 'Solid understanding. A bit of revision will make it perfect.';
    scoreClass = 'amber';
  } else {
    feedbackMessage = 'Excellent work! You’ve demonstrated strong proficiency here.';
  }

  return (
    <div className="assessment-result-page">
      <div className="result-header">
        <h1 className="display-title">Assessment Summary</h1>
        <p className="subtitle">
          {session.subject?.name} &rarr; {session.topic?.name} &rarr; {session.subtopic?.name}
        </p>
      </div>

      {/* Hero Score Widget */}
      <div className="score-hero-container card">
        <div className={`score-ring ${scoreClass}`}>
          <div className="score-number-wrapper">
            <span className="score-num stat-number">{Math.round(score)}</span>
            <span className="score-percent">%</span>
          </div>
        </div>
        <div className="score-feedback">
          <h2>{feedbackMessage}</h2>
          <p>We’ve analyzed your responses to map out a custom course matching your knowledge level.</p>
        </div>
      </div>

      {/* Performance Analysis Panel */}
      {session.ai_analysis && (
        <div className="performance-analysis-container card">
          <div className="performance-analysis-header">

            <h2>Performance Analysis</h2>
          </div>

          <div className="performance-analysis-grid">
            <div className="performance-analysis-block strengths">
              <h3>Strengths</h3>
              <p>{session.ai_analysis.strengths}</p>
            </div>
            <div className="performance-analysis-block weaknesses">
              <h3> Areas for Improvement</h3>
              <p>{session.ai_analysis.weaknesses}</p>
            </div>
          </div>

          {session.ai_analysis.recommendations && session.ai_analysis.recommendations.length > 0 && (
            <div className="performance-analysis-recommendations">
              <h3>Recommended Next Steps</h3>
              <ul>
                {session.ai_analysis.recommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Action CTA Bar */}
      <div className="result-actions-strip card">
        <div className="strip-text">
          <h3>Ready for your personalized learning plan?</h3>
          <p>Get a custom playlist focusing exactly on the skills you need to develop.</p>
        </div>
        <div className="strip-buttons">
          <button className="btn btn-secondary" onClick={() => navigate('/search')}>
            Retry Another Topic
          </button>
          <button
            className="btn btn-primary btn-large"
            disabled={generating}
            onClick={handleGenerateCourse}
          >
            {generating ? 'Generating Course...' : 'Generate Custom Playlist'}
          </button>
        </div>
      </div>

      {/* Per-Question Breakdown List */}
      <div className="breakdown-section">
        <h2 className="section-title">Question Breakdown</h2>
        <div className="breakdown-list">
          {scorecard.map((item, idx) => {
            const isCorrect = item.is_correct;
            const isExpanded = expandedIndex === idx;

            return (
              <div
                key={item.id}
                className={`breakdown-row card ${isCorrect ? 'correct' : 'incorrect'}`}
              >
                <div className="row-main" onClick={() => toggleExpand(idx)}>
                  <div className="row-status-indicator">
                    {isCorrect ? (
                      <span className="status-badge correct-badge"> Correct</span>
                    ) : (
                      <span className="status-badge incorrect-badge"> Incorrect</span>
                    )}
                  </div>
                  <h3 className="row-question-text">{item.question_text}</h3>
                  <button className="btn-expand-row">
                    {isExpanded ? 'Hide' : 'Explain'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="row-details">
                    <div className="answer-comparison">
                      <div className="answer-pill yours">
                        <span className="label">Your Answer:</span>
                        <strong className="val">{item.selected_answer || 'Skipped'}</strong>
                      </div>
                      <div className="answer-pill correct-ans">
                        <span className="label">Correct Answer:</span>
                        <strong className="val">{item.correct_answer}</strong>
                      </div>
                    </div>

                    <div className="explanation-box">
                      <h4>Explanation</h4>
                      <p>{item.explanation || 'No explanation provided.'}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
