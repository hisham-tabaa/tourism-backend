const router = require('express').Router();
const adminController = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { userManagementSchema } = require('../validators/common.validator');
const { auditLog } = require('../middleware/audit');

// All admin routes require admin or employee role
router.use(authenticate, authorize('admin', 'employee'));

// Dashboard
router.get('/dashboard', adminController.getDashboardStats);

// User Management
router.get('/users', adminController.getUsers);
router.get('/users/:id', adminController.getUserById);
router.put('/users/:id',
  authorize('admin'),
  validate(userManagementSchema),
  auditLog('UPDATE', 'User'),
  adminController.updateUser
);
router.patch('/users/:id/toggle-status',
  authorize('admin'),
  auditLog('TOGGLE_STATUS', 'User'),
  adminController.toggleUserStatus
);

// Audit Logs
router.get('/audit-logs', authorize('admin'), adminController.getAuditLogs);

// Reports
router.get('/reports/revenue', adminController.getRevenueReport);
router.get('/reports/bookings', adminController.getBookingReport);

// CRM
router.get('/crm/customers/:id', adminController.getCustomerDetails);

module.exports = router;
