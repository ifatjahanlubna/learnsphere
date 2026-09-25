'use strict';

const { StudySession, StudySessionParticipant, User, ActivityLog, Notification } = require('../models');

// Create a new collaborative study session
exports.createSession = async (req, res) => {
  try {
    const { target_user_id } = req.body;

    const session = await StudySession.create({
      created_by: req.user.id,
      status: 'active',
      start_time: new Date()
    });

    // Add creator as first participant
    await StudySessionParticipant.create({
      session_id: session.id,
      user_id: req.user.id,
      joined_at: new Date()
    });

    // Log activity
    await ActivityLog.create({
      user_id: req.user.id,
      activity_type: 'study_session_joined',
      metadata_json: { session_id: session.id, role: 'creator', target_user_id }
    });

    // Send notification and real-time socket event to target buddy if provided
    if (target_user_id) {
      const notif = await Notification.create({
        user_id: target_user_id,
        type: 'study_session_invite',
        title: 'Study Session Invitation',
        message: `${req.user.name || 'A study buddy'} invited you to join a live study session!`,
        metadata_json: {
          session_id: session.id,
          inviter_id: req.user.id,
          inviter_name: req.user.name || 'Study Buddy',
        },
      });

      const io = req.app.get('io');
      if (io) {
        io.to(target_user_id).emit('notification:push', notif);
        io.to(target_user_id).emit('study-session:invite', {
          session_id: session.id,
          inviter_id: req.user.id,
          inviter_name: req.user.name || 'Study Buddy',
          notification_id: notif.id,
        });
      }
    }

    return res.status(201).json(session);
  } catch (err) {
    console.error('Failed to create study session:', err);
    return res.status(500).json({ error: 'Failed to create study session.' });
  }
};

// Join an active study session
exports.joinSession = async (req, res) => {
  const { id } = req.params;

  try {
    const session = await StudySession.findByPk(id);
    if (!session || session.status !== 'active') {
      return res.status(404).json({ error: 'Active study session not found.' });
    }

    // Check if user is already in session
    const existing = await StudySessionParticipant.findOne({
      where: { session_id: id, user_id: req.user.id }
    });

    if (!existing) {
      await StudySessionParticipant.create({
        session_id: id,
        user_id: req.user.id,
        joined_at: new Date()
      });

      // Log activity
      await ActivityLog.create({
        user_id: req.user.id,
        activity_type: 'study_session_joined',
        metadata_json: { session_id: id, role: 'participant' }
      });
    }

    return res.status(200).json({ message: 'Successfully joined session.', session_id: id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to join study session.' });
  }
};

// Leave study session
exports.leaveSession = async (req, res) => {
  const { id } = req.params;

  try {
    const participant = await StudySessionParticipant.findOne({
      where: { session_id: id, user_id: req.user.id }
    });

    if (participant) {
      // compute real elapsed minutes before destroying the record
      const joinedAt = new Date(participant.joined_at);
      const elapsedMinutes = Math.max(1, Math.round((Date.now() - joinedAt.getTime()) / 60000));
      await ActivityLog.create({
        user_id: req.user.id,
        activity_type: 'study_session_joined',
        duration_minutes: elapsedMinutes,
        metadata_json: { session_id: id, role: 'participant' }
      });
      await participant.destroy();
    }

    // Check if any participants are left
    const remainingCount = await StudySessionParticipant.count({
      where: { session_id: id }
    });

    if (remainingCount === 0) {
      const session = await StudySession.findByPk(id);
      if (session) {
        session.status = 'ended';
        session.end_time = new Date();
        await session.save();
      }
    }

    return res.status(200).json({ message: 'Successfully left session.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to leave study session.' });
  }
};

// Get session details and active participants
exports.getSessionState = async (req, res) => {
  const { id } = req.params;

  try {
    const session = await StudySession.findByPk(id, {
      include: [
        {
          model: StudySessionParticipant,
          as: 'participants',
          include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
        }
      ]
    });

    if (!session) {
      return res.status(404).json({ error: 'Study session not found.' });
    }

    return res.status(200).json(session);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch study session details.' });
  }
};
