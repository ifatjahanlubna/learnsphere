import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/Modal';
import './CurriculumManage.css';

export default function CurriculumManage() {
  // Curriculum directory states
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);

  // Custom Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({ title: '', message: '', onConfirm: () => {} });

  // Selections
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedSubtopic, setSelectedSubtopic] = useState(null);

  // Loading & Error states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Slide Over Panel Control
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelMode, setPanelMode] = useState('create'); // 'create', 'edit'
  const [panelType, setPanelType] = useState('subject'); // 'subject', 'topic', 'subtopic'
  const [panelItem, setPanelItem] = useState(null); // Item to edit
  
  // Form fields
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');

  // Questions management states
  const [subtopicQuestions, setSubtopicQuestions] = useState([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState(null); // For question edit
  const [qText, setQText] = useState('');
  const [qDifficulty, setQDifficulty] = useState('beginner');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctKey, setCorrectKey] = useState('A');
  const [qExplanation, setQExplanation] = useState('');

  // Initial load
  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/catalog/subjects');
      setSubjects(res.data);
    } catch (err) {
      setError('Failed to fetch subjects.');
    } finally {
      setLoading(false);
    }
  };

  const selectSubject = async (subject) => {
    setSelectedSubject(subject);
    setSelectedTopic(null);
    setSelectedSubtopic(null);
    setTopics([]);
    setSubtopics([]);
    try {
      const res = await api.get(`/catalog/subjects/${subject.id}/topics`);
      setTopics(res.data);
    } catch (err) {
      setError('Failed to load topics for this subject.');
    }
  };

  const selectTopic = async (topic) => {
    setSelectedTopic(topic);
    setSelectedSubtopic(null);
    setSubtopics([]);
    setSubtopicQuestions([]);
    try {
      const res = await api.get(`/catalog/topics/${topic.id}/subtopics`);
      setSubtopics(res.data);
    } catch (err) {
      setError('Failed to load subtopics for this topic.');
    }
  };

  const selectSubtopic = async (subtopic) => {
    setSelectedSubtopic(subtopic);
    setQuestionsLoading(true);
    try {
      const res = await api.get('/admin/questions', { params: { subtopic_id: subtopic.id } });
      setSubtopicQuestions(res.data);
    } catch (err) {
      setError('Failed to load questions for this subtopic.');
    } finally {
      setQuestionsLoading(false);
    }
  };

  // Open Question Modal for Create
  const openQuestionModal = () => {
    setEditingQuestionId(null);
    setQText('');
    setQDifficulty('beginner');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setCorrectKey('A');
    setQExplanation('');
    setQuestionModalOpen(true);
  };

  // Open Question Modal for Edit
  const openQuestionEditModal = (question) => {
    setEditingQuestionId(question.id);
    setQText(question.question_text);
    setQDifficulty(question.difficulty);
    setOptA(question.options.find(o => o.key === 'A')?.text || '');
    setOptB(question.options.find(o => o.key === 'B')?.text || '');
    setOptC(question.options.find(o => o.key === 'C')?.text || '');
    setOptD(question.options.find(o => o.key === 'D')?.text || '');
    setCorrectKey(question.correct_answer);
    setQExplanation(question.explanation || '');
    setQuestionModalOpen(true);
  };

  // Handle Question Submit (Create or Update)
  const handleQuestionSubmit = async (e) => {
    e.preventDefault();
    if (!qText.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) {
      setError('Question text and all 4 options are required.');
      return;
    }

    const options = [
      { key: 'A', text: optA.trim() },
      { key: 'B', text: optB.trim() },
      { key: 'C', text: optC.trim() },
      { key: 'D', text: optD.trim() },
    ];

    try {
      let res;
      if (editingQuestionId) {
        // Update existing question
        res = await api.patch(`/admin/questions/${editingQuestionId}`, {
          question_text: qText.trim(),
          options,
          difficulty: qDifficulty,
          correct_answer: correctKey,
          explanation: qExplanation.trim(),
        });
        setSubtopicQuestions(subtopicQuestions.map(q => 
          q.id === editingQuestionId ? res.data : q
        ));
      } else {
        // Create new question
        res = await api.post('/admin/questions', {
          subtopic_id: selectedSubtopic.id,
          question_text: qText.trim(),
          options,
          difficulty: qDifficulty,
          correct_answer: correctKey,
          explanation: qExplanation.trim(),
        });
        setSubtopicQuestions([res.data, ...subtopicQuestions]);
      }
      setQuestionModalOpen(false);
      setEditingQuestionId(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save question.');
    }
  };

  const handleDeleteQuestion = (q) => {
    triggerConfirm(
      'Delete Question',
      `Are you sure you want to delete this question: "${q.question_text.slice(0, 50)}..."?`,
      async () => {
        try {
          await api.delete(`/admin/questions/${q.id}`);
          setSubtopicQuestions(subtopicQuestions.filter((item) => item.id !== q.id));
        } catch (err) {
          setError(err.response?.data?.error || 'Failed to delete question.');
        }
      }
    );
  };

  // Open Slide-Over Panel
  const openPanel = (type, mode, item = null) => {
    setPanelType(type);
    setPanelMode(mode);
    setPanelItem(item);
    
    if (mode === 'edit' && item) {
      setFormName(item.name);
      setFormDesc(item.description || '');
    } else {
      setFormName('');
      setFormDesc('');
    }
    setPanelOpen(true);
    setError('');
  };

  // Submit Panel Form
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      setError('Name field is required.');
      return;
    }

    try {
      let res;
      if (panelType === 'subject') {
        if (panelMode === 'create') {
          res = await api.post('/admin/subjects', { name: formName, description: formDesc });
          setSubjects([...subjects, res.data]);
        } else {
          res = await api.patch(`/admin/subjects/${panelItem.id}`, { name: formName, description: formDesc });
          setSubjects(subjects.map(s => s.id === panelItem.id ? res.data : s));
          if (selectedSubject?.id === panelItem.id) setSelectedSubject(res.data);
        }
      } else if (panelType === 'topic') {
        if (panelMode === 'create') {
          res = await api.post('/admin/topics', { name: formName, description: formDesc, subject_id: selectedSubject.id });
          setTopics([...topics, res.data]);
        } else {
          res = await api.patch(`/admin/topics/${panelItem.id}`, { name: formName, description: formDesc, subject_id: selectedSubject.id });
          setTopics(topics.map(t => t.id === panelItem.id ? res.data : t));
          if (selectedTopic?.id === panelItem.id) setSelectedTopic(res.data);
        }
      } else if (panelType === 'subtopic') {
        if (panelMode === 'create') {
          res = await api.post('/admin/subtopics', { name: formName, description: formDesc, topic_id: selectedTopic.id });
          setSubtopics([...subtopics, res.data]);
        } else {
          res = await api.patch(`/admin/subtopics/${panelItem.id}`, { name: formName, description: formDesc, topic_id: selectedTopic.id });
          setSubtopics(subtopics.map(s => s.id === panelItem.id ? res.data : s));
          if (selectedSubtopic?.id === panelItem.id) setSelectedSubtopic(res.data);
        }
      }
      setPanelOpen(false);
      setError('');
    } catch (err) {
      const details = err.response?.data?.details;
      const detailStr = Array.isArray(details) ? details.map(d => d.message).join(' ') : '';
      setError(detailStr ? `${err.response?.data?.error || 'Validation failed'}: ${detailStr}` : (err.response?.data?.error || 'Form submission failed.'));
    }
  };

  const triggerConfirm = (title, message, onConfirm) => {
    setModalConfig({
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setModalOpen(false);
      }
    });
    setModalOpen(true);
  };

  // Delete Item
  const handleDelete = (type, item) => {
    const confirmMessage = `Are you sure you want to delete the ${type} "${item.name}"?`;
    
    triggerConfirm(
      'Confirm Deletion',
      confirmMessage,
      async () => {
        setError('');
        try {
          if (type === 'subject') {
            await api.delete(`/admin/subjects/${item.id}`);
            setSubjects(subjects.filter(s => s.id !== item.id));
            if (selectedSubject?.id === item.id) {
              setSelectedSubject(null);
              setTopics([]);
              setSelectedTopic(null);
              setSubtopics([]);
            }
          } else if (type === 'topic') {
            await api.delete(`/admin/topics/${item.id}`);
            setTopics(topics.filter(t => t.id !== item.id));
            if (selectedTopic?.id === item.id) {
              setSelectedTopic(null);
              setSubtopics([]);
            }
          } else if (type === 'subtopic') {
            await api.delete(`/admin/subtopics/${item.id}`);
            setSubtopics(subtopics.filter(s => s.id !== item.id));
            if (selectedSubtopic?.id === item.id) setSelectedSubtopic(null);
          }
        } catch (err) {
          const details = err.response?.data?.details;
          const detailStr = Array.isArray(details) ? details.map(d => d.message).join(' ') : '';
          setError(detailStr ? `${err.response?.data?.error || 'Deletion failed'}: ${detailStr}` : (err.response?.data?.error || 'Deletion failed.'));
        }
      }
    );
  };

  return (
    <div className="curriculum-manager-page">
      <header className="page-header-block">
        <h1 className="display-title">Curriculum Hierarchy</h1>
        <p className="subtitle">Manage subjects, topics, subtopics and enforce structural dependencies.</p>
      </header>

      {error && (
        <div className="error-banner card">
          <span className="error-icon">⚠️</span>
          <div className="error-text-content">
            <h4>Constraint Warning</h4>
            <p>{error}</p>
          </div>
          <button className="btn-close-error" onClick={() => setError('')}>&times;</button>
        </div>
      )}

      {loading && (
        <div className="curriculum-loading">
          <div className="loading-spinner"></div>
        </div>
      )}

      <div className="curriculum-columns-grid">
        
        {/* Column 1: Subjects */}
        <div className="directory-column card">
          <div className="column-header">
            <h3>Subjects</h3>
            <button className="btn-add-item" onClick={() => openPanel('subject', 'create')}>
              + Add
            </button>
          </div>
          <div className="column-list">
            {subjects.map(s => (
              <div 
                key={s.id} 
                className={`directory-item ${selectedSubject?.id === s.id ? 'active' : ''}`}
                onClick={() => selectSubject(s)}
              >
                <div className="item-text-info">
                  <span className="item-name">{s.name}</span>
                  {s.description && <span className="item-desc">{s.description}</span>}
                </div>
                <div className="item-actions">
                  <button className="btn-icon-action edit" onClick={(e) => { e.stopPropagation(); openPanel('subject', 'edit', s); }}>✏️</button>
                  <button className="btn-icon-action delete" onClick={(e) => { e.stopPropagation(); handleDelete('subject', s); }}>🗑️</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 2: Topics */}
        <div className="directory-column card">
          <div className="column-header">
            <h3>Topics</h3>
            {selectedSubject ? (
              <button className="btn-add-item" onClick={() => openPanel('topic', 'create')}>
                + Add
              </button>
            ) : (
              <span className="selection-disabled-badge">Select Subject</span>
            )}
          </div>
          <div className="column-list">
            {!selectedSubject ? (
              <div className="select-placeholder">Select a subject on the left to manage topics</div>
            ) : topics.length === 0 ? (
              <div className="select-placeholder">No topics created under this subject yet.</div>
            ) : (
              topics.map(t => (
                <div 
                  key={t.id} 
                  className={`directory-item ${selectedTopic?.id === t.id ? 'active' : ''}`}
                  onClick={() => selectTopic(t)}
                >
                  <div className="item-text-info">
                    <span className="item-name">{t.name}</span>
                    {t.description && <span className="item-desc">{t.description}</span>}
                  </div>
                  <div className="item-actions">
                    <button className="btn-icon-action edit" onClick={(e) => { e.stopPropagation(); openPanel('topic', 'edit', t); }}>✏️</button>
                    <button className="btn-icon-action delete" onClick={(e) => { e.stopPropagation(); handleDelete('topic', t); }}>🗑️</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 3: Subtopics */}
        <div className="directory-column card">
          <div className="column-header">
            <h3>Subtopics</h3>
            {selectedTopic ? (
              <button className="btn-add-item" onClick={() => openPanel('subtopic', 'create')}>
                + Add
              </button>
            ) : (
              <span className="selection-disabled-badge">Select Topic</span>
            )}
          </div>
          <div className="column-list">
            {!selectedTopic ? (
              <div className="select-placeholder">Select a topic to manage subtopics</div>
            ) : subtopics.length === 0 ? (
              <div className="select-placeholder">No subtopics created under this topic yet.</div>
            ) : (
              subtopics.map(s => (
                <div 
                  key={s.id} 
                  className={`directory-item ${selectedSubtopic?.id === s.id ? 'active' : ''}`}
                  onClick={() => selectSubtopic(s)}
                >
                  <div className="item-text-info">
                    <span className="item-name">{s.name}</span>
                    {s.description && <span className="item-desc">{s.description}</span>}
                  </div>
                  <div className="item-actions">
                    <button className="btn-icon-action edit" onClick={(e) => { e.stopPropagation(); openPanel('subtopic', 'edit', s); }}>✏️</button>
                    <button className="btn-icon-action delete" onClick={(e) => { e.stopPropagation(); handleDelete('subtopic', s); }}>🗑️</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 4: Questions */}
        <div className="directory-column card" style={{ minWidth: '320px' }}>
          <div className="column-header">
            <h3>Questions</h3>
            {selectedSubtopic ? (
              <button className="btn-add-item" onClick={() => openQuestionModal()}>
                + Add
              </button>
            ) : (
              <span className="selection-disabled-badge">Select Subtopic</span>
            )}
          </div>
          <div className="column-list">
            {!selectedSubtopic ? (
              <div className="select-placeholder">Select a subtopic on the left to manage questions</div>
            ) : questionsLoading ? (
              <div className="select-placeholder">Loading questions...</div>
            ) : subtopicQuestions.length === 0 ? (
              <div className="select-placeholder">No questions added to this subtopic yet.</div>
            ) : (
                    subtopicQuestions.map((q, idx) => (
                      <div key={q.id} className="directory-item question-item">
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                          <span className={`difficulty-tag ${q.difficulty}`}>
                            {q.difficulty}
                          </span>
                          <div className="item-actions">
                            <button className="btn-icon-action" onClick={(e) => { e.stopPropagation(); }}>
                              ✏️
                            </button>
                            <button className="btn-icon-action delete" onClick={(e) => { e.stopPropagation(); handleDeleteQuestion(q); }}>
                              🗑️
                            </button>
                          </div>
                        </div>
                        <span className="question-text-preview">
                          {idx + 1}. {q.question_text}
                        </span>
                        <span className="question-answer-preview">
                          Answer: <strong>{q.correct_answer}</strong>
                        </span>
                      </div>
                    ))
            )}
          </div>
        </div>

      </div>

      {/* Reusable Slide-Over Panel */}
      {panelOpen && (
        <div className="slide-over-backdrop" onClick={() => setPanelOpen(false)}>
          <div className="slide-over-container" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h3>
                {panelMode === 'create' ? 'Create New' : 'Edit'} {panelType}
              </h3>
              <button className="btn-close-panel" onClick={() => setPanelOpen(false)}>&times;</button>
            </div>
            
            <form className="panel-form" onSubmit={handleFormSubmit}>
              <div className="form-group">
                <label className="form-label">{panelType} Name</label>
                <input 
                  type="text" 
                  className="form-control"
                  placeholder={`Enter ${panelType} name`}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea 
                  className="form-control text-area"
                  rows="4"
                  placeholder="Optional description"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                />
              </div>

              <div className="panel-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setPanelOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {panelMode === 'create' ? 'Save' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Question Slide-Over Panel */}
      {questionModalOpen && (
        <div className="slide-over-backdrop" onClick={() => setQuestionModalOpen(false)}>
          <div className="slide-over-container" style={{ maxWidth: '550px' }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-header">
              <h3>
                {editingQuestionId ? 'Edit' : 'Add'} Question
                {selectedSubtopic && <span style={{ fontSize: '14px', fontWeight: '400', marginLeft: '8px' }}>for "{selectedSubtopic.name}"</span>}
              </h3>
              <button className="btn-close-panel" onClick={() => setQuestionModalOpen(false)}>&times;</button>
            </div>
            
            <form className="panel-form" onSubmit={handleQuestionSubmit}>
              <div className="form-group">
                <label className="form-label">Question Text</label>
                <textarea 
                  className="form-control text-area"
                  rows="3"
                  placeholder="Enter the question prompt"
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Difficulty Level</label>
                <select className="form-control" value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value)}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Option A</label>
                <input type="text" className="form-control" placeholder="Option A text" value={optA} onChange={(e) => setOptA(e.target.value)} required />
              </div>

              <div className="form-group">
                <label className="form-label">Option B</label>
                <input type="text" className="form-control" placeholder="Option B text" value={optB} onChange={(e) => setOptB(e.target.value)} required />
              </div>

              <div className="form-group">
                <label className="form-label">Option C</label>
                <input type="text" className="form-control" placeholder="Option C text" value={optC} onChange={(e) => setOptC(e.target.value)} required />
              </div>

              <div className="form-group">
                <label className="form-label">Option D</label>
                <input type="text" className="form-control" placeholder="Option D text" value={optD} onChange={(e) => setOptD(e.target.value)} required />
              </div>

              <div className="form-group">
                <label className="form-label">Correct Option Key</label>
                <select className="form-control" value={correctKey} onChange={(e) => setCorrectKey(e.target.value)}>
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                  <option value="D">D</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Explanation (Optional)</label>
                <textarea 
                  className="form-control text-area"
                  rows="2"
                  placeholder="Explain why the correct answer is right"
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                />
              </div>

              <div className="panel-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setQuestionModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingQuestionId ? 'Update Question' : 'Save Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        onConfirm={modalConfig.onConfirm}
        onCancel={() => setModalOpen(false)}
        confirmText="Delete"
        cancelText="Cancel"
      />
    </div>
  );
}