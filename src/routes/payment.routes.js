const router = require('express').Router();
const paymentController = require('../controllers/payment.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { auditLog } = require('../middleware/audit');

// Customer - initiate payment
router.post('/initiate/:bookingId', authenticate, paymentController.initiate);

// SamaPay callback (no auth - verified by IP)
router.post('/samapay/callback', paymentController.callback);

// Check payment status
router.get('/status/:transactionRef', authenticate, paymentController.getStatus);

// Admin routes
router.get('/', authenticate, authorize('admin', 'employee'), paymentController.getAll);
router.post('/:id/refund',
  authenticate, authorize('admin'),
  auditLog('REFUND', 'Payment'),
  paymentController.processRefund
);

module.exports = router;
