'use strict';

const { ActivityLog } = require('../models');

// Start attention tracking session
exports.startAttention = async (req, res) => {
  return res.status(200).json({ message: 'Attention monitoring started.' });
};

// Log intermediate attention distraction events
exports.logEvents = async (req, res) => {
  return res.status(200).json({ status: 'received' });
};

// End attention tracking session, persisting focus metrics summary
exports.endAttention = async (req, res) => {
  const { durationSeconds, attentionPercentage } = req.body;

  if (durationSeconds === undefined || attentionPercentage === undefined) {
    return res.status(400).json({ error: 'durationSeconds and attentionPercentage are required.' });
  }

  try {
    const minutes = Math.round(durationSeconds / 60) || 1;

    const log = await ActivityLog.create({
      user_id: req.user.id,
      activity_type: 'attention_session',
      duration_minutes: minutes,
      metadata_json: {
        durationSeconds,
        focusRatio: attentionPercentage
      }
    });

    return res.status(201).json({ message: 'Attention telemetry saved.', log_id: log.id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to persist attention telemetry.' });
  }
};
