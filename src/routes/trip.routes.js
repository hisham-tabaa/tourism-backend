const router = require('express').Router();
const tripController = require('../controllers/trip.controller');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadTripImages } = require('../middleware/upload');
const { auditLog, captureOldValues } = require('../middleware/audit');
const { createTripSchema, updateTripSchema, tripQuerySchema } = require('../validators/trip.validator');
const { Trip } = require('../models');

// Public routes
router.get('/', validate(tripQuerySchema, 'query'), tripController.getAll);
router.get('/featured', tripController.getFeatured);
router.get('/slug/:slug', tripController.getBySlug);
router.get('/:id', tripController.getById);

// Admin routes
router.post('/',
  authenticate, authorize('admin', 'employee'),
  validate(createTripSchema),
  auditLog('CREATE', 'Trip'),
  tripController.create
);

router.put('/:id',
  authenticate, authorize('admin', 'employee'),
  captureOldValues(Trip),
  validate(updateTripSchema),
  auditLog('UPDATE', 'Trip'),
  tripController.update
);

router.delete('/:id',
  authenticate, authorize('admin'),
  captureOldValues(Trip),
  auditLog('DELETE', 'Trip'),
  tripController.delete
);

// Image management
router.post('/:id/images',
  authenticate, authorize('admin', 'employee'),
  uploadTripImages,
  tripController.uploadImages
);

router.delete('/:id/images/:imageId',
  authenticate, authorize('admin', 'employee'),
  tripController.deleteImage
);

module.exports = router;
