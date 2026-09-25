'use strict';

module.exports = (io) => {
  const sessionParticipants = new Map();
  const sessionActiveVideos = new Map();
  const sessionMediaState = new Map(); 

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    // Register user ID
    socket.on("join-user", (userId) => {
      if (userId) {
        socket.join(userId);
        socket.userId = userId;
      }
    });

    // Join study session room
    socket.on("join-session", (sessionId, userInfo) => {
      if (!sessionId) return;
      socket.join(sessionId);
      socket.sessionId = sessionId;

      if (!sessionParticipants.has(sessionId)) {
        sessionParticipants.set(sessionId, new Map());
      }
      const participants = sessionParticipants.get(sessionId);

      // Clean up stale sockets for the same user if re-joining
      const userId = socket.userId || userInfo?.userId || null;
      if (userId) {
        for (const [
          existingSocketId,
          existingParticipant,
        ] of participants.entries()) {
          if (
            existingParticipant.userId === userId &&
            existingSocketId !== socket.id
          ) {
            participants.delete(existingSocketId);
            socket
              .to(sessionId)
              .emit("webrtc:peer-left", { socketId: existingSocketId });
            socket
              .to(sessionId)
              .emit("session:user-left", { socketId: existingSocketId });
          }
        }
      }

      // Filter participants against actual active sockets in the room
      const roomSockets = io.sockets.adapter.rooms.get(sessionId);
      if (roomSockets) {
        for (const sId of participants.keys()) {
          if (!roomSockets.has(sId)) {
            participants.delete(sId);
          }
        }
      }

      const participant = {
        socketId: socket.id,
        userId,
        name: userInfo?.name || `User ${participants.size + 1}`,
      };
      participants.set(socket.id, participant);

      // Track this participant's media state, matching the client's actual
      // mic/cam-off-by-default behavior on join.
      if (!sessionMediaState.has(sessionId)) {
        sessionMediaState.set(sessionId, new Map());
      }
      const mediaStates = sessionMediaState.get(sessionId);
      mediaStates.set(socket.id, { isMicOn: false, isCamOn: false });

      console.log(
        `[Socket.IO] ${participant.name} (${socket.id}) joined session ${sessionId}. Total: ${participants.size}`,
      );

      // 1. Tell the NEW joiner who else is currently active in the room
      const existingPeerIds = [];
      const existingPeerMedia = {};
      for (const id of participants.keys()) {
        if (id !== socket.id && roomSockets && roomSockets.has(id)) {
          existingPeerIds.push(id);
          existingPeerMedia[id] = mediaStates.get(id) || { isMicOn: false, isCamOn: false };
        }
      }
      socket.emit("webrtc:existing-peers", existingPeerIds);
      socket.emit("study-session:media-state-snapshot", existingPeerMedia);

      // 2. Tell everyone else that a new peer joined
      socket.to(sessionId).emit("webrtc:new-peer", { socketId: socket.id });

      // 3. Presence updates to all room participants
      const allParticipants = Array.from(participants.values());
      socket.to(sessionId).emit("session:user-joined", participant);
      io.to(sessionId).emit("session:participants", allParticipants);

      // 4. Send currently active shared video (if any) to the joining user
      if (sessionActiveVideos.has(sessionId)) {
        const currentVideo = sessionActiveVideos.get(sessionId);
        socket.emit("study-session:sync-video", currentVideo);
      }
    });

    // ─── Shared Video Synchronization ─────────────────────────────────────────
    socket.on("study-session:sync-video", (data) => {
      if (data && data.sessionId) {
        const videoData = {
          sessionId: data.sessionId,
          url: data.url,
          title: data.title,
          subtopic: data.subtopic || "",
          senderName: data.senderName || "Peer",
          timestamp: Date.now(),
          currentTime: 0, // ADD: fresh video always starts at 0
          isPlaying: true, // ADD
          updatedAt: Date.now(), // ADD: when currentTime was last accurate
        };
        sessionActiveVideos.set(data.sessionId, videoData);
        // Broadcast video load to everyone else in the room
        socket.to(data.sessionId).emit("study-session:sync-video", videoData);
      }
    });

    // socket.on('study-session:sync-video-control', (data) => {
    //   if (data && data.sessionId) {
    //     socket.to(data.sessionId).emit('study-session:sync-video-control', data);
    //   }
    // });

    socket.on("study-session:sync-video-control", (data) => {
      if (data && data.sessionId) {
        const existing = sessionActiveVideos.get(data.sessionId);
        if (existing) {
          existing.currentTime =
            typeof data.currentTime === "number"
              ? data.currentTime
              : existing.currentTime;
          existing.isPlaying = data.action === "play";
          existing.updatedAt = Date.now();
          sessionActiveVideos.set(data.sessionId, existing);
        }
        socket
          .to(data.sessionId)
          .emit("study-session:sync-video-control", data);
      }
    });

    // ─── Periodic Playback Time Heartbeat ──────────────────────────────────────
    socket.on("study-session:sync-video-time", (data) => {
      if (data && data.sessionId) {
        const existing = sessionActiveVideos.get(data.sessionId);
        if (existing) {
          existing.currentTime = data.currentTime;
          existing.isPlaying = data.isPlaying;
          existing.updatedAt = Date.now();
          sessionActiveVideos.set(data.sessionId, existing);
        }
        socket.to(data.sessionId).emit("study-session:sync-video-time", {
          currentTime: data.currentTime,
          isPlaying: data.isPlaying,
        });
      }
    });
    // ─── WebRTC Signaling ─────────────────────────────────────────────────────
    socket.on("webrtc:signal", (data) => {
      if (data && data.targetSocketId) {
        io.to(data.targetSocketId).emit("webrtc:signal", {
          fromSocketId: socket.id,
          signal: data.signal,
        });
      }
    });

    // ─── Media State Toggle (Mic / Cam) ───────────────────────────────────────
  socket.on("study-session:media-toggle", (data) => {
      console.log('[SERVER] media-toggle received:', socket.id, data);
    if (data && data.sessionId) {
      if (socket.sessionId && sessionMediaState.has(socket.sessionId)) {
        sessionMediaState.get(socket.sessionId).set(socket.id, {
          isMicOn: data.isMicOn,
          isCamOn: data.isCamOn,
        });
      }
      socket.to(data.sessionId).emit("study-session:media-toggle", {
        socketId: socket.id,
        isMicOn: data.isMicOn,
        isCamOn: data.isCamOn,
      });
    }
  });

    // ─── Group Chat ───────────────────────────────────────────────────────────
    socket.on("study-session:chat", (data) => {
      if (data && data.sessionId) {
        socket.to(data.sessionId).emit("study-session:chat", {
          senderName: data.senderName || "Peer",
          message: data.message,
          timestamp: new Date().toISOString(),
        });
      }
    });

    // ─── Disconnect ───────────────────────────────────────────────────────────
    socket.on("disconnect", () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
      if (socket.sessionId) {
        const participants = sessionParticipants.get(socket.sessionId);
        if (participants) {
          participants.delete(socket.id);

          const mediaStates = sessionMediaState.get(socket.sessionId);
          if (mediaStates) mediaStates.delete(socket.id);

          socket.to(socket.sessionId).emit("webrtc:peer-left", { socketId: socket.id });
          socket.to(socket.sessionId).emit("session:user-left", { socketId: socket.id });

          const remaining = Array.from(participants.values());
          io.to(socket.sessionId).emit("session:participants", remaining);

          if (participants.size === 0) {
            sessionParticipants.delete(socket.sessionId);
            sessionActiveVideos.delete(socket.sessionId);
            sessionMediaState.delete(socket.sessionId); // add this
          }
        }
      }
    });
  });
};
