const router = require('express').Router();
const hotelController = require('../controllers/hotel.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { auditLog, captureOldValues } = require('../middleware/audit');
const { createHotelSchema, updateHotelSchema } = require('../validators/hotel.validator');
const { uploadSingleImage } = require('../middleware/upload');
const { Hotel } = require('../models');

router.get('/', hotelController.getAll);
router.get('/:id', hotelController.getById);

router.post('/',
  authenticate, authorize('admin', 'employee'),
  validate(createHotelSchema),
  auditLog('CREATE', 'Hotel'),
  hotelController.create
);

router.put('/:id',
  authenticate, authorize('admin', 'employee'),
  captureOldValues(Hotel),
  validate(updateHotelSchema),
  auditLog('UPDATE', 'Hotel'),
  hotelController.update
);

router.delete('/:id',
  authenticate, authorize('admin'),
  captureOldValues(Hotel),
  auditLog('DELETE', 'Hotel'),
  hotelController.delete
);

// Image management
router.post('/:id/image',
  authenticate, authorize('admin', 'employee'),
  uploadSingleImage('hotels'),
  captureOldValues(Hotel),
  auditLog('UPDATE', 'Hotel'),
  hotelController.uploadImage
);

router.delete('/:id/image',
  authenticate, authorize('admin', 'employee'),
  captureOldValues(Hotel),
  auditLog('UPDATE', 'Hotel'),
  hotelController.deleteImage
);

module.exports = router;
