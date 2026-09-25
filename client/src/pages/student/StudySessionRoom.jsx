import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import Peer from 'simple-peer';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/Modal';
import './StudySessionRoom.css';
import { Mic, MicOff } from 'lucide-react';

// Helper to create a fallback canvas stream showing user avatar / initials if webcam is locked by another tab or missing
const createFallbackStream = (userName) => {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  let angle = 0;
  const draw = () => {
    const grad = ctx.createLinearGradient(0, 0, 640, 480);
    grad.addColorStop(0, '#1a202c');
    grad.addColorStop(1, '#2d3748');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 480);

    angle += 0.05;
    const radius = 60 + Math.sin(angle) * 5;
    ctx.beginPath();
    ctx.arc(320, 210, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#3182ce';
    ctx.fill();

    const initial = (userName || 'S').charAt(0).toUpperCase();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, 320, 210);

    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(userName || 'Student', 320, 310);

    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#a0aec0';
    ctx.fillText(' Virtual Studio Camera', 320, 345);
  };

  // Draw once synchronously first so canvas isn't blank when captureStream is called
  draw();
  const interval = setInterval(draw, 100);
  const stream = canvas.captureStream(20);

  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const dest = audioCtx.createMediaStreamDestination();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.5;
    osc.connect(gain);
    gain.connect(dest);
    osc.start();
    dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  } catch (e) {
    console.warn('Audio context fallback creation error:', e);
  }

  stream.stopFallback = () => clearInterval(interval);
  return stream;
};

export default function StudySessionRoom() {
  const { id: sessionId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "alert",
    onConfirm: () => {},
  });

  // Refs
  const socketRef = useRef(null);
  const localStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const peersRef = useRef({});


  // WebRTC state
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState([]);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [remotePeerMedia, setRemotePeerMedia] = useState({});

  // Participants + Chat
  const [participants, setParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const chatBoxRef = useRef(null);

  // Shared Watch-Together Video State
  const [sharedVideo, setSharedVideo] = useState(null);
  const [videoToast, setVideoToast] = useState(null);
  const sharedIframeRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const isRemoteActionRef = useRef(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);

  // Student Personalized Courses State
  const [myCourses, setMyCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [currentCourseDetails, setCurrentCourseDetails] = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(false);

  // Attention tracking
  const [cameraConsent, setCameraConsent] = useState(false);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isDistracted, setIsDistracted] = useState(false);
  const [focusRatio, setFocusRatio] = useState(100);
  const [monitoringDuration, setMonitoringDuration] = useState(0);
  const [mediaPipeReady, setMediaPipeReady] = useState(false);
  const monitoringTimerRef = useRef(null);
  const distractionTimerRef = useRef(null);
  const attentionVideoRef = useRef(null);
  const faceMeshRef = useRef(null);
  const cameraRef = useRef(null);
  const focusFrames = useRef(0);
  const totalFrames = useRef(0);
  const isMonitoringRef = useRef(false);
  const isMicOnRef = useRef(false);
  const isCamOnRef = useRef(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Auto-scroll chat
  useEffect(() => {
    if (chatBoxRef.current)
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    isMicOnRef.current = isMicOn;
  }, [isMicOn]);

  useEffect(() => {
    isCamOnRef.current = isCamOn;
  }, [isCamOn]);

  // Non-AI Focus Monitor Initialization
  useEffect(() => {
    setMediaPipeReady(true);
  }, []);

  // ─── Keep local video element's srcObject attached whenever it (re)mounts ──
  useEffect(() => {
    if (localVideoRef.current && localStream && isCamOn) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isCamOn]);

  // ─── Create peer helper (stable ref) ────────────────────────────────────
  const createPeerRef = useRef(null);
  createPeerRef.current = (targetSocketId, initiator) => {
    if (
      peersRef.current[targetSocketId] &&
      !peersRef.current[targetSocketId].destroyed
    ) {
      console.log(
        `[WebRTC] Peer to ${targetSocketId} already exists, reusing connection.`,
      );
      return peersRef.current[targetSocketId];
    }

    console.log(
      `[WebRTC] Creating new peer to ${targetSocketId}, initiator=${initiator}, hasStream=${!!localStreamRef.current}`,
    );

    const stream = localStreamRef.current;

    console.log("=== LOCAL STREAM BEFORE PEER ===");
    console.log("Stream:", stream);
    console.log("Audio tracks:", stream?.getAudioTracks());
    console.log("Video tracks:", stream?.getVideoTracks());
    console.log(
      "Audio enabled:",
      stream?.getAudioTracks().map(t => t.enabled)
    );
    console.log(
      "Audio readyState:",
      stream?.getAudioTracks().map(t => t.readyState)
    );
    console.log(
      "Video enabled:",
      stream?.getVideoTracks().map(t => t.enabled)
    );

    
    const peer = new Peer({
      initiator,
      trickle: false,
      stream: localStreamRef.current || undefined,
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
          { urls: "stun:stun2.l.google.com:19302" },
        ],
      },
    });

    peer.on("signal", (signal) => {
      console.log(
        `[WebRTC] Sending signal to ${targetSocketId}, type=${signal.type || "candidate"}`,
      );
      socketRef.current?.emit("webrtc:signal", { targetSocketId, signal });
    });

    peer.on("stream", (stream) => {
      console.log(`[WebRTC] Got remote stream from ${targetSocketId}`);
      setRemoteStreams((prev) => {
        const filtered = prev.filter((s) => s.peerId !== targetSocketId);
        return [...filtered, { peerId: targetSocketId, stream }];
      });
    });

    peer.on("close", () => {
      console.log(`[WebRTC] Peer closed: ${targetSocketId}`);
      setRemoteStreams((prev) =>
        prev.filter((s) => s.peerId !== targetSocketId),
      );
      delete peersRef.current[targetSocketId];
    });

    peer.on("error", (err) => {
      console.error(`[WebRTC] Peer error (${targetSocketId}):`, err.message);
      setRemoteStreams((prev) =>
        prev.filter((s) => s.peerId !== targetSocketId),
      );
      delete peersRef.current[targetSocketId];
    });

    peersRef.current[targetSocketId] = peer;
    return peer;
  };

  // ─── Main effect: get media FIRST, then connect socket ─────────────────
  useEffect(() => {
    let cancelled = false;

    async function init() {
      // 1. Load session metadata
      try {
        const res = await api.get(`/study-sessions/${sessionId}`);
        if (!cancelled) setParticipants(res.data.participants || []);
      } catch {
        if (!cancelled) setError("Failed to load session.");
      } finally {
        if (!cancelled) setLoading(false);
      }

      // 2. Initial media
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        stream.getAudioTracks().forEach((track) => (track.enabled = false));
      } catch (err) {
        console.warn("[Media] Audio stream error, using virtual stream:", err.message);
        stream = createFallbackStream(user?.name || "Student");
        stream.getAudioTracks().forEach((track) => (track.enabled = false));
        stream.getVideoTracks().forEach((track) => (track.enabled = false));
      }

      // Bail out if we unmounted while awaiting getUserMedia — don't leak the
      // stream or attach it to refs that outlive this effect run.
      if (cancelled) {
        if (typeof stream.stopFallback === "function") stream.stopFallback();
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
        localVideoRef.current.volume = 0;
      }

      // 3. NOW connect socket
      const socketUrl = import.meta.env.VITE_WS_URL || "http://localhost:5000";
      const socket = io(socketUrl, { transports: ["websocket", "polling"] });

      // Bail out if we unmounted while the socket was constructing — close it
      // immediately instead of registering listeners for a dead component.
      if (cancelled) {
        socket.disconnect();
        return;
      }

      socketRef.current = socket;

      socket.on("connect", () => {
        console.log(`[Socket] Connected as ${socket.id}`);
        socket.emit("join-session", sessionId, { name: user?.name, userId: user?.id });
        if (user) socket.emit("join-user", user.id);
        socket.emit("study-session:media-toggle", {
          sessionId,
          isMicOn: isMicOnRef.current,
          isCamOn: isCamOnRef.current,
        });
      });

      // ─── Presence ─────────────────────────────────────────────────────
      socket.on("session:participants", (list) => {
        if (!cancelled) setParticipants(list);
      });
      socket.on("session:user-joined", (info) => {
        if (!cancelled) {
          setParticipants((prev) =>
            prev.find((p) => p.socketId === info.socketId) ? prev : [...prev, info]
          );
        }
      });
      socket.on("session:user-left", ({ socketId }) => {
        if (!cancelled) setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      });

      socket.on("webrtc:existing-peers", (peerSocketIds) => {
        console.log("[WebRTC] Existing peers in room:", peerSocketIds);
        for (const peerId of peerSocketIds) createPeerRef.current(peerId, true);
      });

      socket.on("webrtc:new-peer", ({ socketId }) => {
        console.log("[WebRTC] New peer joined room:", socketId);
        createPeerRef.current(socketId, false);
      });

      socket.on("webrtc:signal", ({ fromSocketId, signal }) => {
        try {
          if (peersRef.current[fromSocketId] && !peersRef.current[fromSocketId].destroyed) {
            peersRef.current[fromSocketId].signal(signal);
          } else {
            createPeerRef.current(fromSocketId, false).signal(signal);
          }
        } catch (err) {
          console.warn(`[WebRTC] Signaling state warning from ${fromSocketId}:`, err.message);
        }
      });

      socket.on("webrtc:peer-left", ({ socketId }) => {
        console.log("[WebRTC] Peer left:", socketId);
        if (peersRef.current[socketId]) {
          peersRef.current[socketId].destroy();
          delete peersRef.current[socketId];
        }
        if (!cancelled) setRemoteStreams((prev) => prev.filter((s) => s.peerId !== socketId));
      });

      // ─── Media Toggle Synchronization ─────────────────────────────────
      socket.on("study-session:media-toggle", ({ socketId, isMicOn, isCamOn }) => {
        if (!cancelled) {
          setRemotePeerMedia((prev) => ({ ...prev, [socketId]: { isMicOn, isCamOn } }));
        }
      });

      // ─── Media State Snapshot (sent once, right after join) ────────────
      socket.on("study-session:media-state-snapshot", (mediaStates) => {
        if (!cancelled && mediaStates) {
          setRemotePeerMedia((prev) => ({ ...prev, ...mediaStates }));
        }
      });

      // ─── Shared Video Synchronization ─────────────────────────────────
      socket.on("study-session:sync-video", (data) => {
        if (cancelled) return;
        isRemoteActionRef.current = true;
        setSharedVideo({
          url: data.url,
          title: data.title || "Shared Study Video",
          sharedBy: data.senderName,
          startAt: data.currentTime || 0,
          startPlaying: data.isPlaying !== false,
        });
        setIsVideoPlaying(data.isPlaying !== false);
        setVideoToast(`${data.senderName} loaded a shared study video!`);
        setTimeout(() => setVideoToast(null), 6000);
        setTimeout(() => { isRemoteActionRef.current = false; }, 3000);
      });

      socket.on("study-session:sync-video-control", (data) => {
        if (!cancelled) {
          isRemoteActionRef.current = true;
          if (data.action === "pause") {
            if (
              ytPlayerRef.current &&
              typeof ytPlayerRef.current.pauseVideo === "function"
            ) {
              try {
                ytPlayerRef.current.pauseVideo();
              } catch (e) {}
            }
            if (
              sharedIframeRef.current &&
              sharedIframeRef.current.contentWindow
            ) {
              try {
                sharedIframeRef.current.contentWindow.postMessage(
                  JSON.stringify({
                    event: "command",
                    func: "pauseVideo",
                    args: [],
                  }),
                  "*",
                );
              } catch (err) {}
            }
            setIsVideoPlaying(false);
            setVideoToast(`${data.senderName} paused the video`);
          } else if (data.action === "play") {
            if (
              ytPlayerRef.current &&
              typeof ytPlayerRef.current.playVideo === "function"
            ) {
              try {
                ytPlayerRef.current.playVideo();
              } catch (e) {}
            }
            if (
              sharedIframeRef.current &&
              sharedIframeRef.current.contentWindow
            ) {
              try {
                sharedIframeRef.current.contentWindow.postMessage(
                  JSON.stringify({
                    event: "command",
                    func: "playVideo",
                    args: [],
                  }),
                  "*",
                );
              } catch (err) {}
            }
            setIsVideoPlaying(true);
            setVideoToast(`${data.senderName} resumed the video`);
          }
          setTimeout(() => setVideoToast(null), 4000);
          setTimeout(() => {
            isRemoteActionRef.current = false;
          }, 1500);
        }
      });

      // ─── Playback Time Heartbeat (drift correction) ────────────────────────────
      socket.on("study-session:sync-video-time", (data) => {
        if (
          !cancelled &&
          ytPlayerRef.current &&
          typeof ytPlayerRef.current.getCurrentTime === "function"
        ) {
          const localTime = ytPlayerRef.current.getCurrentTime();
          const drift = Math.abs(localTime - data.currentTime);
          if (drift > 2) {
            // only correct if more than 2s out of sync, to avoid jitter
            isRemoteActionRef.current = true;
            try {
              ytPlayerRef.current.seekTo(data.currentTime, true);
            } catch (e) {}
            setTimeout(() => {
              isRemoteActionRef.current = false;
            }, 1000);
          }
        }
      });
      // ─── Group Chat ───────────────────────────────────────────────────
      socket.on("study-session:chat", (msg) => {
        if (!cancelled) setMessages((prev) => [...prev, msg]);
      });
    }

    init();

  return () => {
    cancelled = true;

    if (localStreamRef.current) {
      if (typeof localStreamRef.current.stopFallback === "function") {
        localStreamRef.current.stopFallback();
      }
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    Object.values(peersRef.current).forEach((p) => {
      try { p.destroy(); } catch {}
    });
    peersRef.current = {};

    api.post(`/study-sessions/${sessionId}/leave`).catch(() => {});

    // Use socketRef.current, not a closure variable — this is always the
    // real socket for this effect run if one was actually created.
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    stopAttentionTracking();
  };
}, [sessionId]);

  // ─── Fetch Student Personalized Courses for Study Session ─────────────
  useEffect(() => {
    async function fetchCourses() {
      try {
        setLoadingCourses(true);
        const res = await api.get("/courses");
        const list = res.data || [];
        setMyCourses(list);
        if (list.length > 0) {
          setSelectedCourseId(list[0].id);
        }
      } catch (err) {
        console.warn("[Courses] Failed to load student courses:", err);
      } finally {
        setLoadingCourses(false);
      }
    }
    fetchCourses();
  }, []);

  useEffect(() => {
    if (!selectedCourseId) {
      setCurrentCourseDetails(null);
      return;
    }
    async function fetchCourseDetails() {
      try {
        const res = await api.get(`/courses/${selectedCourseId}`);
        setCurrentCourseDetails(res.data);
      } catch (err) {
        console.error("[Course Details] Failed to load course details:", err);
      }
    }
    fetchCourseDetails();
  }, [selectedCourseId]);

  // ─── Native YouTube Player API Binding & Synchronization ─────────────────
  useEffect(() => {
    if (!sharedVideo || !sharedVideo.url) return;
    const videoId = getYoutubeId(sharedVideo.url);
    if (!videoId) return;

    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScript = document.getElementsByTagName("script")[0];
      if (firstScript && firstScript.parentNode) {
        firstScript.parentNode.insertBefore(tag, firstScript);
      } else {
        document.head.appendChild(tag);
      }
    }

    isRemoteActionRef.current = true;

    // If YT.Player is already initialized, call loadVideoById for instant smooth transition
    if (
      ytPlayerRef.current &&
      typeof ytPlayerRef.current.loadVideoById === "function"
    ) {
      try {
        ytPlayerRef.current.loadVideoById({
          videoId: videoId,
          startSeconds: 0,
        });
        setIsVideoPlaying(true);
      } catch (err) {
        console.warn("[YT loadVideoById Error]:", err);
      }
      const t = setTimeout(() => {
        isRemoteActionRef.current = false;
      }, 2500);
      return () => clearTimeout(t);
    }

    // Otherwise, initialize YT.Player on iframe load
    const setupYTPlayer = () => {
      const iframeEl = document.getElementById("shared-yt-player");
      if (!iframeEl || !window.YT || !window.YT.Player) return;

      try {
        ytPlayerRef.current = new window.YT.Player("shared-yt-player", {
          events: {
            onReady: (event) => {
              // ADD THIS WHOLE BLOCK
              if (sharedVideo?.startAt) {
                try {
                  event.target.seekTo(sharedVideo.startAt, true);
                } catch (e) {}
              }
              if (sharedVideo?.startPlaying === false) {
                try {
                  event.target.pauseVideo();
                } catch (e) {}
                setIsVideoPlaying(false);
              }
            },
            onStateChange: (event) => {
              if (isRemoteActionRef.current) {
                return;
              }

              if (event.data === 2) {
                // User clicked PAUSE directly on YouTube video
                setIsVideoPlaying(false);
                if (socketRef.current) {
                  socketRef.current.emit("study-session:sync-video-control", {
                    sessionId,
                    action: "pause",
                    senderName: user?.name || "Student",
                    currentTime: ytPlayerRef.current?.getCurrentTime
                      ? ytPlayerRef.current.getCurrentTime()
                      : 0,
                  });
                }
              } else if (event.data === 1) {
                // User clicked PLAY directly on YouTube video
                setIsVideoPlaying(true);
                if (socketRef.current) {
                  socketRef.current.emit("study-session:sync-video-control", {
                    sessionId,
                    action: "play",
                    senderName: user?.name || "Student",
                    currentTime: ytPlayerRef.current?.getCurrentTime
                      ? ytPlayerRef.current.getCurrentTime()
                      : 0,
                  });
                }
              }
            },
          },
        });
      } catch (err) {
        console.warn("[YT.Player Setup Error]:", err);
      }
    };

    const timer = setTimeout(setupYTPlayer, 500);
    const resetTimer = setTimeout(() => {
      isRemoteActionRef.current = false;
    }, 2500);

    return () => {
      clearTimeout(timer);
      clearTimeout(resetTimer);
    };
  }, [sharedVideo?.url, sessionId, user?.name]);

  // ─── Periodic Playback Time Heartbeat (every 4s while playing) ────────────
  useEffect(() => {
    if (!sharedVideo?.url || !socketRef.current) return;

    const interval = setInterval(() => {
      if (
        ytPlayerRef.current &&
        typeof ytPlayerRef.current.getCurrentTime === "function" &&
        isVideoPlaying &&
        !isRemoteActionRef.current
      ) {
        socketRef.current.emit("study-session:sync-video-time", {
          sessionId,
          currentTime: ytPlayerRef.current.getCurrentTime(),
          isPlaying: true,
        });
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [sharedVideo?.url, sessionId, isVideoPlaying]);

  // ─── Media Controls ───────────────────────────────────────────────────────
  const toggleMic = () => {
    const targetState = !isMicOn;

    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = targetState;
      });
    }

    if (localStream) {
      localStream.getAudioTracks().forEach((track) => {
        track.enabled = targetState;
      });
    }

    if (localVideoRef.current && localVideoRef.current.srcObject) {
      localVideoRef.current.srcObject.getAudioTracks().forEach((track) => {
        track.enabled = targetState;
      });
    }

    // Silence RTCPeerConnection audio senders
    Object.values(peersRef.current).forEach((peer) => {
      if (peer && peer._pc) {
        try {
          peer._pc.getSenders().forEach((sender) => {
            if (sender.track && sender.track.kind === "audio") {
              sender.track.enabled = targetState;
            }
          });
        } catch (e) {
          console.warn("[WebRTC] Mute sender error:", e);
        }
      }
    });

    if (socketRef.current) {
      socketRef.current.emit("study-session:media-toggle", {
        sessionId,
        isMicOn: targetState,
        isCamOn,
      });
    }

    setIsMicOn(targetState);
  };

  const enableCameraStream = async () => {
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: true,
      });
      const videoTrack = camStream.getVideoTracks()[0];
      if (localStreamRef.current && videoTrack) {
        localStreamRef.current.getVideoTracks().forEach((t) => t.stop());
        localStreamRef.current.addTrack(videoTrack);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
        setLocalStream(localStreamRef.current);
        // tell every connected peer about the new track
        Object.values(peersRef.current).forEach((peer) => {
          if (peer && !peer.destroyed) {
            try {
              peer.addTrack(videoTrack, localStreamRef.current);
            } catch (err) {
              console.warn("[WebRTC] addTrack failed:", err.message);
            }
          }
        });
      }
      setIsCamOn(true);
      if (socketRef.current) {
        socketRef.current.emit("study-session:media-toggle", {
          sessionId,
          isMicOn,
          isCamOn: true,
        });
      }
      return true;
    } catch (err) {
      console.warn("Camera permission denied or camera unnavailable:", err);
      return false;
    }
  };

  const disableCameraStream = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        Object.values(peersRef.current).forEach((peer) => {
          if (peer && !peer.destroyed) {
            try {
              peer.removeTrack(track, localStreamRef.current);
            } catch (e) {}
          }
        });
        track.stop();
        localStreamRef.current.removeTrack(track);
      });
    }
    if (localStream) {
      localStream.getVideoTracks().forEach((track) => {
        track.stop();
      });
    }
    if (localVideoRef.current && localVideoRef.current.srcObject) {
      localVideoRef.current.srcObject.getVideoTracks().forEach((track) => {
        track.stop();
      });
    }
    setIsCamOn(false);
    if (socketRef.current) {
      socketRef.current.emit("study-session:media-toggle", {
        sessionId,
        isMicOn,
        isCamOn: false,
      });
    }
  };

  const toggleCam = async () => {
    if (!isCamOn) {
      await enableCameraStream();
    } else {
      disableCameraStream();
    }
  };

  // ─── Shared Video Helpers ──────────────────────────────────────────────────
  const getYoutubeId = (url) => {
    if (!url) return "";
    const trimmed = url.trim();
    if (
      trimmed.length === 11 &&
      !trimmed.includes("/") &&
      !trimmed.includes(".") &&
      !trimmed.includes(":")
    ) {
      return trimmed;
    }
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = trimmed.match(regExp);
    if (match && match[2] && match[2].length === 11) {
      return match[2];
    }
    try {
      const urlObj = new URL(trimmed);
      const vParam = urlObj.searchParams.get("v");
      if (vParam && vParam.length === 11) return vParam;
    } catch (e) {}
    return trimmed;
  };

  const handleShareCourseVideo = (urlToShare, videoTitle, subtopicName) => {
    if (!urlToShare) return;
    const cleanUrl = urlToShare.trim();
    const title = videoTitle || "Personalized Course Video";
    const newVideo = {
      url: cleanUrl,
      title,
      subtopic: subtopicName || "",
      sharedBy: user?.name || "You",
    };
    isRemoteActionRef.current = true;
    setIsVideoPlaying(true);
    setSharedVideo(newVideo);
    if (socketRef.current) {
      socketRef.current.emit("study-session:sync-video", {
        sessionId,
        url: cleanUrl,
        title,
        subtopic: subtopicName || "",
        senderName: user?.name || "Student",
      });
    }
    setTimeout(() => {
      isRemoteActionRef.current = false;
    }, 3000);
  };

  const toggleSharedVideoPlayPause = () => {
    const nextState = !isVideoPlaying;
    setIsVideoPlaying(nextState);

    if (sharedIframeRef.current && sharedIframeRef.current.contentWindow) {
      try {
        sharedIframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: "command",
            func: nextState ? "playVideo" : "pauseVideo",
            args: [],
          }),
          "*",
        );
      } catch (err) {
        console.warn("[YouTube postMessage Error]:", err);
      }
    }

    if (socketRef.current) {
      socketRef.current.emit("study-session:sync-video-control", {
        sessionId,
        action: nextState ? "play" : "pause",
        senderName: user?.name || "Student",
        currentTime: ytPlayerRef.current?.getCurrentTime
          ? ytPlayerRef.current.getCurrentTime()
          : 0,
      });
    }
  };

  // ─── Group Chat ───────────────────────────────────────────────────────────
  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !socketRef.current) return;
    const msg = {
      sessionId,
      senderName: user?.name || "Student",
      message: chatInput.trim(),
    };
    setMessages((prev) => [
      ...prev,
      { ...msg, timestamp: new Date().toISOString() },
    ]);
    socketRef.current.emit("study-session:chat", msg);
    setChatInput("");
  };

  const stopAttentionTracking = useCallback(() => {
    isMonitoringRef.current = false;
    if (monitoringTimerRef.current) clearInterval(monitoringTimerRef.current);
    if (distractionTimerRef.current) clearTimeout(distractionTimerRef.current);
    if (cameraRef.current && typeof cameraRef.current.stop === "function") {
      try {
        cameraRef.current.stop();
      } catch (e) {}
      cameraRef.current = null;
    }
    window.removeEventListener("visibilitychange", handleVisibilityOrBlur);
    window.removeEventListener("blur", handleVisibilityOrBlur);
    window.removeEventListener("focus", handleFocus);
  }, []);

  const handleVisibilityOrBlur = useCallback(() => {
    if (!isMonitoringRef.current) return;
    setIsDistracted(true);
    if (!distractionTimerRef.current) {
      distractionTimerRef.current = setTimeout(() => {
        console.log(
          "[Distraction 10s Timer]: User distracted for 10 seconds. Pausing video.",
        );
        if (
          ytPlayerRef.current &&
          typeof ytPlayerRef.current.pauseVideo === "function"
        ) {
          try {
            ytPlayerRef.current.pauseVideo();
          } catch (e) {}
        }
        if (sharedIframeRef.current && sharedIframeRef.current.contentWindow) {
          try {
            sharedIframeRef.current.contentWindow.postMessage(
              JSON.stringify({
                event: "command",
                func: "pauseVideo",
                args: [],
              }),
              "*",
            );
          } catch (err) {}
        }
        setIsVideoPlaying(false);
        setVideoToast(
          `Distracted for 10 seconds! Video automatically paused on both sides.`,
        );
        setTimeout(() => setVideoToast(null), 5000);

        if (socketRef.current) {
          socketRef.current.emit("study-session:sync-video-control", {
            sessionId,
            action: "pause",
            senderName: `${user?.name || "Student"} (Distracted 10s)`,
            currentTime: ytPlayerRef.current?.getCurrentTime
              ? ytPlayerRef.current.getCurrentTime()
              : 0,
          });
        }
      }, 10000);
    }
  }, [sessionId, user?.name]);

  const handleFocus = useCallback(() => {
    if (!isMonitoringRef.current) return;
    setIsDistracted(false);
    if (distractionTimerRef.current) {
      clearTimeout(distractionTimerRef.current);
      distractionTimerRef.current = null;
    }
  }, []);

  const startAttentionTracking = useCallback(async () => {
    focusFrames.current = 0;
    totalFrames.current = 0;
    isMonitoringRef.current = true;
    setMonitoringDuration(0);

    window.addEventListener("visibilitychange", () => {
      if (document.hidden) handleVisibilityOrBlur();
      else handleFocus();
    });
    window.addEventListener("blur", handleVisibilityOrBlur);
    window.addEventListener("focus", handleFocus);

    // Initialize MediaPipe FaceMesh if scripts loaded
    if (window.FaceMesh && localStreamRef.current && localVideoRef.current) {
      if (!faceMeshRef.current) {
        const faceMesh = new window.FaceMesh({
          locateFile: (file) =>
            `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMeshRef.current = faceMesh;
      }

      let consecutiveNoFaceFrames = 0;
      let consecutiveDistractedFrames = 0;

      faceMeshRef.current.onResults((results) => {
        if (!isMonitoringRef.current) return;

        totalFrames.current++;

        if (
          !results.multiFaceLandmarks ||
          results.multiFaceLandmarks.length === 0
        ) {
          // NO FACE IN FRONT OF CAMERA -> DISTRACTED!
          consecutiveNoFaceFrames++;
          if (consecutiveNoFaceFrames >= 3) {
            handleVisibilityOrBlur();
          }
        } else {
          // FACE DETECTED IN FRONT OF CAMERA!
          consecutiveNoFaceFrames = 0;
          const landmarks = results.multiFaceLandmarks[0];

          // Gaze direction check: Nose tip (landmark 1) vs Left Cheek (234) & Right Cheek (454)
          const nose = landmarks[1];
          const leftCheek = landmarks[234];
          const rightCheek = landmarks[454];

          if (nose && leftCheek && rightCheek) {
            const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
            const noseRelativeX = (nose.x - leftCheek.x) / (faceWidth || 1);

            // If nose relative position is too far left (<0.2) or right (>0.8), looking away!
            if (noseRelativeX < 0.2 || noseRelativeX > 0.8) {
              consecutiveDistractedFrames++;
              if (consecutiveDistractedFrames >= 5) {
                handleVisibilityOrBlur();
              }
            } else {
              // Face is centered in front of camera -> FOCUSED!
              consecutiveDistractedFrames = 0;
              focusFrames.current++;
              handleFocus();
            }
          } else {
            focusFrames.current++;
            handleFocus();
          }
        }

        const pct = Math.round(
          (focusFrames.current / Math.max(1, totalFrames.current)) * 100,
        );
        setFocusRatio(pct);
      });

      if (!cameraRef.current && window.Camera && localVideoRef.current) {
        const camera = new window.Camera(localVideoRef.current, {
          onFrame: async () => {
            if (
              isMonitoringRef.current &&
              faceMeshRef.current &&
              localVideoRef.current
            ) {
              try {
                await faceMeshRef.current.send({
                  image: localVideoRef.current,
                });
              } catch (err) {}
            }
          },
          width: 640,
          height: 480,
        });
        camera.start();
        cameraRef.current = camera;
      }
    }

    // Duration counter - always start 1s interval to update monitoringDuration
    if (monitoringTimerRef.current) {
      clearInterval(monitoringTimerRef.current);
    }
    monitoringTimerRef.current = setInterval(() => {
      setMonitoringDuration((prev) => prev + 1);
    }, 1000);
  }, [handleVisibilityOrBlur, handleFocus]);

  const startMonitoringProcess = async () => {
    try {
      await api.post("/attention/start");
      setIsMonitoring(true);
      setIsDistracted(false);
      setFocusRatio(100);
      await startAttentionTracking();
    } catch {
      setError("Failed to start monitoring.");
    }
  };

  const toggleMonitoring = async () => {
    if (!cameraConsent) {
      setModalConfig({
        title: "Consent Required",
        message: "Please enable the consent checkbox first.",
        type: "alert",
        onConfirm: () => setModalOpen(false),
      });
      setModalOpen(true);
      return;
    }

    if (!isMonitoring) {
      if (!isCamOn) {
        setModalConfig({
          title: "Turn On Camera?",
          message:
            "Attention monitoring requires your camera. Would you like to turn on the camera now to start attention tracking?",
          type: "confirm",
          onConfirm: async () => {
            setModalOpen(false);
            const success = await enableCameraStream();
            if (success) {
              await startMonitoringProcess();
            }
          },
        });
        setModalOpen(true);
        return;
      }
      await startMonitoringProcess();
    } else {
      setIsMonitoring(false);
      stopAttentionTracking();
      try {
        await api.post("/attention/end", {
          durationSeconds: monitoringDuration,
          attentionPercentage: focusRatio,
        });
        setModalConfig({
          title: " Session Saved",
          message: `Focus: ${focusRatio}% over ${monitoringDuration}s.`,
          type: "alert",
          onConfirm: () => setModalOpen(false),
        });
        setModalOpen(true);
      } catch {}
    }
  };

  if (loading)
    return (
      <div className="study-room-loading">
        <div className="loading-spinner"></div>
      </div>
    );

  return (
    <div className="study-session-room">
      <video
        ref={attentionVideoRef}
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          opacity: 0,
          pointerEvents: "none",
        }}
        autoPlay
        muted
        playsInline
      />

      <header className="room-header card">
        <div className="room-title-block">
          <span className="live-badge">Live Room</span>
          <h2>Collaborative Study Session</h2>
          <span className="participants-count-badge">
            {participants.length} Active Users
          </span>
        </div>
        <button
          className="btn btn-secondary text-danger"
          style={{
            borderColor: "#e53e3e",
            backgroundColor: "#fff5f5",
            color: "#c53030",
          }}
          onClick={() => navigate("/study-buddies")}
        >
          Leave Room
        </button>
      </header>

      {error && <div className="error-banner card">{error}</div>}

      {/* Online Participants List */}
      {participants.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: "16px",
            padding: "12px 20px",
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: 600, fontSize: "13px", color: "#276749" }}>
             Online:
          </span>
          {participants.map((p, i) => (
            <span
              key={p.socketId || i}
              style={{
                background: "#e6fffa",
                color: "#276749",
                borderRadius: "50px",
                padding: "4px 12px",
                fontSize: "12px",
                fontWeight: 500,
              }}
            >
              {p.name || `User ${i + 1}`}
            </span>
          ))}
        </div>
      )}

      {/* ─── UNIFIED LIVE STUDY SCREEN HUB (Video Screen + Cameras + Attention Tracker) ─── */}
      <div
        className="unified-study-container"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 340px",
          gap: "20px",
          marginBottom: "24px",
        }}
      >
        {/* Left Column: Shared Course Video Screen + Course Playlist */}
        <div className="video-player-column">
          <div
            className="shared-video-section card"
            style={{
              padding: "20px",
              marginBottom: 0,
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "14px",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "10px" }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontSize: "18px",
                      color: "#1a202c",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    Shared Study Screen
                  </h3>
                  {sharedVideo && (
                    <span
                      style={{
                        background: "#ebf8ff",
                        color: "#2b6cb0",
                        border: "1px solid #bee3f8",
                        fontSize: "12px",
                        padding: "3px 10px",
                        borderRadius: "12px",
                        fontWeight: 600,
                      }}
                    >
                      Synced with Buddy
                    </span>
                  )}
                </div>
                {sharedVideo && (
                  <span
                    style={{
                      fontSize: "12px",
                      color: "#4a5568",
                      fontWeight: 500,
                    }}
                  >
                    Playing: <strong>{sharedVideo.title}</strong>
                  </span>
                )}
              </div>

              {videoToast && (
                <div
                  style={{
                    background: "#e6fffa",
                    border: "1px solid #319795",
                    color: "#234e52",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    marginBottom: "14px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span></span>
                  <span style={{ fontWeight: 600 }}>{videoToast}</span>
                </div>
              )}

              {/* Video Player Display (TOP) */}
              {sharedVideo && sharedVideo.url ? (
                <div style={{ marginBottom: "18px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "#2d3748",
                      color: "#fff",
                      padding: "8px 14px",
                      borderRadius: "12px 12px 0 0",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    ></div>
                    <span
                      style={{
                        background: isVideoPlaying ? "#2f855a" : "#c53030",
                        color: "#fff",
                        fontSize: "10px",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "10px",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    ></span>
                  </div>
                  <div
                    className="shared-player-wrapper"
                    style={{
                      position: "relative",
                      paddingTop: "56.25%",
                      borderRadius: "0 0 12px 12px",
                      overflow: "hidden",
                      background: "#000",
                      boxShadow: "0 4px 14px rgba(0,0,0,0.15)",
                    }}
                  >
                    <iframe
                      id="shared-yt-player"
                      ref={sharedIframeRef}
                      title={sharedVideo.title}
                      src={`https://www.youtube.com/embed/${getYoutubeId(sharedVideo.url)}?enablejsapi=1&autoplay=1&rel=0`}
                      referrerPolicy="strict-origin-when-cross-origin"
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: "100%",
                        border: "none",
                      }}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    background:
                      "linear-gradient(135deg, #2d3748 0%, #1a202c 100%)",
                    borderRadius: "12px",
                    padding: "36px 20px",
                    textAlign: "center",
                    color: "#e2e8f0",
                    marginBottom: "18px",
                  }}
                >
                  <div style={{ fontSize: "42px", marginBottom: "8px" }}>
                    
                  </div>
                  <h4
                    style={{
                      margin: "0 0 6px 0",
                      fontSize: "16px",
                      color: "#fff",
                    }}
                  >
                    No video loaded yet
                  </h4>
                  <p style={{ margin: 0, fontSize: "13px", color: "#a0aec0" }}>
                    Select a course video from your personalized curriculum
                    below to start learning together!
                  </p>
                </div>
              )}
            </div>

            {/* Personalized Course & Video Selector (BOTTOM) */}
            <div
              style={{
                background: "#f7fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                  alignItems: "center",
                  marginBottom: "12px",
                }}
              >
                <label
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#2d3748",
                    whiteSpace: "nowrap",
                  }}
                >
                  Select Course:
                </label>
                <select
                  className="form-control"
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  style={{
                    flex: 1,
                    minWidth: "180px",
                    fontWeight: 600,
                    background: "#fff",
                    border: "1px solid #cbd5e0",
                    padding: "4px 10px",
                    fontSize: "12px",
                  }}
                  disabled={loadingCourses}
                >
                  {myCourses.length === 0 ? (
                    <option value="">
                      No personalized courses generated yet
                    </option>
                  ) : (
                    myCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Module Videos Cards / Buttons */}
              {currentCourseDetails &&
              currentCourseDetails.modules &&
              currentCourseDetails.modules.length > 0 ? (
                <div>
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#4a5568",
                      marginBottom: "8px",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    Course Modules & Videos:
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      maxHeight: "180px",
                      overflowY: "auto",
                      paddingRight: "4px",
                    }}
                  >
                    {currentCourseDetails.modules.map((mod) => (
                      <div
                        key={mod.id}
                        style={{
                          background: "#fff",
                          border: "1px solid #e2e8f0",
                          borderRadius: "8px",
                          padding: "10px 12px",
                          boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                        }}
                      >
                        <div
                          style={{
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "#2b6cb0",
                            marginBottom: "6px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <span>
                            M{mod.module_order}:{" "}
                            {mod.subtopic?.name || "Subtopic"}
                          </span>
                          <span
                            style={{
                              fontSize: "10px",
                              textTransform: "uppercase",
                              background:
                                mod.emphasis_level === "weak"
                                  ? "#fff5f5"
                                  : "#f0fff4",
                              color:
                                mod.emphasis_level === "weak"
                                  ? "#e53e3e"
                                  : "#38a169",
                              border:
                                mod.emphasis_level === "weak"
                                  ? "1px solid #fed7d7"
                                  : "1px solid #c6f6d5",
                              padding: "1px 6px",
                              borderRadius: "8px",
                              fontWeight: 700,
                            }}
                          >
                            {mod.emphasis_level} Focus
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          {mod.moduleVideos && mod.moduleVideos.length > 0 ? (
                            mod.moduleVideos.map((mv) => {
                              const isPlaying =
                                sharedVideo?.url ===
                                mv.video?.internal_video_url;
                              return (
                                <button
                                  key={mv.id}
                                  type="button"
                                  onClick={() =>
                                    handleShareCourseVideo(
                                      mv.video?.internal_video_url,
                                      mv.video?.title,
                                      mod.subtopic?.name,
                                    )
                                  }
                                  style={{
                                    background: isPlaying
                                      ? "#3182ce"
                                      : "#edf2f7",
                                    color: isPlaying ? "#fff" : "#2d3748",
                                    border: isPlaying
                                      ? "1px solid #2b6cb0"
                                      : "1px solid #cbd5e0",
                                    borderRadius: "6px",
                                    padding: "4px 10px",
                                    fontSize: "11px",
                                    fontWeight: isPlaying ? 700 : 500,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    transition: "all 0.2s",
                                  }}
                                >
                                  <span>
                                    {isPlaying ? "Playing:" : ""}
                                  </span>
                                  <span>{mv.video?.title}</span>
                                  <span
                                    style={{ opacity: 0.8, fontSize: "10px" }}
                                  >
                                    ({mv.video?.duration_minutes}m)
                                  </span>
                                </button>
                              );
                            })
                          ) : (
                            <span
                              style={{ fontSize: "11px", color: "#a0aec0" }}
                            >
                              No videos available in this module
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    fontSize: "12px",
                    color: "#718096",
                    textAlign: "center",
                    padding: "8px",
                  }}
                >
                  {loadingCourses
                    ? "Loading course modules..."
                    : "No videos found in this course."}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: WebRTC Camera Views + Attention Monitor */}
        <div
          className="side-collaboration-column"
          style={{ display: "flex", flexDirection: "column", gap: "16px" }}
        >
          {/* WebRTC Video Call (Camera Views) */}
          <div
            className="video-call-section card"
            style={{ marginBottom: 0, padding: "16px" }}
          >
            <div
              className="video-call-header"
              style={{
                padding: "0 0 10px 0",
                borderBottom: "1px solid #edf2f7",
                marginBottom: "10px",
              }}
            >
              <h3 style={{ fontSize: "15px" }}> Camera Views</h3>
              <div className="media-controls" style={{ gap: "6px" }}>
                <button
                  className={`btn-media-toggle ${isMicOn ? "" : "off"}`}
                  onClick={toggleMic}
                  style={{ padding: "4px 8px", fontSize: "11px" }}
                >
                  {isMicOn ? "️ Mic: ON" : " Mic: OFF"}
                </button>
                <button
                  className={`btn-media-toggle ${isCamOn ? "" : "off"}`}
                  onClick={toggleCam}
                  style={{ padding: "4px 8px", fontSize: "11px" }}
                >
                  {isCamOn ? " Cam: ON" : " Cam: OFF"}
                </button>
              </div>
            </div>
            <div
              className="video-grid"
              style={{
                gridTemplateColumns: "1fr",
                gap: "10px",
                maxHeight: "320px",
                overflowY: "auto",
              }}
            >
              {/* Local Video */}
              <div
                className="video-tile local-tile"
                style={{
                  width: "100%",
                  height: "140px",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {localStream && isCamOn ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="video-element"
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : localStream ? (
                  // Stream exists (e.g. audio-only fallback) but camera is off —
                  // match RemoteVideo's avatar-circle treatment instead of a blank box.
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      background:
                        "linear-gradient(135deg, #1a202c 0%, #2d3748 100%)",
                      color: "#fff",
                    }}
                  >
                    <div
                      style={{
                        width: "48px",
                        height: "48px",
                        borderRadius: "50%",
                        backgroundColor: "#3182ce",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "22px",
                        fontWeight: "bold",
                        marginBottom: "6px",
                        boxShadow: "0 4px 12px rgba(49, 130, 206, 0.4)",
                      }}
                    >
                      {(user?.name || "Me").charAt(0).toUpperCase()}
                    </div>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#e2e8f0",
                      }}
                    >
                      You ({user?.name || "Me"})
                    </span>
                  </div>
                ) : (
                  // No stream at all — real hardware/permission failure.
                  <div
                    className="video-placeholder"
                    style={{ fontSize: "12px" }}
                  >
                     Camera unavailable
                  </div>
                )}

                <span
                  className="video-label"
                  style={{ fontSize: "11px", padding: "2px 8px" }}
                >
                  You ({user?.name || "Me"})
                </span>
              </div>

              {/* Remote Participants Video Tiles */}
              {participants
                .filter(
                  (p) =>
                    p.socketId !== socketRef.current?.id &&
                    p.name !== user?.name,
                )
                .map((p) => {
                  const remoteStreamObj = remoteStreams.find(
                    (s) => s.peerId === p.socketId,
                  );
                  const peerMedia = remotePeerMedia[p.socketId];
                  const isRemoteMicOn = peerMedia
                    ? peerMedia.isMicOn !== false
                    : false;
                  const isRemoteCamOn = peerMedia
                    ? peerMedia.isCamOn === true
                    : false;
                  return (
                    <RemoteVideo
                      key={p.socketId}
                      peerId={p.socketId}
                      peerName={p.name}
                      stream={remoteStreamObj?.stream}
                      participants={participants}
                      isRemoteMicOn={isRemoteMicOn}
                      isRemoteCamOn={isRemoteCamOn}
                    />
                  );
                })}

              {participants.filter(
                (p) =>
                  p.socketId !== socketRef.current?.id && p.name !== user?.name,
              ).length === 0 && (
                <div
                  className="video-tile waiting-tile"
                  style={{ height: "110px" }}
                >
                  <div className="waiting-overlay">
                    <p style={{ fontSize: "12px" }}>
                      Waiting for buddies to join...
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Attention Tracker Card */}
          <div
            className="attention-tracking-card card"
            style={{ marginBottom: 0, padding: "16px" }}
          >
            <h4 style={{ fontSize: "15px", marginBottom: "6px" }}>
              {" "}
              Attention Monitor
            </h4>
            {!mediaPipeReady && (
              <p
                className="attention-desc"
                style={{
                  fontSize: "11px",
                  marginBottom: "8px",
                  color: "#e53e3e",
                }}
              >
                Loading MediaPipe...
              </p>
            )}
            <div className="consent-row" style={{ marginBottom: "8px" }}>
              <label
                className="checkbox-consent-label"
                style={{ fontSize: "11px" }}
              >
                <input
                  type="checkbox"
                  checked={cameraConsent}
                  onChange={(e) => setCameraConsent(e.target.checked)}
                />
                Inactivity & tab focus tracking consent
              </label>
            </div>
            <div
              className="actions-indicators-row"
              style={{
                flexDirection: "column",
                gap: "8px",
                alignItems: "stretch",
              }}
            >
              <button
                className={`btn ${isMonitoring ? "btn-secondary text-danger" : "btn-primary"}`}
                onClick={toggleMonitoring}
                disabled={!mediaPipeReady && !isMonitoring}
                style={{ padding: "6px 12px", fontSize: "12px", width: "100%" }}
              >
                {isMonitoring
                  ? "Stop Monitoring"
                  : mediaPipeReady
                    ? "Start Attention Tracker"
                    : "Loading..."}
              </button>
              {isMonitoring && (
                <div
                  className="monitoring-status-box"
                  style={{
                    justifyContent: "space-between",
                    padding: "6px 10px",
                    fontSize: "11px",
                  }}
                >
                  <span
                    className={`status-indicator ${isDistracted ? "distracted" : "focused"}`}
                    style={{ fontSize: "10px" }}
                  >
                    {isDistracted ? "Distracted" : "Focused"}
                  </span>
                  <span className="stat-number-mono duration-label">
                    {monitoringDuration}s
                  </span>
                  <span className="stat-number-mono focus-label">
                    Focus: <strong>{focusRatio}%</strong>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Group Chat Workspace */}
      <div className="card" style={{ padding: "20px" }}>
        <div className="chat-header-row">
          <h3> Group Chat</h3>
        </div>
        <div
          className="chat-messages-box"
          ref={chatBoxRef}
          style={{ maxHeight: "200px" }}
        >
          {messages.length === 0 ? (
            <p className="empty-chat-hint">No messages yet. Say hello!</p>
          ) : (
            messages.map((msg, i) => {
              const isMe = msg.senderName === (user?.name || "Student");
              return (
                <div
                  key={i}
                  className={`chat-message-row ${isMe ? "own-message" : ""}`}
                >
                  <span className="msg-sender">
                    {isMe ? "You" : msg.senderName}
                  </span>
                  <span className="msg-content">{msg.message}</span>
                  <span className="msg-time">
                    {msg.timestamp
                      ? new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </span>
                </div>
              );
            })
          )}
        </div>
        <form
          onSubmit={sendChatMessage}
          className="chat-input-form"
          style={{ marginTop: "12px" }}
        >
          <input
            type="text"
            className="form-control"
            placeholder="Type message..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Send
          </button>
        </form>
      </div>

      <Modal
        isOpen={modalOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        onConfirm={modalConfig.onConfirm}
        onCancel={() => setModalOpen(false)}
        type={modalConfig.type}
        confirmText="OK"
      />
    </div>
  );
}

// ─── Remote Video Component ─────────────────────────────────────────────────
function RemoteVideo({ peerId, peerName: directPeerName, stream, participants, isRemoteMicOn = true, isRemoteCamOn = true }) {
  const videoRef = useRef(null);

  // Single effect: attach stream, always unmuted, always playing.
  // No dependency on isRemoteMicOn — that's the SENDER's concern, not
  // whether we play what they send us.
  useEffect(() => {
    if (!videoRef.current) return;

    if (!stream) {
      videoRef.current.srcObject = null;
      return;
    }

    videoRef.current.srcObject = stream;
    videoRef.current.muted = false;
    videoRef.current.volume = 1;

    videoRef.current.play().catch((err) => {
      console.warn("[RemoteVideo] Playback requires user interaction:", err);
    });
  }, [stream]);

  const peerName = directPeerName || participants.find((p) => p.socketId === peerId)?.name || 'Study Buddy';
  const initial = peerName.charAt(0).toUpperCase();

  return (
    <div className="video-tile remote-tile" style={{ height: '140px', width: '100%', position: 'relative', overflow: 'hidden' }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="video-element"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: stream && isRemoteCamOn ? 'block' : 'none',
        }}
      />

      {!(stream && isRemoteCamOn) && (
        <div style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: 'linear-gradient(135deg, #1a202c 0%, #2d3748 100%)', color: '#fff',
          position: 'absolute', top: 0, left: 0,
        }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#3182ce',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '22px', fontWeight: 'bold', marginBottom: '6px',
            boxShadow: '0 4px 12px rgba(49, 130, 206, 0.4)'
          }}>
            {initial}
          </div>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#e2e8f0' }}>{peerName}</span>
        </div>
      )}

      <span className="video-label" style={{ fontSize: '11px', padding: '2px 8px' }}>
        {peerName} {isRemoteMicOn ? <Mic size={12} /> : <MicOff size={12} />}
      </span>
    </div>
  );
}