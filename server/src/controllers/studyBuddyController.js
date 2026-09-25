'use strict';

const { Op } = require('sequelize');
const { User, StudyBuddyRequest, Notification, AssessmentSession } = require('../models');

// Search peer students by name or email
exports.searchPeers = async (req, res) => {
  const query = req.query.q || '';
  if (!query.trim()) {
    return res.status(200).json([]);
  }

  try {
    const peers = await User.findAll({
      where: {
        role: 'student',
        id: { [Op.ne]: req.user.id },
        [Op.or]: [
          { name: { [Op.iLike]: `%${query}%` } },
          { email: { [Op.iLike]: `%${query}%` } }
        ]
      },
      attributes: ['id', 'name', 'email'],
      limit: 10
    });
    return res.status(200).json(peers);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to search peers.' });
  }
};

// Find active peers studying the same subtopic
exports.getActivePeers = async (req, res) => {
  const { subtopic_id } = req.query;
  if (!subtopic_id) {
    return res.status(400).json({ error: 'subtopic_id query param is required.' });
  }

  try {
    // Find students who have assessed or completed work in this subtopic
    const sessions = await AssessmentSession.findAll({
      where: {
        subtopic_id,
        user_id: { [Op.ne]: req.user.id }
      },
      attributes: ['user_id'],
      group: ['user_id'],
      limit: 10
    });

    const userIds = sessions.map(s => s.user_id);
    if (userIds.length === 0) {
      return res.status(200).json([]);
    }

    const peers = await User.findAll({
      where: {
        id: { [Op.in]: userIds }
      },
      attributes: ['id', 'name', 'email']
    });

    return res.status(200).json(peers);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch active peers.' });
  }
};

// Send buddy request
exports.sendBuddyRequest = async (req, res) => {
  const { username, email, acceptor_id } = req.body;

  try {
    let targetUser = null;

    if (acceptor_id) {
      targetUser = await User.findByPk(acceptor_id);
    } else if (username) {
      targetUser = await User.findOne({ where: { name: username, role: 'student' } });
    } else if (email) {
      targetUser = await User.findOne({ where: { email: email, role: 'student' } });
    }

    if (!targetUser) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    if (targetUser.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot add yourself as a buddy.' });
    }

    // Check if relation already exists (requester -> acceptor or vice versa)
    const existingRequest = await StudyBuddyRequest.findOne({
      where: {
        [Op.or]: [
          { requester_id: req.user.id, acceptor_id: targetUser.id },
          { requester_id: targetUser.id, acceptor_id: req.user.id }
        ]
      }
    });

    if (existingRequest) {
      if (existingRequest.status === 'pending') {
        return res.status(400).json({ error: 'A pending request already exists between you two.' });
      }
      if (existingRequest.status === 'active') {
        return res.status(400).json({ error: 'You are already study buddies.' });
      }
      // If declined, we let them try again by updating it to pending
      existingRequest.status = 'pending';
      existingRequest.requester_id = req.user.id;
      existingRequest.acceptor_id = targetUser.id;
      await existingRequest.save();

      // Create Notification
      const notification = await Notification.create({
        user_id: targetUser.id,
        type: 'study_buddy_request',
        title: 'New Study Buddy Request',
        message: `${req.user.name} sent you a study buddy request.`,
        metadata_json: {
          request_id: existingRequest.id,
          requester_id: req.user.id,
          requester_name: req.user.name,
          requester_email: req.user.email
        }
      });

      // Emit Socket IO
      const io = req.app.get('io');
      if (io) {
        io.to(targetUser.id).emit('notification:push', notification);
      }

      return res.status(201).json(existingRequest);
    }

    const newRequest = await StudyBuddyRequest.create({
      requester_id: req.user.id,
      acceptor_id: targetUser.id,
      status: 'pending'
    });

    // Create Notification
    const notification = await Notification.create({
      user_id: targetUser.id,
      type: 'study_buddy_request',
      title: 'New Study Buddy Request',
      message: `${req.user.name} sent you a study buddy request.`,
      metadata_json: {
        request_id: newRequest.id,
        requester_id: req.user.id,
        requester_name: req.user.name,
        requester_email: req.user.email
      }
    });

    // Emit Socket IO
    const io = req.app.get('io');
    if (io) {
      io.to(targetUser.id).emit('notification:push', notification);
    }

    return res.status(201).json(newRequest);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to send buddy request.' });
  }
};

// View incoming pending requests
exports.getPendingRequests = async (req, res) => {
  try {
    const pending = await StudyBuddyRequest.findAll({
      where: { acceptor_id: req.user.id, status: 'pending' },
      include: [
        { model: User, as: 'requester', attributes: ['id', 'name', 'email'] }
      ]
    });
    return res.status(200).json(pending);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve pending requests.' });
  }
};

// Accept buddy request
exports.acceptBuddyRequest = async (req, res) => {
  const { id } = req.params;

  try {
    const request = await StudyBuddyRequest.findByPk(id);
    if (!request) {
      return res.status(404).json({ error: 'Buddy request not found.' });
    }

    if (request.acceptor_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to accept this request.' });
    }

    request.status = 'active';
    await request.save();

    // Create Notification for the requester
    const notification = await Notification.create({
      user_id: request.requester_id,
      type: 'study_buddy_accepted',
      title: 'Buddy Request Accepted',
      message: `${req.user.name} accepted your study buddy request!`,
      metadata_json: {
        request_id: request.id,
        buddy_id: req.user.id,
        buddy_name: req.user.name,
        buddy_email: req.user.email
      }
    });

    // Emit Socket IO to requester
    const io = req.app.get('io');
    if (io) {
      io.to(request.requester_id).emit('notification:push', notification);
    }

    return res.status(200).json(request);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to accept buddy request.' });
  }
};

// Decline buddy request
exports.declineBuddyRequest = async (req, res) => {
  const { id } = req.params;

  try {
    const request = await StudyBuddyRequest.findByPk(id);
    if (!request) {
      return res.status(404).json({ error: 'Buddy request not found.' });
    }

    if (request.acceptor_id !== req.user.id && request.requester_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized to manage this request.' });
    }

    // Delete relation entirely
    await request.destroy();
    return res.status(200).json({ message: 'Buddy request declined and removed.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to decline buddy request.' });
  }
};

// Get all active buddies for the logged-in student
exports.getActiveBuddies = async (req, res) => {
  try {
    const relations = await StudyBuddyRequest.findAll({
      where: {
        status: 'active',
        [Op.or]: [
          { requester_id: req.user.id },
          { acceptor_id: req.user.id }
        ]
      },
      include: [
        { model: User, as: 'requester', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'acceptor', attributes: ['id', 'name', 'email'] }
      ]
    });

    // Extract other user from each relationship
    const buddies = relations.map(rel => {
      if (rel.requester_id === req.user.id) {
        return rel.acceptor;
      }
      return rel.requester;
    });

    return res.status(200).json(buddies);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve buddies list.' });
  }
};

// Remove an active study buddy
exports.removeBuddy = async (req, res) => {
  const { buddyId } = req.params;

  try {
    const relation = await StudyBuddyRequest.findOne({
      where: {
        status: 'active',
        [Op.or]: [
          { requester_id: req.user.id, acceptor_id: buddyId },
          { requester_id: buddyId, acceptor_id: req.user.id }
        ]
      }
    });

    if (!relation) {
      return res.status(404).json({ error: 'Study buddy relationship not found.' });
    }

    await relation.destroy();
    return res.status(200).json({ message: 'Study buddy removed successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to remove study buddy.' });
  }
};
