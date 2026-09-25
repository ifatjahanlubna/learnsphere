'use strict';

const { Notification } = require('../models');

// Fetch user notifications
exports.getNotifications = async (req, res) => {
  try {
    const list = await Notification.findAll({
      where: { user_id: req.user.id },
      order: [['created_at', 'DESC']]
    });
    return res.status(200).json(list);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve notifications.' });
  }
};

// Mark notification as read
exports.markAsRead = async (req, res) => {
  const { id } = req.params;

  try {
    const item = await Notification.findByPk(id);
    if (!item) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    if (item.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized.' });
    }

    item.is_read = true;
    await item.save();

    return res.status(200).json(item);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notification status.' });
  }
};
