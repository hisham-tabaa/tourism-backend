const router = require('express').Router();
const destinationController = require('../controllers/destination.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { destinationSchema } = require('../validators/common.validator');
const { auditLog } = require('../middleware/audit');
const { uploadSingleImage } = require('../middleware/upload');

router.get('/', destinationController.getAll);
router.get('/:id', destinationController.getById);

router.post('/',
  authenticate, authorize('admin'),
  validate(destinationSchema),
  auditLog('CREATE', 'Destination'),
  destinationController.create
);
router.put('/:id',
  authenticate, authorize('admin'),
  validate(destinationSchema),
  auditLog('UPDATE', 'Destination'),
  destinationController.update
);
router.delete('/:id',
  authenticate, authorize('admin'),
  auditLog('DELETE', 'Destination'),
  destinationController.delete
);

// Image management
router.post('/:id/image',
  authenticate, authorize('admin'),
  uploadSingleImage('destinations'),
  auditLog('UPDATE', 'Destination'),
  destinationController.uploadImage
);

router.delete('/:id/image',
  authenticate, authorize('admin'),
  auditLog('UPDATE', 'Destination'),
  destinationController.deleteImage
);

module.exports = router;
