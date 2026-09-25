import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import './Search.css';

export default function Search() {
  const navigate = useNavigate();

  // Navigation steps: 1 = Subject, 2 = Topic, 3 = Subtopic, 4 = Difficulty
  const [step, setStep] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  // Selections
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState(null);

  // Catalog options
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ✅ Dynamic trending suggestions
  const [trendingSuggestions, setTrendingSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  // Fetch subjects on mount
  useEffect(() => {
    async function loadSubjects() {
      setLoading(true);
      try {
        const res = await api.get('/catalog/subjects');
        setSubjects(res.data);
      } catch (err) {
        setError('Failed to load subjects. Please try again.');
      } finally {
        setLoading(false);
      }
    }
    loadSubjects();
  }, []);

  // ✅ Fetch trending/popular subtopics on mount
  useEffect(() => {
    async function loadTrendingSuggestions() {
      setSuggestionsLoading(true);
      try {
        // Fetch popular subtopics based on assessment activity
        const res = await api.get('/catalog/trending');
        if (res.data && res.data.length > 0) {
          setTrendingSuggestions(res.data);
        } else {
          // Fallback: fetch some random subtopics if no trending data
          const fallbackRes = await api.get('/catalog/search?q=');
          if (fallbackRes.data && fallbackRes.data.length > 0) {
            // Take first 5 as suggestions
            setTrendingSuggestions(fallbackRes.data.slice(0, 5));
          }
        }
      } catch (err) {
        console.error('Failed to load trending suggestions:', err);
        // Fallback: try to get some subtopics from the catalog
        try {
          const fallbackRes = await api.get('/catalog/search?q=');
          if (fallbackRes.data && fallbackRes.data.length > 0) {
            setTrendingSuggestions(fallbackRes.data.slice(0, 5));
          }
        } catch (e) {
          // If all fails, leave empty - user can still search
          console.warn('No suggestions available');
        }
      } finally {
        setSuggestionsLoading(false);
      }
    }
    loadTrendingSuggestions();
  }, []);

  // Fetch topics when subject changes
  useEffect(() => {
    if (!selectedSubject) {
      setTopics([]);
      return;
    }
    async function loadTopics() {
      setLoading(true);
      try {
        const res = await api.get(`/catalog/subjects/${selectedSubject.id}/topics`);
        setTopics(res.data);
      } catch (err) {
        setError('Failed to load topics.');
      } finally {
        setLoading(false);
      }
    }
    loadTopics();
  }, [selectedSubject]);

  // Fetch subtopics when topic changes
  useEffect(() => {
    if (!selectedTopic) {
      setSubtopics([]);
      return;
    }
    async function loadSubtopics() {
      setLoading(true);
      try {
        const res = await api.get(`/catalog/topics/${selectedTopic.id}/subtopics`);
        setSubtopics(res.data);
      } catch (err) {
        setError('Failed to load subtopics.');
      } finally {
        setLoading(false);
      }
    }
    loadSubtopics();
  }, [selectedTopic]);

  // Perform search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      try {
        const res = await api.get(`/catalog/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(res.data);
      } catch (err) {
        console.error('Fuzzy search error:', err);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // ✅ Handle suggestion click - works the same as before
  const handleSuggestionClick = async (subtopic) => {
    setLoading(true);
    try {
      // The subtopic object already has all the data we need
      setSelectedSubject({ 
        id: subtopic.subject_id, 
        name: subtopic.subject_name 
      });
      setSelectedTopic({ 
        id: subtopic.topic_id, 
        name: subtopic.topic_name 
      });
      setSelectedSubtopic({ 
        id: subtopic.id, 
        name: subtopic.name 
      });
      setStep(4); // Jump directly to difficulty selection
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubjectSelect = (sub) => {
    setSelectedSubject(sub);
    setSelectedTopic(null);
    setSelectedSubtopic(null);
    setStep(2);
  };

  const handleTopicSelect = (top) => {
    setSelectedTopic(top);
    setSelectedSubtopic(null);
    setStep(3);
  };

  const handleSubtopicSelect = (subt) => {
    setSelectedSubtopic(subt);
    setStep(4);
  };

  const handleStartAssessment = async () => {
    if (!selectedSubject || !selectedTopic || !selectedSubtopic || !selectedDifficulty) {
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/assessments', {
        subject_id: selectedSubject.id,
        topic_id: selectedTopic.id,
        subtopic_id: selectedSubtopic.id,
        difficulty: selectedDifficulty
      });
      const { session } = res.data;
      navigate(`/assessment/${session.id}`, { state: { questions: res.data.questions } });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to start assessment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="search-preferences-page">
      <div className="page-header">
        <h1 className="display-title">Choose your path</h1>
        <p className="subtitle">Let's find out what you know so we can customize your customized learning trail.</p>
      </div>

      {/* Large Search Input with suggestion chips */}
      <div className="search-container">
        <div className="search-bar-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            className="search-input-pill"
            placeholder="Search for subtopics"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {searchResults.length > 0 && (
          <div className="search-dropdown card">
            {searchResults.map((item) => (
              <div
                key={item.id}
                className="search-dropdown-item"
                onClick={() => {
                  setSelectedSubject({ id: item.subject_id, name: item.subject_name });
                  setSelectedTopic({ id: item.topic_id, name: item.topic_name });
                  setSelectedSubtopic({ id: item.id, name: item.name });
                  setSearchQuery('');
                  setSearchResults([]);
                  setStep(4);
                }}
              >
                <div className="item-title">{item.name}</div>
                <div className="item-meta">{item.subject_name} → {item.topic_name}</div>
              </div>
            ))}
          </div>
        )}

        {/* Dynamic Trending Suggestions */}
        <div className="trending-suggestions">
          <span className="suggestion-label">
            {suggestionsLoading ? 'Loading suggestions...' : 'Popular Topics:'}
          </span>
          {trendingSuggestions.length > 0 ? (
            trendingSuggestions.map((item) => (
              <button
                key={item.id}
                className="suggestion-chip"
                onClick={() => handleSuggestionClick(item)}
              >
                {item.name}
              </button>
            ))
          ) : (
            !suggestionsLoading && (
              <span className="suggestion-empty">No suggestions available. Try searching above.</span>
            )
          )}
        </div>
      </div>

      {/* Step Indicator connected pills */}
      <div className="stepper-wrapper">
        <div className="stepper-pills">
          <button
            className={`step-pill ${step === 1 ? 'active' : step > 1 ? 'completed' : ''}`}
            onClick={() => step > 1 && setStep(1)}
          >
            {step > 1 ? <span className="check">&bull;</span> : '1'} Subject
          </button>
          <div className="step-line" />
          <button
            className={`step-pill ${step === 2 ? 'active' : step > 2 ? 'completed' : ''}`}
            disabled={!selectedSubject}
            onClick={() => step > 2 && setStep(2)}
          >
            {step > 2 ? <span className="check">&bull;</span> : '2'} Topic
          </button>
          <div className="step-line" />
          <button
            className={`step-pill ${step === 3 ? 'active' : step > 3 ? 'completed' : ''}`}
            disabled={!selectedTopic}
            onClick={() => step > 3 && setStep(3)}
          >
            {step > 3 ? <span className="check">&bull;</span> : '3'} Subtopic
          </button>
          <div className="step-line" />
          <button
            className={`step-pill ${step === 4 ? 'active' : ''}`}
            disabled={!selectedSubtopic}
            onClick={() => selectedSubtopic && setStep(4)}
          >
            4 Difficulty
          </button>
        </div>
      </div>

      {error && <div className="error-banner card">{error}</div>}

      {/* Grid selector or form steps */}
      <div className="step-content-area">
        {loading && (
          <div className="loading-container">
            <div className="loading-spinner"></div>
          </div>
        )}

        {!loading && step === 1 && (
          <div className="selector-grid">
            {subjects.map((sub) => (
              <div
                key={sub.id}
                className={`grid-card card ${selectedSubject?.id === sub.id ? 'selected' : ''}`}
                onClick={() => handleSubjectSelect(sub)}
              >
                <h3 className="card-title">{sub.name}</h3>
                <p className="card-desc">{sub.description}</p>
              </div>
            ))}
          </div>
        )}

        {!loading && step === 2 && (
          <div>
            <div className="selection-breadcrumb">
              Selected Subject: <strong>{selectedSubject?.name}</strong>
            </div>
            <div className="selector-grid">
              {topics.map((top) => (
                <div
                  key={top.id}
                  className={`grid-card card ${selectedTopic?.id === top.id ? 'selected' : ''}`}
                  onClick={() => handleTopicSelect(top)}
                >
                  <h3 className="card-title">{top.name}</h3>
                  <p className="card-desc">{top.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && step === 3 && (
          <div>
            <div className="selection-breadcrumb">
              Selected Subject: <strong>{selectedSubject?.name}</strong> → Topic: <strong>{selectedTopic?.name}</strong>
            </div>
            <div className="selector-grid">
              {subtopics.map((subt) => (
                <div
                  key={subt.id}
                  className={`grid-card card ${selectedSubtopic?.id === subt.id ? 'selected' : ''}`}
                  onClick={() => handleSubtopicSelect(subt)}
                >
                  <h3 className="card-title">{subt.name}</h3>
                  <p className="card-desc">{subt.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && step === 4 && (
          <div className="difficulty-step">
            <div className="selection-breadcrumb">
              Selected Subject: <strong>{selectedSubject?.name}</strong> → Topic: <strong>{selectedTopic?.name}</strong> → Subtopic: <strong>{selectedSubtopic?.name}</strong>
            </div>
            <div className="difficulty-segmented">
              {[
                { key: 'beginner', title: 'Beginner', desc: 'Starting from scratch. Core terms, simple syntax, and basic syntax reviews.' },
                { key: 'intermediate', title: 'Intermediate', desc: 'You know the syntax. Focus on implementations, algorithms, and logical challenges.' },
                { key: 'advanced', title: 'Advanced', desc: 'Deep dive into efficiency, optimization, scale, and high-performance design.' }
              ].map((diff) => (
                <div
                  key={diff.key}
                  className={`diff-card card ${selectedDifficulty === diff.key ? 'selected' : ''}`}
                  onClick={() => setSelectedDifficulty(diff.key)}
                >
                  <h3 className="diff-title">{diff.title}</h3>
                  <p className="diff-desc">{diff.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Bar */}
      <div className="sticky-bottom-bar">
        <div className="selection-summary">
          {selectedSubject && (
            <span className="summary-pill">{selectedSubject.name}</span>
          )}
          {selectedTopic && (
            <>
              <span className="summary-arrow">→</span>
              <span className="summary-pill">{selectedTopic.name}</span>
            </>
          )}
          {selectedSubtopic && (
            <>
              <span className="summary-arrow">→</span>
              <span className="summary-pill">{selectedSubtopic.name}</span>
            </>
          )}
          {selectedDifficulty && (
            <>
              <span className="summary-arrow">→</span>
              <span className="summary-pill capitalize">{selectedDifficulty}</span>
            </>
          )}
        </div>
        <button
          className="btn btn-primary btn-large"
          disabled={!selectedSubject || !selectedTopic || !selectedSubtopic || !selectedDifficulty || loading}
          onClick={handleStartAssessment}
        >
          {loading ? 'Preparing...' : 'Start Assessment'}
        </button>
      </div>
    </div>
  );
}