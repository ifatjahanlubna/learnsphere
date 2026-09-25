import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/Modal';
import './VideoImport.css';

export default function VideoImport() {
  // Query state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  
  // Custom Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({ title: '', message: '', onConfirm: () => {} });
  
  // Curriculum mappings for importing
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [subtopics, setSubtopics] = useState([]);
  
  // Selected configuration IDs
  const [selSubjectId, setSelSubjectId] = useState('');
  const [selTopicId, setSelTopicId] = useState('');
  const [selSubtopicId, setSelSubtopicId] = useState('');
  const [selDifficulty, setSelDifficulty] = useState('beginner');

  // Curated list of videos under selected subtopic
  const [curatedVideos, setCuratedVideos] = useState([]);

  // Modal / status indicators
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeImportVideo, setActiveImportVideo] = useState(null);

  useEffect(() => {
    // Initial fetch of curriculum structure
    async function loadSubjects() {
      try {
        const res = await api.get('/catalog/subjects');
        setSubjects(res.data);
      } catch (err) {
        setError('Failed to fetch subjects.');
      }
    }
    loadSubjects();
  }, []);

  // Fetch topics when subject changes
  const handleSubjectChange = async (e) => {
    const val = e.target.value;
    setSelSubjectId(val);
    setSelTopicId('');
    setSelSubtopicId('');
    setTopics([]);
    setSubtopics([]);
    setCuratedVideos([]);
    if (!val) return;
    try {
      const res = await api.get(`/catalog/subjects/${val}/topics`);
      setTopics(res.data);
    } catch (err) {
      setError('Failed to load topics.');
    }
  };

  // Fetch subtopics when topic changes
  const handleTopicChange = async (e) => {
    const val = e.target.value;
    setSelTopicId(val);
    setSelSubtopicId('');
    setSubtopics([]);
    setCuratedVideos([]);
    if (!val) return;
    try {
      const res = await api.get(`/catalog/topics/${val}/subtopics`);
      setSubtopics(res.data);
    } catch (err) {
      setError('Failed to load subtopics.');
    }
  };

  // Fetch existing videos when subtopic changes
  const handleSubtopicChange = async (e) => {
    const val = e.target.value;
    setSelSubtopicId(val);
    if (!val) {
      setCuratedVideos([]);
      return;
    }
    loadCuratedVideos(val);
  };

  const loadCuratedVideos = async (subtopicId) => {
    try {
      // Fetching all videos for catalog under this subtopic
      const res = await api.get(`/catalog/topics/${selTopicId}/subtopics`);
      // Fallback fallback: get videos from subtopic list if available or endpoint
      // Actually we have a catalog endpoint: GET /catalog/subtopics/:id/videos
      // Let's use the actual endpoint!
      const videoRes = await api.get(`/catalog/subtopics/${subtopicId}/videos`);
      setCuratedVideos(videoRes.data);
    } catch (err) {
      // Fallback if not found
      setCuratedVideos([]);
    }
  };

  // Search YouTube
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.get('/admin/youtube/search', {
        params: { q: searchQuery }
      });
      setSearchResults(res.data);
      if (res.data.length === 0) {
        setError('No YouTube videos found matching this query.');
      }
    } catch (err) {
      setError('YouTube search failed. Check your API key/quota.');
    } finally {
      setLoading(false);
    }
  };

  // Open Import Dialog
  const openImportModal = (video) => {
    if (!selSubtopicId) {
      setError('Please select a target Subject, Topic, and Subtopic first before importing.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveImportVideo(video);
    setError('');
    setSuccess('');
  };

  // Submit Import
  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!activeImportVideo || !selSubtopicId) return;

    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.post('/admin/videos', {
        subtopic_id: selSubtopicId,
        title: activeImportVideo.title,
        internal_video_url: activeImportVideo.videoUrl,
        difficulty: selDifficulty,
        duration_minutes: activeImportVideo.durationMinutes
      });
      setSuccess(`Successfully imported "${activeImportVideo.title}"!`);
      setActiveImportVideo(null);
      // Reload curated list
      loadCuratedVideos(selSubtopicId);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to import video.');
    } finally {
      setSubmitting(false);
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

  // Delete Curated Video
  const handleDeleteCurated = (video) => {
    triggerConfirm(
      'Remove Curated Video',
      `Are you sure you want to remove the video "${video.title}" from the curated library?`,
      async () => {
        setError('');
        setSuccess('');
        try {
          await api.delete(`/admin/videos/${video.id}`);
          setSuccess('Video removed successfully.');
          setCuratedVideos(curatedVideos.filter(v => v.id !== video.id));
        } catch (err) {
          setError(err.response?.data?.error || 'Failed to delete curated video.');
        }
      }
    );
  };

  return (
    <div className="video-import-page">
      <header className="page-header-block">
        <h1 className="display-title">Video Resource Curator</h1>
        <p className="subtitle">Search, parse, and import learning references directly into specific subtopic roadmaps.</p>
      </header>

      {/* Target Directory Selectors mapping */}
      <div className="curriculum-selector-bar card">
        <h3>Target Subtopic Alignment</h3>
        <div className="selectors-row">
          <div className="selector-group">
            <label>Subject</label>
            <select className="form-control" value={selSubjectId} onChange={handleSubjectChange}>
              <option value="">Select Subject...</option>
              {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="selector-group">
            <label>Topic</label>
            <select className="form-control" disabled={!selSubjectId} value={selTopicId} onChange={handleTopicChange}>
              <option value="">Select Topic...</option>
              {topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>

          <div className="selector-group">
            <label>Subtopic</label>
            <select className="form-control" disabled={!selTopicId} value={selSubtopicId} onChange={handleSubtopicChange}>
              <option value="">Select Subtopic...</option>
              {subtopics.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {error && <div className="error-banner card">{error}</div>}
      {success && <div className="success-banner card">{success}</div>}

      {/* Search Input bar */}
      <div className="search-section card">
        <h3>Search YouTube Data v3</h3>
        <form onSubmit={handleSearch} className="search-form-row">
          <input 
            type="text" 
            className="form-control pill-input" 
            placeholder="Search programming topics, tutorials, explanations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {/* Results grid */}
      {searchResults.length > 0 && (
        <div className="results-wrapper">
          <h3 className="section-title-label">Search Results</h3>
          <div className="videos-grid">
            {searchResults.map((video) => (
              <div key={video.id} className="video-search-card card">
                <div className="video-thumbnail-wrapper">
                  <img src={video.thumbnail} alt={video.title} className="video-thumbnail" />
                  <span className="video-duration stat-number">{video.durationMinutes}m</span>
                </div>
                <div className="video-card-body">
                  <h4 className="video-card-title">{video.title}</h4>
                  <p className="video-card-desc">{video.description}</p>
                  <div className="video-card-footer">
                    <span className="provider-tag">{video.isMock ? 'Cached' : 'YouTube'}</span>
                    <button className="btn btn-primary btn-sm" onClick={() => openImportModal(video)}>
                      Import Video
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Curated videos below current subtopic */}
      {selSubtopicId && (
        <div className="curated-library-section card">
          <h3>Currently Curated Videos ({curatedVideos.length})</h3>
          {curatedVideos.length === 0 ? (
            <p className="empty-library-text">No videos have been curated for this subtopic yet.</p>
          ) : (
            <div className="curated-table-wrapper">
              <table className="curated-table">
                <thead>
                  <tr>
                    <th>Video Title</th>
                    <th>Difficulty</th>
                    <th>Duration</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {curatedVideos.map((vid) => (
                    <tr key={vid.id}>
                      <td className="vid-title-cell">
                        <span className="vid-bullet">•</span>
                        {vid.title}
                      </td>
                      <td className="capitalize"><span className={`tag tag-${vid.difficulty}`}>{vid.difficulty}</span></td>
                      <td className="stat-number">{vid.duration_minutes} mins</td>
                      <td>
                        <button className="btn-table-delete" onClick={() => handleDeleteCurated(vid)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Import Modal */}
      {activeImportVideo && (
        <div className="modal-backdrop" onClick={() => setActiveImportVideo(null)}>
          <div className="modal-container card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Confirm Import</h3>
              <button className="btn-close-modal" onClick={() => setActiveImportVideo(null)}>&times;</button>
            </div>
            
            <form onSubmit={handleImportSubmit} className="modal-form">
              <div className="import-summary-row">
                <img src={activeImportVideo.thumbnail} alt="" className="summary-thumb" />
                <div className="summary-details">
                  <h4>{activeImportVideo.title}</h4>
                  <span className="stat-number">{activeImportVideo.durationMinutes} mins</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Set Course Difficulty Level</label>
                <div className="difficulty-radio-group">
                  {['beginner', 'intermediate', 'advanced'].map((level) => (
                    <label key={level} className={`difficulty-radio-label capitalize ${selDifficulty === level ? 'active' : ''}`}>
                      <input 
                        type="radio" 
                        name="difficulty" 
                        value={level} 
                        checked={selDifficulty === level}
                        onChange={(e) => setSelDifficulty(e.target.value)}
                      />
                      {level}
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setActiveImportVideo(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Importing...' : 'Confirm Import'}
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
        confirmText="Remove"
        cancelText="Cancel"
      />
    </div>
  );
}
