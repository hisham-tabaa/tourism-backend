const router = require('express').Router();
const transportController = require('../controllers/transport.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { auditLog, captureOldValues } = require('../middleware/audit');
const { createTransportSchema, updateTransportSchema } = require('../validators/transport.validator');
const { Transport } = require('../models');

router.get('/', transportController.getAll);
router.get('/:id', transportController.getById);

router.post('/',
  authenticate, authorize('admin', 'employee'),
  validate(createTransportSchema),
  auditLog('CREATE', 'Transport'),
  transportController.create
);

router.put('/:id',
  authenticate, authorize('admin', 'employee'),
  captureOldValues(Transport),
  validate(updateTransportSchema),
  auditLog('UPDATE', 'Transport'),
  transportController.update
);

router.delete('/:id',
  authenticate, authorize('admin'),
  captureOldValues(Transport),
  auditLog('DELETE', 'Transport'),
  transportController.delete
);

module.exports = router;
