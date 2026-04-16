const router = require('express').Router();
const articleController = require('../controllers/article.controller');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { articleSchema } = require('../validators/common.validator');
const { auditLog } = require('../middleware/audit');

router.get('/', optionalAuth, articleController.getAll);
router.get('/slug/:slug', articleController.getBySlug);
router.get('/:id', articleController.getById);

router.post('/',
  authenticate, authorize('admin', 'employee'),
  validate(articleSchema),
  auditLog('CREATE', 'Article'),
  articleController.create
);
router.put('/:id',
  authenticate, authorize('admin', 'employee'),
  validate(articleSchema),
  auditLog('UPDATE', 'Article'),
  articleController.update
);
router.delete('/:id',
  authenticate, authorize('admin'),
  auditLog('DELETE', 'Article'),
  articleController.delete
);

module.exports = router;
