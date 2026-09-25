import React, { useState, useEffect, useRef } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import io from "socket.io-client";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import "./StudentLayout.css";

const StudentLayout = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Notification states
  const [notifications, setNotifications] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [invitePopup, setInvitePopup] = useState(null);
  const socketRef = useRef(null);
  const [pendingNav, setPendingNav] = useState(null);
  const isInLiveSession = /^\/study-sessions\/[^/]+$/.test(location.pathname);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!user) return;

    // Load initial notifications
    loadNotifications();

    // Setup Socket
    const socketUrl = import.meta.env.VITE_WS_URL || "http://localhost:5000";
    const socket = io(socketUrl);
    socketRef.current = socket;

    socket.emit("join-user", user.id);

    // Listen for realtime push alerts
    socket.on("notification:push", (newNotif) => {
      setNotifications((prev) => [newNotif, ...prev]);
    });

    // Listen for incoming live study session invites
    socket.on("study-session:invite", (data) => {
      setInvitePopup(data);
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  const loadNotifications = async () => {
    try {
      const res = await api.get("/notifications");
      setNotifications(res.data);
    } catch (err) {
      console.error("Failed to load notifications.");
    }
  };

  const markRead = async (notifId) => {
    try {
      await api.patch(`/notifications/${notifId}/read`);
      setNotifications(
        notifications.map((n) =>
          n.id === notifId ? { ...n, is_read: true } : n,
        ),
      );
    } catch (err) {
      console.error("Failed to mark read.");
    }
  };

  const handleAcceptBuddy = async (notif, e) => {
    e.stopPropagation();
    const requestId = notif.metadata_json?.request_id;
    if (!requestId) return;

    try {
      await api.patch(`/study-buddies/requests/${requestId}/accept`);
      await markRead(notif.id);
      loadNotifications();
    } catch (err) {
      console.error("Failed to accept buddy request.");
    }
  };

  const handleDeclineBuddy = async (notif, e) => {
    e.stopPropagation();
    const requestId = notif.metadata_json?.request_id;
    if (!requestId) return;

    try {
      await api.patch(`/study-buddies/requests/${requestId}/decline`);
      await markRead(notif.id);
      loadNotifications();
    } catch (err) {
      console.error("Failed to decline buddy request.");
    }
  };

  const handleJoinSession = async (sessionId, notifId = null) => {
    if (notifId) {
      await markRead(notifId);
    }
    setInvitePopup(null);
    setDropdownOpen(false);
    try {
      await api.post(`/study-sessions/${sessionId}/join`);
    } catch {
      // ignore if already joined
    }
    navigate(`/study-sessions/${sessionId}`);
  };

  const handleLogout = () => {
    if (isInLiveSession) {
      setPendingNav("__logout__");
      return;
    }
    logout();
    navigate("/login");
  };

  const guardedNavigate = (path) => {
    if (isInLiveSession && path !== location.pathname) {
      setPendingNav(path);
    } else {
      navigate(path);
    }
  };

  const handleNavLinkClick = (e, path) => {
    if (isInLiveSession && path !== location.pathname) {
      e.preventDefault();
      setPendingNav(path);
    }
  };

  const confirmLeaveSession = () => {
    const target = pendingNav;
    setPendingNav(null);
    if (target === "__logout__") {
      logout();
      navigate("/login");
    } else if (target) {
      navigate(target);
    }
  };

  const navItems = [
    {
      path: "/dashboard",
      label: "Dashboard",
      icon: "M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zm10 0a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V5zM4 15a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4zm10-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-7z",
    },
    {
      path: "/search",
      label: "Search / Explore",
      icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
    },
    {
      path: "/courses",
      label: "My Courses",
      icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253",
    },
    {
      path: "/roadmap",
      label: "Roadmap",
      icon: "M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7",
    },
    {
      path: "/study-sessions",
      label: "Study Sessions",
      icon: "M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z",
    },
    {
      path: "/progress",
      label: "My Progress",
      icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0a2 2 0 002-2v-3a2 2 0 012-2h2a2 2 0 012 2v5a2 2 0 002 2h2a2 2 0 002-2",
    },
    {
      path: "/settings",
      label: "Settings",
      icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
    },
  ];

  return (
    <div className="student-layout">
      {/* Real-time Study Session Invitation Popup */}
      {invitePopup && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            zIndex: 9999,
            background: "var(--canvas, #ffffff)",
            color: "var(--text-primary, #1a202c)",
            padding: "20px 24px",
            borderRadius: "16px",
            boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
            border: "2px solid #3182ce",
            maxWidth: "380px",
            width: "90%",
            animation: "slideUp 0.3s ease-out",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              marginBottom: "8px",
            }}
          >
            <span style={{ fontSize: "24px" }}></span>
            <h4
              style={{
                margin: 0,
                fontSize: "16px",
                color: "#2b6cb0",
                fontWeight: "bold",
              }}
            >
              Study Session Invite
            </h4>
          </div>
          <p
            style={{
              margin: "0 0 16px 0",
              fontSize: "14px",
              color: "#4a5568",
              lineHeight: 1.5,
            }}
          >
            <strong>{invitePopup.inviter_name}</strong> invited you to join a
            live collaborative study session!
          </p>
          <div
            style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}
          >
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setInvitePopup(null)}
            >
              Dismiss
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() =>
                handleJoinSession(
                  invitePopup.session_id,
                  invitePopup.notification_id,
                )
              }
            >
              Join Session Now 
            </button>
          </div>
        </div>
      )}

      {/* Sidebar navigation */}
      <aside
        className={`student-sidebar ${sidebarOpen ? "open" : "collapsed"}`}
      >
        <div className="sidebar-header">
          <span className="sidebar-logo">LearnSphere</span>
          <button
            className="sidebar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d={sidebarOpen ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"}
              />
            </svg>
          </button>
        </div>

        <div className="sidebar-user">
          <div
            className="user-avatar"
            onClick={() => guardedNavigate("/profile")}
            style={{ cursor: "pointer", overflow: "hidden" }}
          >
            {user?.profile_image ? (
              <img
                src={user.profile_image}
                alt="Avatar"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : user?.name ? (
              user.name.charAt(0).toUpperCase()
            ) : (
              "S"
            )}
          </div>
          {sidebarOpen && (
            <div
              className="user-info"
              onClick={() => guardedNavigate("/profile")}
              style={{ cursor: "pointer" }}
            >
              <div className="user-name">{user?.name || "Student"}</div>
              <div className="user-role">Student</div>
            </div>
          )}
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={(e) => handleNavLinkClick(e, item.path)}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <svg
                className="nav-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={item.icon} />
              </svg>
              {sidebarOpen && <span className="nav-label">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button onClick={handleLogout} className="logout-btn">
            <svg
              className="nav-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            {sidebarOpen && <span className="nav-label">Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="student-main">
        <header className="student-header">
          <div className="header-left">
            {!sidebarOpen && (
              <button
                className="sidebar-open-btn"
                onClick={() => setSidebarOpen(true)}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </button>
            )}
          </div>
          <div className="header-right">
            {/* dynamic notification bell block */}
            <div className="notification-bell-container">
              <button
                className="header-notification-btn"
                onClick={() => setDropdownOpen(!dropdownOpen)}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    width: "22px",
                    height: "22px",
                    color: "var(--forest-700)",
                  }}
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadCount > 0 && (
                  <span className="notification-badge-alert">
                    {unreadCount}
                  </span>
                )}
              </button>

              {dropdownOpen && (
                <div className="notification-dropdown-panel card">
                  <div className="notif-dropdown-header">
                    <h4>Notifications</h4>
                    {unreadCount > 0 && (
                      <span className="unread-banner-lbl">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>
                  <div className="notif-dropdown-body">
                    {notifications.length === 0 ? (
                      <p className="empty-notif-msg">No notifications.</p>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          className={`notif-dropdown-item ${notif.is_read ? "read" : "unread"}`}
                          onClick={() => markRead(notif.id)}
                        >
                          <div className="notif-details">
                            <span className="notif-title">{notif.title}</span>
                            <span className="notif-message">
                              {notif.message}
                            </span>
                          </div>

                          {/* Buddy Actions in dropdown */}
                          {!notif.is_read &&
                            notif.type === "study_buddy_request" && (
                              <div className="notif-actions">
                                <button
                                  className="btn btn-primary btn-xs"
                                  onClick={(e) => handleAcceptBuddy(notif, e)}
                                >
                                  Accept
                                </button>
                                <button
                                  className="btn btn-secondary btn-xs text-danger"
                                  onClick={(e) => handleDeclineBuddy(notif, e)}
                                >
                                  Decline
                                </button>
                              </div>
                            )}

                          {/* Study Session Invitation Action */}
                          {notif.type === "study_session_invite" && (
                            <div
                              className="notif-actions"
                              style={{ marginTop: "6px" }}
                            >
                              <button
                                className="btn btn-primary btn-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleJoinSession(
                                    notif.metadata_json?.session_id,
                                    notif.id,
                                  );
                                }}
                              >
                                Join Session 
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="student-content">
          <div className="container">{children}</div>
        </div>
      </main>

      {/* Bottom bar for mobile */}
      <nav className="student-mobile-nav">
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={(e) => handleNavLinkClick(e, item.path)}
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? "active" : ""}`
            }
          >
            <svg
              className="mobile-nav-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={item.icon} />
            </svg>
          </NavLink>
        ))}
        <button onClick={handleLogout} className="mobile-logout-btn">
          <svg
            className="mobile-nav-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
        </button>
      </nav>
      {/* Leave Study Session confirmation */}
      {pendingNav && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000,
            backdropFilter: "blur(2px)",
          }}
        >
          <div
            style={{
              background: "var(--canvas, #fff)",
              borderRadius: "16px",
              padding: "28px 32px",
              maxWidth: "400px",
              width: "90%",
              boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginBottom: "10px",
              }}
            >
              <span style={{ fontSize: "22px" }}></span>
              <h3
                style={{
                  margin: 0,
                  fontSize: "17px",
                  color: "var(--text-primary, #1a202c)",
                }}
              >
                Leave Study Session?
              </h3>
            </div>
            <p
              style={{
                color: "var(--text-secondary, #718096)",
                marginBottom: "22px",
                lineHeight: 1.6,
                fontSize: "14px",
              }}
            >
              You're currently in a live study session. Leaving now will
              disconnect your video call and end screen sync with your study
              buddy.
            </p>
            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "flex-end",
              }}
            >
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setPendingNav(null)}
              >
                Stay in Session
              </button>
              <button
                className="btn btn-sm"
                style={{ background: "#e53e3e", color: "#fff", border: "none" }}
                onClick={confirmLeaveSession}
              >
                Leave Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentLayout;
