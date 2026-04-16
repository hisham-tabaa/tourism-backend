const { Favorite, Trip, Package, TripImage } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');

exports.toggle = async (req, res, next) => {
  try {
    const { favorable_type, favorable_id } = req.body;
    const existing = await Favorite.findOne({
      where: { user_id: req.user.id, favorable_type, favorable_id },
    });

    if (existing) {
      await existing.destroy();
      res.json({ success: true, message: 'Removed from favorites', data: { is_favorite: false } });
    } else {
      await Favorite.create({ user_id: req.user.id, favorable_type, favorable_id });
      res.json({ success: true, message: 'Added to favorites', data: { is_favorite: true } });
    }
  } catch (error) {
    next(error);
  }
};

exports.getMyFavorites = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const where = { user_id: req.user.id };
    if (req.query.type) where.favorable_type = req.query.type;

    const { count, rows } = await Favorite.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    // Enrich with item details
    const enriched = await Promise.all(rows.map(async (fav) => {
      const favJson = fav.toJSON();
      if (fav.favorable_type === 'trip') {
        favJson.item = await Trip.findByPk(fav.favorable_id, {
          attributes: ['id', 'title_ar', 'title_en', 'price', 'discount_price', 'duration_days', 'average_rating', 'slug'],
          include: [{ model: TripImage, as: 'images', where: { is_primary: true }, required: false, attributes: ['image_url'] }],
        });
      } else {
        favJson.item = await Package.findByPk(fav.favorable_id, {
          attributes: ['id', 'title_ar', 'title_en', 'price', 'discount_price', 'duration_days', 'average_rating', 'slug', 'image'],
        });
      }
      return favJson;
    }));

    res.json({ success: true, ...buildPaginationResponse(enriched, count, page, limit) });
  } catch (error) {
    next(error);
  }
};

exports.checkFavorite = async (req, res, next) => {
  try {
    const { type, id } = req.params;
    const existing = await Favorite.findOne({
      where: { user_id: req.user.id, favorable_type: type, favorable_id: id },
    });
    res.json({ success: true, data: { is_favorite: !!existing } });
  } catch (error) {
    next(error);
  }
};
