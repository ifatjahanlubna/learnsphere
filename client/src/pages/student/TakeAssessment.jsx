import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import api from '../../api/axios';
import './TakeAssessment.css';

export default function TakeAssessment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Load questions from router state if available, or fetch
  const [questions] = useState(location.state?.questions || []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // questionId -> selectedOptionKey

  // Status indicators
  const [savingStatus, setSavingStatus] = useState(''); // 'saving', 'saved', ''
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [timeExpired, setTimeExpired] = useState(false);

  // Timer: 5 minutes default countdown
  const [timeLeft, setTimeLeft] = useState(300);
  const timerRef = useRef(null);

  // If questions are not in router state, fetch them (optional fallback, normally passed from search)
  useEffect(() => {
    if (questions.length === 0) {
      setError('Questions pool is empty. Please select subject and start again.');
    }
  }, [questions]);

  const handleTimeExpired = useCallback(async () => {
    setTimeExpired(true);
    // Submit whatever we have
    try {
      await api.post(`/assessments/${id}/submit`);
    } catch (err) {
      console.error('Time-up auto-submit failed:', err);
    }
  }, [id]);

  // Countdown timer logic
  useEffect(() => {
    if (questions.length === 0 || timeExpired || submitting) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleTimeExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [questions, timeExpired, submitting, handleTimeExpired]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleOptionSelect = async (questionId, optionKey) => {
    if (submitting || timeExpired) return;

    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionKey,
    }));

    setSavingStatus('saving');
    try {
      await api.post(`/assessments/${id}/answers`, {
        question_id: questionId,
        selected_answer: optionKey,
      });
      setSavingStatus('saved');
      setTimeout(() => setSavingStatus(''), 2000);
    } catch (err) {
      setSavingStatus('error');
      console.error('Failed to autosave answer:', err);
    }
  };

  const handleNext = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    if (submitting || timeExpired) return;
    setSubmitting(true);
    try {
      await api.post(`/assessments/${id}/submit`);
      // Navigate to results
      navigate(`/assessment/${id}/result`);
    } catch (err) {
      setError('Failed to submit assessment. Please try again.');
      setSubmitting(false);
    }
  };

  if (timeExpired) {
    return (
      <div className="time-expired-interstitial">
        <div className="interstitial-card card">
          <div className="timer-icon">⏳</div>
          <h1 className="display-title">Time's up</h1>
          <p className="interstitial-text">Your assessment time has expired. All answered questions have been saved and submitted.</p>
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/assessment/${id}/result`)}
          >
            View Graded Results
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="assessment-loading-screen">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="assessment-error-screen container">
        <div className="card text-center error-card">
          <h2>No questions available</h2>
          <p>{error || 'Please restart the preferences selection.'}</p>
          <button className="btn btn-primary" onClick={() => navigate('/search')}>
            Back to Search
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const progressPercent = ((currentIdx + 1) / questions.length) * 100;

  return (
    <div className="take-assessment-page">
      {/* Top Header Panel */}
      <div className="assessment-navbar">
        <div className="navbar-left">
          <button className="btn-text-nav" onClick={() => navigate('/search')}>
            &larr; Exit
          </button>
          <div className="progress-indicator-text">
            Question <span className="stat-number">{currentIdx + 1}</span> of <span className="stat-number">{questions.length}</span>
          </div>
        </div>

        {/* Timer */}
        <div className="navbar-right">
          <div className="timer-pill">
            <span className="timer-label">Time Remaining:</span>
            <span className="timer-countdown stat-number">{formatTime(timeLeft)}</span>
          </div>
        </div>
      </div>

      {/* Progress Track */}
      <div className="progress-track-bar">
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      <div className="assessment-content container">
        <div className="question-panel card">
          {/* Question Text */}
          <h2 className="question-text">{currentQuestion.question_text}</h2>

          {/* MCQ Options */}
          <div className="options-list">
            {currentQuestion.options && currentQuestion.options.map((option) => {
              const isSelected = answers[currentQuestion.id] === option.key;
              return (
                <div
                  key={option.key}
                  className={`mcq-option-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleOptionSelect(currentQuestion.id, option.key)}
                >
                  <div className="option-letter stat-number">{option.key}</div>
                  <div className="option-text">{option.text}</div>
                </div>
              );
            })}
          </div>
        </div>

        {error && <div className="error-banner card">{error}</div>}

        {/* Bottom Nav Actions */}
        <div className="assessment-footer">
          <div className="footer-left">
            <button
              className="btn btn-secondary"
              disabled={currentIdx === 0}
              onClick={handleBack}
            >
              Back
            </button>
          </div>

          {/* Autosave Status message */}
          <div className="footer-center">
            {savingStatus === 'saving' && (
              <span className="save-status saving">
                <span className="dot-pulse" /> Saving...
              </span>
            )}

            {savingStatus === 'error' && (
              <span className="save-status error">
                &times; Connection issue
              </span>
            )}
          </div>

          <div className="footer-right">
            {currentIdx < questions.length - 1 ? (
              <button className="btn btn-primary" onClick={handleNext}>
                Next Question
              </button>
            ) : (
              <button
                className="btn btn-primary btn-submit-assessment"
                disabled={submitting}
                onClick={handleSubmit}
              >
                {submitting ? 'Submitting...' : 'Finish & Submit'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
