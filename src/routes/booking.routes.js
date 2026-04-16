const router = require('express').Router();
const bookingController = require('../controllers/booking.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { auditLog } = require('../middleware/audit');
const { createBookingSchema, updateBookingStatusSchema, bookingQuerySchema } = require('../validators/booking.validator');

// Customer routes
router.post('/',
  authenticate,
  validate(createBookingSchema),
  bookingController.create
);

router.get('/my',
  authenticate,
  validate(bookingQuerySchema, 'query'),
  bookingController.getMyBookings
);

router.get('/:id', authenticate, bookingController.getById);

// Admin routes
router.get('/',
  authenticate, authorize('admin', 'employee'),
  validate(bookingQuerySchema, 'query'),
  bookingController.getAll
);

router.patch('/:id/status',
  authenticate, authorize('admin', 'employee'),
  validate(updateBookingStatusSchema),
  auditLog('UPDATE_STATUS', 'Booking'),
  bookingController.updateStatus
);

module.exports = router;
