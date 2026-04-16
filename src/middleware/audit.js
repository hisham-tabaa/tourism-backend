const { AuditLog } = require('../models');
const logger = require('../utils/logger');

const auditLog = (action, entity) => {
  return async (req, res, next) => {
    // Store original json to capture after response
    const originalJson = res.json.bind(res);
    res.json = function (data) {
      // Only log successful mutations
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const entityId = req.params.id || data?.data?.id;
        AuditLog.create({
          user_id: req.user?.id || null,
          action,
          entity,
          entity_id: entityId || null,
          old_values: req._auditOldValues || null,
          new_values: req.body || null,
          ip_address: req.ip,
          user_agent: req.get('User-Agent')?.substring(0, 500),
        }).catch((err) => logger.error('Audit log error:', err));
      }
      return originalJson(data);
    };
    next();
  };
};

// Helper to capture old values before update/delete
const captureOldValues = (model) => {
  return async (req, res, next) => {
    try {
      if (req.params.id) {
        const record = await model.findByPk(req.params.id);
        if (record) {
          req._auditOldValues = record.toJSON();
        }
      }
    } catch (_) {
      // non-critical
    }
    next();
  };
};

module.exports = { auditLog, captureOldValues };
