const router = require('express').Router();
const favoriteController = require('../controllers/favorite.controller');
const { authenticate } = require('../middleware/auth');

router.post('/toggle', authenticate, favoriteController.toggle);
router.get('/my', authenticate, favoriteController.getMyFavorites);
router.get('/check/:type/:id', authenticate, favoriteController.checkFavorite);

module.exports = router;
