const { Review, User, Trip, Package, sequelize } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const { Op } = require('sequelize');

class ReviewService {
  async create(data, userId) {
    // Check if user already reviewed this item
    const existing = await Review.findOne({
      where: {
        user_id: userId,
        reviewable_type: data.reviewable_type,
        reviewable_id: data.reviewable_id,
      },
    });
    if (existing) throw ApiError.conflict('You have already reviewed this item');

    const review = await Review.create({ ...data, user_id: userId });
    await this._updateAverageRating(data.reviewable_type, data.reviewable_id);
    return review;
  }

  async getByEntity(type, entityId, query) {
    const { page, limit, offset } = paginate(query);
    const { count, rows } = await Review.findAndCountAll({
      where: {
        reviewable_type: type,
        reviewable_id: entityId,
        status: 'approved',
      },
      include: [
        { model: User, attributes: ['id', 'first_name', 'last_name', 'avatar'] },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    return buildPaginationResponse(rows, count, page, limit);
  }

  async getAllAdmin(query) {
    const { page, limit, offset } = paginate(query);
    const where = {};
    if (query.status) where.status = query.status;
    if (query.reviewable_type) where.reviewable_type = query.reviewable_type;

    const { count, rows } = await Review.findAndCountAll({
      where,
      include: [
        { model: User, attributes: ['id', 'first_name', 'last_name', 'email'] },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    return buildPaginationResponse(rows, count, page, limit);
  }

  async updateStatus(id, data) {
    const review = await Review.findByPk(id);
    if (!review) throw ApiError.notFound('Review not found');

    const updates = { status: data.status };
    if (data.admin_reply) {
      updates.admin_reply = data.admin_reply;
      updates.replied_at = new Date();
    }

    await review.update(updates);
    await this._updateAverageRating(review.reviewable_type, review.reviewable_id);
    return review;
  }

  async delete(id) {
    const review = await Review.findByPk(id);
    if (!review) throw ApiError.notFound('Review not found');
    const { reviewable_type, reviewable_id } = review;
    await review.destroy();
    await this._updateAverageRating(reviewable_type, reviewable_id);
  }

  async _updateAverageRating(type, entityId) {
    const result = await Review.findAll({
      where: { reviewable_type: type, reviewable_id: entityId, status: 'approved' },
      attributes: [
        [sequelize.fn('AVG', sequelize.col('rating')), 'avg'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      raw: true,
    });

    const avg = parseFloat(result[0].avg) || 0;
    const count = parseInt(result[0].count) || 0;
    const Model = type === 'trip' ? Trip : Package;
    await Model.update(
      { average_rating: avg.toFixed(2), total_reviews: count },
      { where: { id: entityId } }
    );
  }
}

module.exports = new ReviewService();
