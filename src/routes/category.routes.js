const router = require('express').Router();
const categoryController = require('../controllers/category.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { categorySchema } = require('../validators/common.validator');
const { auditLog } = require('../middleware/audit');

router.get('/', categoryController.getAll);
router.get('/:id', categoryController.getById);

router.post('/',
  authenticate, authorize('admin'),
  validate(categorySchema),
  auditLog('CREATE', 'Category'),
  categoryController.create
);
router.put('/:id',
  authenticate, authorize('admin'),
  validate(categorySchema),
  auditLog('UPDATE', 'Category'),
  categoryController.update
);
router.delete('/:id',
  authenticate, authorize('admin'),
  auditLog('DELETE', 'Category'),
  categoryController.delete
);

module.exports = router;
