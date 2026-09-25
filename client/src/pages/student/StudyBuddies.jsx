import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';              
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';   
import './StudyBuddies.css';

export default function StudyBuddies() {
  const navigate = useNavigate();
  const { user } = useAuth(); 
  const [buddies, setBuddies] = useState([]);
  const [pending, setPending] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [activePeers, setActivePeers] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadBuddiesData();
  }, []);

  useEffect(() => {
    if (!user) return;
    const socketUrl = import.meta.env.VITE_WS_URL || 'http://localhost:5000';
    const socket = io(socketUrl);
    socket.emit('join-user', user.id);

    socket.on('notification:push', (newNotif) => {
      // Refresh buddy list whenever a relevant buddy-related notification arrives
      if (
        newNotif.type === 'study_buddy_accepted' ||
        newNotif.type === 'study_buddy_request'
      ) {
        loadBuddiesData();
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  const loadBuddiesData = async () => {
    setLoading(true);
    setError('');
    try {
      const buddiesRes = await api.get('/study-buddies');
      const pendingRes = await api.get('/study-buddies/requests/pending');
      setBuddies(buddiesRes.data);
      setPending(pendingRes.data);
    } catch (err) {
      setError('Failed to load study buddy details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setError('');
    setSuccess('');
    try {
      const res = await api.get('/study-buddies/search', {
        params: { q: searchQuery }
      });
      setSearchResults(res.data);
    } catch (err) {
      setError('Peer search failed.');
      setTimeout(() => setError(''), 4000);
    }
  };

  const sendRequest = async (peer) => {
    setError('');
    setSuccess('');
    try {
      await api.post('/study-buddies/requests', { acceptor_id: peer.id });
      setSuccess(`Study buddy invitation sent to ${peer.name}!`);
      setSearchResults(searchResults.filter(p => p.id !== peer.id));
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send invite.');
    }
  };

  const acceptRequest = async (reqId) => {
    setError('');
    setSuccess('');
    try {
      await api.patch(`/study-buddies/requests/${reqId}/accept`);
      setSuccess('Buddy request accepted!');
      loadBuddiesData();
    } catch (err) {
      setError('Failed to accept request.');
    }
  };

  const declineRequest = async (reqId) => {
    setError('');
    setSuccess('');
    try {
      await api.patch(`/study-buddies/requests/${reqId}/decline`);
      setSuccess('Buddy request declined.');
      loadBuddiesData();
    } catch (err) {
      setError('Failed to decline request.');
    }
  };

  const removeBuddy = async (buddyId, buddyName) => {
    if (!window.confirm(`Are you sure you want to remove ${buddyName} from your study buddies?`)) {
      return;
    }
    setError('');
    setSuccess('');
    try {
      await api.delete(`/study-buddies/${buddyId}`);
      setSuccess(`${buddyName} removed from study buddies.`);
      loadBuddiesData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to remove study buddy.');
    }
  };

  return (
    <div className="study-buddies-page">
      <header className="page-header-block">
        <h1 className="display-title">Study Buddies</h1>
        <p className="subtitle">Connect with peers, match on shared subtopics, and coordinate collaborative study sessions.</p>
      </header>

      {error && <div className="error-banner card">{error}</div>}
      {success && <div className="success-banner card">{success}</div>}

      <div className="buddies-layout-grid">
        
        {/* Left Section: Active Buddies & Incoming Requests */}
        <div className="buddies-main-column">
          
          {/* Active Buddies Card */}
          <div className="section-card card">
            <h2 className="section-title">My Study Buddies ({buddies.length})</h2>
            {loading ? (
              <div className="loading-spinner"></div>
            ) : buddies.length === 0 ? (
              <div className="empty-state-placeholder">
                <span className="placeholder-icon"></span>
                <p>No study buddies added yet. Find peers studying similar subtopics to coordinate rooms.</p>
              </div>
            ) : (
              <div className="buddies-list">
                {buddies.map(buddy => (
                  <div key={buddy.id} className="buddy-row-item">
                    <div className="buddy-avatar"></div>
                    <div className="buddy-details">
                      <span className="buddy-name">{buddy.name}</span>
                      <span className="buddy-email">{buddy.email}</span>
                    </div>
                    <div className="action-buttons-row">
                      <button 
                        className="btn btn-primary btn-sm" 
                        onClick={async () => {
                          try {
                            const res = await api.post('/study-sessions', { target_user_id: buddy.id });
                            setSuccess(`Invitation sent to ${buddy.name}! Joining room...`);
                            navigate(`/study-sessions/${res.data.id}`);
                          } catch (err) {
                            setError('Failed to start study session.');
                          }
                        }}
                      >
                        Start Session
                      </button>
                      <button 
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => removeBuddy(buddy.id, buddy.name)}
                        title="Remove Study Buddy"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Invites Card */}
          {pending.length > 0 && (
            <div className="section-card card warning-border">
              <h2 className="section-title">Incoming Buddy Invitations ({pending.length})</h2>
              <div className="requests-list">
                {pending.map(reqItem => (
                  <div key={reqItem.id} className="buddy-row-item">
                    <div className="buddy-avatar">️</div>
                    <div className="buddy-details">
                      <span className="buddy-name">{reqItem.requester?.name}</span>
                      <span className="buddy-email">{reqItem.requester?.email}</span>
                    </div>
                    <div className="action-buttons-row">
                      <button className="btn btn-primary btn-sm" onClick={() => acceptRequest(reqItem.id)}>
                        Accept
                      </button>
                      <button className="btn btn-secondary btn-sm text-danger" onClick={() => declineRequest(reqItem.id)}>
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Right Section: Add Peers Matchmaking */}
        <div className="buddies-side-column">
          
          {/* Peer Finder Search */}
          <div className="section-card card">
            <h2 className="section-title">Search Peer Students</h2>
            <form onSubmit={handleSearch} className="search-form-block">
              <input 
                type="text" 
                className="form-control pill-input" 
                placeholder="Enter username or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">Search</button>
            </form>

            <div className="search-results-list">
              {searchResults.length > 0 && (
                searchResults.map(peer => (
                  <div key={peer.id} className="search-peer-row">
                    <div className="peer-info">
                      <span className="peer-name">{peer.name}</span>
                      <span className="peer-email">{peer.email}</span>
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => sendRequest(peer)}>
                      + Add Buddy
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
