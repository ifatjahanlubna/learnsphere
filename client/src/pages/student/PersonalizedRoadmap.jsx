import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import './PersonalizedRoadmap.css';
import { 
  Trash2, 
  ChevronDown,
  CheckCircle2,
  Circle,
  PlayCircle,
  Sparkles
} from 'lucide-react';

export default function PersonalizedRoadmap() {
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [isMergeMode, setIsMergeMode] = useState(false);
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [roadmapData, setRoadmapData] = useState(null);
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [hasGeneratedRoadmap, setHasGeneratedRoadmap] = useState(false);
  const [selectedDays, setSelectedDays] = useState(7);
  const [error, setError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [roadmapCache, setRoadmapCache] = useState({});
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = React.useRef(null);

  // Load all courses on mount
  useEffect(() => {
    async function loadCourses() {
      try {
        const res = await api.get('/courses');
        const list = res.data || [];
        setCourses(list);
        if (list.length > 0) {
          setSelectedCourseId(list[0].id);
          setSelectedCourseIds(list.map(c => c.id));
          await checkRoadmapExists(list[0].id, selectedDays);
        }
      } catch {
        setError('Failed to load your courses.');
      } finally {
        setCoursesLoading(false);
      }
    }
    loadCourses();
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const cacheKeyFor = (ids, days) => {
    const idPart = Array.isArray(ids) ? ids.slice().sort().join(',') : String(ids);
    return `${idPart}:${days}`;
  };

  const checkRoadmapExists = useCallback(async (courseId, days) => {
    if (!courseId) return false;
    try {
      const res = await api.get(`/courses/${courseId}/roadmap`, {
        params: { timeframe_days: days }
      });
      if (res.data && res.data.roadmapNodes && res.data.roadmapNodes.length > 0) {
        setRoadmapData(res.data);
        setHasGeneratedRoadmap(true);
        const key = cacheKeyFor(courseId, days);
        setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const loadRoadmap = useCallback(async (courseId, days) => {
    if (!courseId) return;
    const key = cacheKeyFor(courseId, days);
    
    if (roadmapCache[key]) {
      setRoadmapData(roadmapCache[key]);
      setHasGeneratedRoadmap(true);
      return;
    }
    
    setRoadmapLoading(true);
    setRoadmapData(null);
    setError('');
    try {
      const res = await api.get(`/courses/${courseId}/roadmap`, {
        params: { timeframe_days: days },
      });
      if (res.data && res.data.roadmapNodes && res.data.roadmapNodes.length > 0) {
        setRoadmapData(res.data);
        setHasGeneratedRoadmap(true);
        setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
      } else {
        setHasGeneratedRoadmap(false);
        setRoadmapData(null);
      }
    } catch {
      setError('Failed to load roadmap for selected course.');
    } finally {
      setRoadmapLoading(false);
    }
  }, [roadmapCache]);

  const loadMergedRoadmap = useCallback(async (courseIds, days) => {
    if (!courseIds || courseIds.length === 0) {
      setRoadmapData(null);
      return;
    }
    const key = cacheKeyFor(courseIds, days);
    
    if (roadmapCache[key]) {
      setRoadmapData(roadmapCache[key]);
      setHasGeneratedRoadmap(true);
      return;
    }
    
    setRoadmapLoading(true);
    setRoadmapData(null);
    setError('');
    try {
      const res = await api.post('/courses/merged-roadmap', {
        courseIds,
        timeframe_days: days,
      });
      if (res.data && res.data.roadmapNodes && res.data.roadmapNodes.length > 0) {
        setRoadmapData(res.data);
        setHasGeneratedRoadmap(true);
        setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
      } else {
        setHasGeneratedRoadmap(false);
        setRoadmapData(null);
      }
    } catch {
      setError('Failed to load merged roadmap for selected courses.');
    } finally {
      setRoadmapLoading(false);
    }
  }, [roadmapCache]);

  const generateSingleRoadmap = useCallback(async (courseId, days) => {
    if (!courseId) return;
    
    setRoadmapLoading(true);
    setRoadmapData(null);
    setError('');
    try {
      const res = await api.get(`/courses/${courseId}/roadmap`, {
        params: { timeframe_days: days },
      });
      setRoadmapData(res.data);
      setHasGeneratedRoadmap(true);
      const key = cacheKeyFor(courseId, days);
      setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
    } catch {
      setError('Failed to generate roadmap for selected course.');
      setHasGeneratedRoadmap(false);
    } finally {
      setRoadmapLoading(false);
    }
  }, []);

  const generateMergedRoadmap = useCallback(async (courseIds, days) => {
    if (!courseIds || courseIds.length === 0) {
      setRoadmapData(null);
      return;
    }
    
    setRoadmapLoading(true);
    setRoadmapData(null);
    setError('');
    try {
      const res = await api.post('/courses/merged-roadmap', {
        courseIds,
        timeframe_days: days,
      });
      setRoadmapData(res.data);
      setHasGeneratedRoadmap(true);
      const key = cacheKeyFor(courseIds, days);
      setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
    } catch {
      setError('Failed to generate merged roadmap for selected courses.');
      setHasGeneratedRoadmap(false);
    } finally {
      setRoadmapLoading(false);
    }
  }, []);

 // In PersonalizedRoadmap.jsx - handleGenerateRoadmapClick
const handleGenerateRoadmapClick = async () => {
  if (isMergeMode) {
    // For merge mode, use the existing POST endpoint
    generateMergedRoadmap(selectedCourseIds, selectedDays);
  } else if (selectedCourseId) {
    // ✅ Use the new POST endpoint for single course generation
    setRoadmapLoading(true);
    setError('');
    try {
      const res = await api.post(`/courses/${selectedCourseId}/roadmap/generate`, {
        timeframe_days: selectedDays
      });
      
      // The response should contain the roadmap data
      if (res.data && res.data.roadmapNodes) {
        setRoadmapData(res.data);
        setHasGeneratedRoadmap(true);
        // Cache it
        const key = cacheKeyFor(selectedCourseId, selectedDays);
        setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
      } else {
        setError('Generated roadmap returned no data.');
      }
    } catch (err) {
      console.error('Generate roadmap error:', err);
      setError(err.response?.data?.message || 'Failed to generate roadmap for selected course.');
    } finally {
      setRoadmapLoading(false);
    }
  }
};

  const handleCourseSelect = async (courseId) => {
    setSelectedCourseId(courseId);
    setIsDropdownOpen(false);
    
    const cached = roadmapCache[cacheKeyFor(courseId, selectedDays)];
    if (cached) {
      setRoadmapData(cached);
      setHasGeneratedRoadmap(true);
    } else {
      const exists = await checkRoadmapExists(courseId, selectedDays);
      if (!exists) {
        setHasGeneratedRoadmap(false);
        setRoadmapData(null);
      }
    }
  };

  const handleDeleteRoadmap = async () => {
    if (!selectedCourseId) return;
    
    try {
      await api.delete(`/courses/${selectedCourseId}/roadmap`);
      
      const key = cacheKeyFor(selectedCourseId, selectedDays);
      setRoadmapCache(prev => {
        const newCache = { ...prev };
        delete newCache[key];
        return newCache;
      });
      
      setRoadmapData(null);
      setHasGeneratedRoadmap(false);
      setDeleteConfirm(null);
    } catch (err) {
      setError('Failed to delete roadmap. Please try again.');
    }
  };

  const toggleMergeMode = async () => {
    if (!isMergeMode) {
      setIsMergeMode(true);
      const allIds = courses.map(c => c.id);
      setSelectedCourseIds(allIds);
      
      const key = cacheKeyFor(allIds, selectedDays);
      if (roadmapCache[key]) {
        setRoadmapData(roadmapCache[key]);
        setHasGeneratedRoadmap(true);
      } else {
        try {
          const res = await api.post('/courses/merged-roadmap', {
            courseIds: allIds,
            timeframe_days: selectedDays,
          });
          if (res.data && res.data.roadmapNodes && res.data.roadmapNodes.length > 0) {
            setRoadmapData(res.data);
            setHasGeneratedRoadmap(true);
            setRoadmapCache(prev => ({ ...prev, [key]: res.data }));
          } else {
            setHasGeneratedRoadmap(false);
            setRoadmapData(null);
          }
        } catch {
          setHasGeneratedRoadmap(false);
          setRoadmapData(null);
        }
      }
    } else {
      setIsMergeMode(false);
      const restoreId = selectedCourseId || (courses.length > 0 ? courses[0].id : null);
      setSelectedCourseId(restoreId);
      
      if (restoreId) {
        const key = cacheKeyFor(restoreId, selectedDays);
        if (roadmapCache[key]) {
          setRoadmapData(roadmapCache[key]);
          setHasGeneratedRoadmap(true);
        } else {
          const exists = await checkRoadmapExists(restoreId, selectedDays);
          if (!exists) {
            setHasGeneratedRoadmap(false);
            setRoadmapData(null);
          }
        }
      }
    }
  };

  const toggleCourseSelection = (courseId) => {
    let nextIds;
    if (selectedCourseIds.includes(courseId)) {
      if (selectedCourseIds.length === 1) return;
      nextIds = selectedCourseIds.filter((id) => id !== courseId);
    } else {
      nextIds = [...selectedCourseIds, courseId];
    }
    setSelectedCourseIds(nextIds);
    
    const key = cacheKeyFor(nextIds, selectedDays);
    if (roadmapCache[key]) {
      setRoadmapData(roadmapCache[key]);
      setHasGeneratedRoadmap(true);
    } else {
      setHasGeneratedRoadmap(false);
      setRoadmapData(null);
    }
  };

  // Group videos evenly across selected days
  const groupedNodes = {};
  if (roadmapData?.roadmapNodes?.length > 0) {
    const total = roadmapData.roadmapNodes.length;
    const days = selectedDays;

    roadmapData.roadmapNodes.forEach((node, i) => {
      let day;
      if (total >= days) {
        const base = Math.floor(total / days);
        const rem = total % days;
        const threshold = rem * (base + 1);

        if (i < threshold) {
          day = Math.floor(i / (base + 1)) + 1;
        } else {
          day = rem + Math.floor((i - threshold) / base) + 1;
        }
      } else {
        day = Math.floor((i * days) / total) + 1;
      }

      if (!groupedNodes[day]) groupedNodes[day] = [];
      groupedNodes[day].push(node);
    });
  }
  const daysKeys = Object.keys(groupedNodes).sort((a, b) => Number(a) - Number(b));

  // Get selected course name
  const selectedCourse = courses.find(c => c.id === selectedCourseId);

  if (coursesLoading) {
    return (
      <div className="roadmap-loading-screen">
        <div className="loading-spinner"></div>
        <p>Loading your courses...</p>
      </div>
    );
  }

  return (
    <div className="roadmap-page">
      {/* Delete Roadmap Modal */}
      {deleteConfirm && (
        <div className="roadmap-modal-overlay">
          <div className="roadmap-modal-card">
            <h3 className="roadmap-modal-title">Delete Roadmap</h3>
            <p className="roadmap-modal-text">
              Are you sure you want to delete the roadmap for{' '}
              <strong>"{deleteConfirm.title}"</strong>?
              <br />
              <span className="roadmap-modal-note">
                The course itself will not be deleted.
              </span>
            </p>
            <div className="roadmap-modal-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setDeleteConfirm(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={handleDeleteRoadmap}
              >
                Delete Roadmap
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="roadmap-header">
        <div className="header-top">
          <div>
            <h1 className="page-title">Learning Roadmaps</h1>
            <p className="page-subtitle">
              Generate and manage day-by-day learning plans for your courses
            </p>
          </div>
          
          {courses.length > 0 && (
            <div className="header-actions">
              <div className="course-selector" ref={dropdownRef}>
                <button 
                  className="course-selector-btn"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                >
                  <span>{selectedCourse?.title || 'Select Course'}</span>
                  <ChevronDown size={16} className={`dropdown-arrow ${isDropdownOpen ? 'open' : ''}`} />
                </button>
                
                {isDropdownOpen && (
                  <div className="course-dropdown">
                    {courses.map((course) => {
                      const key = cacheKeyFor(course.id, selectedDays);
                      const hasRoadmap = roadmapCache[key] !== undefined;
                      return (
                        <div
                          key={course.id}
                          className={`dropdown-item ${course.id === selectedCourseId ? 'active' : ''}`}
                          onClick={() => handleCourseSelect(course.id)}
                        >
                          <span>{course.title}</span>
                          <span className={`roadmap-status ${hasRoadmap ? 'generated' : 'pending'}`}>
                            {hasRoadmap ? '✓' : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {courses.length > 1 && (
                <button
                  onClick={toggleMergeMode}
                  className={`merge-toggle-btn ${isMergeMode ? 'active' : ''}`}
                >
                  {isMergeMode ? 'Exit Merge' : 'Merge Courses'}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {courses.length === 0 ? (
        <div className="empty-state">
          <h2>No Courses Yet</h2>
          <p>Complete an assessment to generate your first personalized course</p>
          <button className="btn btn-primary" onClick={() => navigate('/search')}>
            Begin Assessment
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="error-banner">
              <span>⚠</span> {error}
            </div>
          )}

          {/* Controls */}
          {selectedCourseId && (
            <div className="roadmap-controls">
              <div className="controls-left">
                {!hasGeneratedRoadmap && !roadmapLoading && (
                  <button
                    className="btn btn-primary"
                    onClick={handleGenerateRoadmapClick}
                    disabled={roadmapLoading}
                  >
                    <Sparkles size={16} />
                    {isMergeMode 
                      ? `Generate Merged Roadmap (${selectedCourseIds.length} courses)`
                      : 'Generate Roadmap'}
                  </button>
                )}

                {hasGeneratedRoadmap && roadmapData && (
                  <button
                    className="btn btn-outline-danger"
                    onClick={() => setDeleteConfirm({ id: selectedCourseId, title: selectedCourse?.title })}
                  >
                    Delete Roadmap
                  </button>
                )}
              </div>

              {hasGeneratedRoadmap && (
                <div className="duration-selector">
                  <label>Plan Duration:</label>
                  <div className="duration-buttons">
                    {[7, 14, 30].map((days) => (
                      <button
                        key={days}
                        onClick={() => {
                          setSelectedDays(days);
                          if (isMergeMode) {
                            loadMergedRoadmap(selectedCourseIds, days);
                          } else if (selectedCourseId) {
                            loadRoadmap(selectedCourseId, days);
                          }
                        }}
                        className={`duration-btn ${selectedDays === days ? 'active' : ''}`}
                      >
                        {days} Days
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Merge Selection */}
          {isMergeMode && (
            <div className="merge-selection">
              <div className="merge-selection-header">
                <span>Select courses to merge:</span>
                <button 
                  onClick={() => {
                    if (selectedCourseIds.length === courses.length) {
                      setSelectedCourseIds(courses.length > 0 ? [courses[0].id] : []);
                    } else {
                      setSelectedCourseIds(courses.map(c => c.id));
                    }
                  }}
                  className="btn btn-sm btn-secondary"
                >
                  {selectedCourseIds.length === courses.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="merge-course-list">
                {courses.map(course => (
                  <div
                    key={course.id}
                    className={`merge-chip ${selectedCourseIds.includes(course.id) ? 'selected' : ''}`}
                    onClick={() => toggleCourseSelection(course.id)}
                  >
                    <span className="merge-chip-check">{selectedCourseIds.includes(course.id) ? '✓' : '○'}</span>
                    {course.title}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Roadmap Timeline */}
          {hasGeneratedRoadmap && roadmapData && (
            <div className="roadmap-timeline">
              <div className="timeline-header">
                <h2>{isMergeMode ? 'Merged Learning Path' : (roadmapData.courseTitle || 'Learning Roadmap')}</h2>
                <span className="lesson-count">{roadmapData.roadmapNodes?.length || 0} lessons</span>
              </div>

              {roadmapLoading ? (
                <div className="roadmap-loading">
                  <div className="loading-spinner"></div>
                  <p>Loading roadmap...</p>
                </div>
              ) : daysKeys.length === 0 ? (
                <div className="empty-state small">
                  <p>No videos found for the selected courses.</p>
                </div>
              ) : (
                <div className="timeline">
                  {daysKeys.map((dayNum) => (
                    <div key={dayNum} className="timeline-day">
                      <div className="day-badge">
                        <span className="day-label">Day</span>
                        <span className="day-number">{dayNum}</span>
                      </div>
                      <div className="day-nodes">
                        {groupedNodes[dayNum].map((node) => (
                          <div key={node.id} className="node-card">
                            <div className="node-content">
                              <div className="node-header">
                                {node.isCompleted ? (
                                  <CheckCircle2 size={18} className="node-status completed" />
                                ) : (
                                  <Circle size={18} className="node-status pending" />
                                )}
                                <span className="node-subtopic">{node.subtopic}</span>
                                {isMergeMode && node.courseTitle && (
                                  <span className="course-tag">{node.courseTitle}</span>
                                )}
                              </div>
                              <h3 className="node-title">{node.title}</h3>
                              <div className="node-meta">
                                <span>Video Tutorial</span>
                                {node.duration && <span>{node.duration} min</span>}
                                {node.difficulty && <span className="capitalize">{node.difficulty}</span>}
                              </div>
                            </div>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => navigate(`/courses/${node.courseId || selectedCourseId}?video=${node.videoId}`)}                            >
                              <PlayCircle size={16} />
                              Start Lesson
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}