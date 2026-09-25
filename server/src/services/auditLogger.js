'use strict';

const { ActivityLog } = require('../models');

/**
 * Service utility to asynchronously write audit logs to the activity_logs table.
 * Does not block primary request context on error.
 */
class AuditLogger {
  /**
   * Log an activity
   * @param {string} userId - UUID of the user triggering the action (can be null for anonymous auth actions)
   * @param {string} activityType - Type label (e.g. 'auth_login', 'auth_login_failed', 'assessment_submit')
   * @param {number|null} durationMinutes - Optional duration of the activity in minutes
   * @param {object} metadataJson - Any additional payload context metadata
   */
  static async log(userId, activityType, durationMinutes = null, metadataJson = {}) {
    try {
      const log = await ActivityLog.create({
        user_id: userId,
        activity_type: activityType,
        duration_minutes: durationMinutes,
        metadata_json: metadataJson
      });
      return log;
    } catch (err) {
      console.error(`[AUDIT LOGGER FAILURE] Failed to write log for activity "${activityType}":`, err.message);
      return null;
    }
  }
}

module.exports = AuditLogger;
