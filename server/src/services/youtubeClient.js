'use strict';

const axios = require('axios');

// Helper to parse ISO 8601 duration (e.g. PT15M33S -> minutes)
const parseIsoDuration = (durationStr) => {
  if (!durationStr) return 10;
  const regex = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/;
  const matches = durationStr.match(regex);
  if (!matches) return 10;
  
  const hours = parseInt(matches[1] || 0, 10);
  const minutes = parseInt(matches[2] || 0, 10);
  const seconds = parseInt(matches[3] || 0, 10);
  
  return hours * 60 + minutes + Math.round(seconds / 60);
};

// Mock search generator for safety and testing
const getMockVideos = (query) => {
  const q = (query || 'Topic').trim();
  const matches = [
    { title: `Complete Tutorial on: ${q}`, duration: 15, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    { title: `Deep Dive: ${q} Core Concepts`, duration: 22, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    { title: `${q} Comprehensive Masterclass & Practice`, duration: 18, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }
  ];

  return matches.map((m, idx) => ({
    id: `mock_vid_${idx}_${Date.now()}`,
    title: m.title,
    description: `A highly curated reference tutorial explaining the fundamentals of ${q}.`,
    thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=320&auto=format&fit=crop',
    videoUrl: m.url,
    durationMinutes: m.duration,
    isMock: true
  }));
};

/**
 * Searches YouTube for educational videos matching a query
 * @param {string} query - The search search term
 * @returns {Promise<Array>} List of video items
 */
const searchVideos = async (query) => {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey || apiKey === 'your_youtube_api_key_here') {
    console.log('[YouTube Service] No valid API Key found. Returning mock fallback.');
    return getMockVideos(query);
  }

  try {
    // 1. Search search videos matching the query
    const searchUrl = `https://www.googleapis.com/youtube/v3/search`;
    const searchRes = await axios.get(searchUrl, {
      params: {
        part: 'snippet',
        q: `${query} tutorial course`,
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: 8,
        key: apiKey
      }
    });

    const items = searchRes.data.items || [];
    if (items.length === 0) return [];

    const videoIds = items.map(item => item.id.videoId).filter(Boolean);

    // 2. Fetch content details (duration) for the video IDs
    const detailsUrl = `https://www.googleapis.com/youtube/v3/videos`;
    const detailsRes = await axios.get(detailsUrl, {
      params: {
        part: 'contentDetails',
        id: videoIds.join(','),
        key: apiKey
      }
    });

    const detailsMap = {};
    (detailsRes.data.items || []).forEach(item => {
      detailsMap[item.id] = parseIsoDuration(item.contentDetails?.duration);
    });

    // 3. Map into clean custom object format
    return items.map(item => {
      const videoId = item.id.videoId;
      const duration = detailsMap[videoId] || 12; // Fallback duration
      return {
        id: videoId,
        title: item.snippet.title,
        description: item.snippet.description,
        thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        durationMinutes: duration,
        isMock: false
      };
    });
  } catch (err) {
    console.error('[YouTube Service] API Call failed. Returning mock fallback. Error:', err.message);
    return getMockVideos(query);
  }
};

module.exports = {
  searchVideos,
  parseIsoDuration
};
