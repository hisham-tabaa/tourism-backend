const router = require('express').Router();
const packageController = require('../controllers/package.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { auditLog, captureOldValues } = require('../middleware/audit');
const { createPackageSchema, updatePackageSchema } = require('../validators/package.validator');
const { Package } = require('../models');

router.get('/', packageController.getAll);
router.get('/:id', packageController.getById);

router.post('/',
  authenticate, authorize('admin', 'employee'),
  validate(createPackageSchema),
  auditLog('CREATE', 'Package'),
  packageController.create
);

router.put('/:id',
  authenticate, authorize('admin', 'employee'),
  captureOldValues(Package),
  validate(updatePackageSchema),
  auditLog('UPDATE', 'Package'),
  packageController.update
);

router.delete('/:id',
  authenticate, authorize('admin'),
  captureOldValues(Package),
  auditLog('DELETE', 'Package'),
  packageController.delete
);

module.exports = router;
