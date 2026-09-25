import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import api from '../../api/axios';
import './CoursePlaylist.css';

export default function CoursePlaylist() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Selected video to play
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [completedMap, setCompletedMap] = useState({}); 

  // Get video ID from URL query parameter
  const getVideoIdFromUrl = () => {
    const params = new URLSearchParams(location.search);
    return params.get('video');
  };

  useEffect(() => {
    async function loadCourse() {
      try {
        const res = await api.get(`/courses/${id}`);
        setCourse(res.data);
        
        // Build completedMap from API response
        const initialCompleted = {};
        let targetVideo = null;
        const targetVideoId = getVideoIdFromUrl();
        
        if (res.data.modules) {
          for (const mod of res.data.modules) {
            if (mod.moduleVideos) {
              for (const mv of mod.moduleVideos) {
                if (mv.video) {
                  initialCompleted[mv.video.id] = mv.video.isCompleted || false;
                  
                  // Check if this is the target video from URL
                  if (targetVideoId && mv.video.id === targetVideoId) {
                    targetVideo = mv.video;
                  }
                }
              }
            }
          }
        }
        setCompletedMap(initialCompleted);
        
        // Set selected video: priority to URL param, otherwise first video
        if (targetVideo) {
          setSelectedVideo(targetVideo);
        } else if (res.data.modules && res.data.modules.length > 0) {
          const firstMod = res.data.modules[0];
          if (firstMod.moduleVideos && firstMod.moduleVideos.length > 0) {
            setSelectedVideo(firstMod.moduleVideos[0].video);
          }
        }
      } catch (err) {
        setError('Failed to load customized course playlist.');
      } finally {
        setLoading(false);
      }
    }
    loadCourse();
  }, [id, location.search]);

  // Helper to extract YouTube video ID from URL
  const getYoutubeId = (url) => {
    if (!url) return '';
    const trimmed = url.trim();
    if (trimmed.length === 11 && !trimmed.includes('/') && !trimmed.includes('.') && !trimmed.includes(':')) {
      return trimmed;
    }
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = trimmed.match(regExp);
    if (match && match[2] && match[2].length === 11) {
      return match[2];
    }
    try {
      const urlObj = new URL(trimmed);
      const vParam = urlObj.searchParams.get('v');
      if (vParam && vParam.length === 11) return vParam;
    } catch (e) {
      // Ignore
    }
    return trimmed;
  };

  const handleVideoSelect = (video) => {
    setSelectedVideo(video);
  };
  
  const toggleVideoComplete = async (e, video, courseId) => {
    e.stopPropagation();
    if (!video) return;
    
    const isDone = completedMap[video.id] ?? false;
    try {
      if (isDone) {
        await api.delete(`/courses/videos/${video.id}/complete`, {
          data: { courseId }
        });
      } else {
        await api.post(`/courses/videos/${video.id}/complete`, { courseId });
      }
      setCompletedMap((prev) => ({ ...prev, [video.id]: !isDone }));
    } catch (err) {
      console.warn('Failed to toggle completion:', err);
    }
  };

  if (loading) {
    return (
      <div className="playlist-loading-screen">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="playlist-error-screen container">
        <div className="card error-card text-center">
          <h2>No Course Found</h2>
          <p>{error || 'Please generate a course first.'}</p>
          <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="course-playlist-page">
      <div className="playlist-header">
        <button className="btn-back-nav" onClick={() => navigate('/courses')}>
          &larr; All Courses
        </button>
        <h1 className="display-title">{course.title}</h1>
        <p className="subtitle">Customized learning trail generated for you.</p>
      </div>

      <div className="playlist-layout">
        {/* Left Side: Video Player Area */}
        <div className="player-pane">
          {selectedVideo ? (
            <div className="video-player-container card">
              <div className="player-wrapper">
                <iframe
                  title={selectedVideo.title}
                  src={`https://www.youtube.com/embed/${getYoutubeId(selectedVideo.internal_video_url)}?autoplay=0&rel=0`}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <div className="video-details">
                <span className="source-badge">YouTube</span>
                <h2 className="video-title">{selectedVideo.title}</h2>
                <div className="video-meta">
                  Duration: <span className="stat-number">{selectedVideo.duration_minutes}</span> minutes &bull; Difficulty: <span className="capitalize">{selectedVideo.difficulty}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="no-video-selected card text-center">
              <h3>Select a video from the modules to start learning</h3>
            </div>
          )}
        </div>

        {/* Right Side: Modules List */}
        <div className="sidebar-pane">
          <div className="modules-list">
            {course.modules && course.modules.length > 0 ? (
              course.modules.map((mod) => (
                <div key={mod.id} className="module-item card">
                  <div className="module-item-header">
                    <div className="module-info">
                      <span className="module-order stat-number">M{mod.module_order}</span>
                      <h3 className="module-title">{mod.subtopic?.name}</h3>
                    </div>
                    <span className={`tag tag-${mod.emphasis_level}`}>
                      {mod.emphasis_level}
                    </span>
                  </div>

                  <div className="module-videos-list">
                    {mod.moduleVideos && mod.moduleVideos.length > 0 ? (
                      mod.moduleVideos.map((mv) => {
                        const isPlaying = selectedVideo?.id === mv.video?.id;
                        const isCompleted = completedMap[mv.video?.id] ?? false;
                        
                        return (
                          <div
                            key={mv.id}
                            className={`module-video-row ${isPlaying ? "active" : ""}`}
                            onClick={() => handleVideoSelect(mv.video)}
                          >
                            <div className="video-icon-status">
                              {isPlaying ? (
                                <svg
                                  className="play-icon active"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                >
                                  <path d="M8 5v14l11-7z" />
                                </svg>
                              ) : (
                                <svg
                                  className="play-icon"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                                  />
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                  />
                                </svg>
                              )}
                            </div>
                            <div className="video-row-details">
                              <div className="video-row-title">
                                {mv.video?.title}
                              </div>
                              <div className="video-row-meta stat-number">
                                {mv.video?.duration_minutes}m
                              </div>
                            </div>
                            <label
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                marginLeft: "auto",
                                cursor: "pointer",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isCompleted}
                                onChange={(e) =>
                                  toggleVideoComplete(e, mv.video, course.id)
                                }
                              />
                              <span
                                style={{
                                  fontSize: "11px",
                                  color: isCompleted ? "#38a169" : "#718096",
                                  fontWeight: 600,
                                }}
                              >
                                {isCompleted ? "Done" : "Mark done"}
                              </span>
                            </label>
                          </div>
                        );
                      })
                    ) : (
                      <div className="no-videos-placeholder">
                        No videos available for this subtopic.
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-modules card text-center">
                <p>No modules found in this course.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}