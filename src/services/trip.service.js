const { Op } = require('sequelize');
const slugify = require('slugify');
const { Trip, TripImage, TripProgram, Category, Destination, User, Review, sequelize } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');

class TripService {
  async create(data, userId) {
    const t = await sequelize.transaction();
    try {
      const slug = slugify(data.title_en, { lower: true, strict: true }) + '-' + Date.now();
      const trip = await Trip.create(
        { ...data, slug, created_by: userId },
        { transaction: t }
      );

      if (data.programs && data.programs.length > 0) {
        const programs = data.programs.map((p) => ({ ...p, trip_id: trip.id }));
        await TripProgram.bulkCreate(programs, { transaction: t });
      }

      await t.commit();
      return this.getById(trip.id);
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getAll(query) {
    const { page, limit, offset } = paginate(query);
    const where = {};
    const order = [[query.sort_by || 'created_at', query.sort_order || 'DESC']];

    if (query.status) where.status = query.status;
    if (query.category_id) where.category_id = query.category_id;
    if (query.destination_id) where.destination_id = query.destination_id;
    if (query.is_featured !== undefined) where.is_featured = query.is_featured;

    if (query.search) {
      where[Op.or] = [
        { title_ar: { [Op.like]: `%${query.search}%` } },
        { title_en: { [Op.like]: `%${query.search}%` } },
        { description_ar: { [Op.like]: `%${query.search}%` } },
        { description_en: { [Op.like]: `%${query.search}%` } },
      ];
    }

    if (query.min_price || query.max_price) {
      where.price = {};
      if (query.min_price) where.price[Op.gte] = query.min_price;
      if (query.max_price) where.price[Op.lte] = query.max_price;
    }

    if (query.duration_min || query.duration_max) {
      where.duration_days = {};
      if (query.duration_min) where.duration_days[Op.gte] = query.duration_min;
      if (query.duration_max) where.duration_days[Op.lte] = query.duration_max;
    }

    if (query.start_date) where.start_date = { [Op.gte]: query.start_date };
    if (query.end_date) where.end_date = { [Op.lte]: query.end_date };
    if (query.rating_min) where.average_rating = { [Op.gte]: query.rating_min };

    const { count, rows } = await Trip.findAndCountAll({
      where,
      include: [
        { model: Category, attributes: ['id', 'name_ar', 'name_en'] },
        { model: Destination, attributes: ['id', 'name_ar', 'name_en'] },
        { model: TripImage, as: 'images', attributes: ['id', 'image_url', 'is_primary', 'sort_order'] },
      ],
      order,
      limit,
      offset,
      distinct: true,
    });

    return buildPaginationResponse(rows, count, page, limit);
  }

  async getById(id) {
    const trip = await Trip.findByPk(id, {
      include: [
        { model: Category, attributes: ['id', 'name_ar', 'name_en'] },
        { model: Destination, attributes: ['id', 'name_ar', 'name_en'] },
        { model: TripImage, as: 'images', attributes: ['id', 'image_url', 'alt_text_ar', 'alt_text_en', 'is_primary', 'sort_order'] },
        { model: TripProgram, as: 'programs', attributes: ['id', 'day_number', 'title_ar', 'title_en', 'description_ar', 'description_en', 'meals_included'] },
        { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name'] },
      ],
    });
    if (!trip) throw ApiError.notFound('Trip not found');
    return trip;
  }

  async getBySlug(slug) {
    const trip = await Trip.findOne({
      where: { slug },
      include: [
        { model: Category, attributes: ['id', 'name_ar', 'name_en'] },
        { model: Destination, attributes: ['id', 'name_ar', 'name_en'] },
        { model: TripImage, as: 'images' },
        { model: TripProgram, as: 'programs' },
        { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name'] },
      ],
    });
    if (!trip) throw ApiError.notFound('Trip not found');
    return trip;
  }

  async update(id, data) {
    const trip = await Trip.findByPk(id);
    if (!trip) throw ApiError.notFound('Trip not found');

    const t = await sequelize.transaction();
    try {
      if (data.title_en && data.title_en !== trip.title_en) {
        data.slug = slugify(data.title_en, { lower: true, strict: true }) + '-' + Date.now();
      }
      data.version = trip.version + 1;
      await trip.update(data, { transaction: t });

      if (data.programs) {
        await TripProgram.destroy({ where: { trip_id: id }, transaction: t });
        const programs = data.programs.map((p) => ({ ...p, trip_id: id }));
        await TripProgram.bulkCreate(programs, { transaction: t });
      }

      await t.commit();
      return this.getById(id);
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async delete(id) {
    const trip = await Trip.findByPk(id);
    if (!trip) throw ApiError.notFound('Trip not found');
    await trip.destroy();
  }

  async addImages(tripId, files) {
    const trip = await Trip.findByPk(tripId);
    if (!trip) throw ApiError.notFound('Trip not found');

    const existingCount = await TripImage.count({ where: { trip_id: tripId } });
    const images = files.map((file, i) => ({
      trip_id: tripId,
      image_url: `/uploads/trips/${file.filename}`,
      is_primary: existingCount === 0 && i === 0,
      sort_order: existingCount + i,
    }));

    return TripImage.bulkCreate(images);
  }

  async deleteImage(tripId, imageId) {
    const image = await TripImage.findOne({ where: { id: imageId, trip_id: tripId } });
    if (!image) throw ApiError.notFound('Image not found');
    await image.destroy();
  }

  async getFeatured(limit = 6) {
    return Trip.findAll({
      where: { status: 'published', is_featured: true },
      include: [
        { model: TripImage, as: 'images', where: { is_primary: true }, required: false },
        { model: Destination, attributes: ['id', 'name_ar', 'name_en'] },
      ],
      order: [['created_at', 'DESC']],
      limit,
    });
  }
}

module.exports = new TripService();
