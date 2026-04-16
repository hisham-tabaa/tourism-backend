const router = require('express').Router();
const reviewController = require('../controllers/review.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createReviewSchema, updateReviewStatusSchema } = require('../validators/review.validator');

// Public - get reviews for a trip/package
router.get('/:type/:entityId', reviewController.getByEntity);

// Customer - create review
router.post('/', authenticate, validate(createReviewSchema), reviewController.create);

// Admin routes
router.get('/', authenticate, authorize('admin', 'employee'), reviewController.getAllAdmin);
router.patch('/:id/status',
  authenticate, authorize('admin', 'employee'),
  validate(updateReviewStatusSchema),
  reviewController.updateStatus
);
router.delete('/:id', authenticate, authorize('admin'), reviewController.delete);

module.exports = router;
