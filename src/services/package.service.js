const slugify = require('slugify');
const { Package, PackageTrip, PackageHotel, PackageTransport, Trip, Hotel, Transport, TripImage, User, sequelize } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const { Op } = require('sequelize');

class PackageService {
  async create(data, userId) {
    const t = await sequelize.transaction();
    try {
      const slug = slugify(data.title_en, { lower: true, strict: true }) + '-' + Date.now();
      const pkg = await Package.create(
        { ...data, slug, created_by: userId },
        { transaction: t }
      );

      if (data.trip_ids?.length > 0) {
        const tripLinks = data.trip_ids.map((tripId, i) => ({
          package_id: pkg.id,
          trip_id: tripId,
          sort_order: i,
        }));
        await PackageTrip.bulkCreate(tripLinks, { transaction: t });
      }

      if (data.hotel_ids?.length > 0) {
        const hotelLinks = data.hotel_ids.map((h) => ({
          package_id: pkg.id,
          hotel_id: h.hotel_id,
          nights: h.nights || 1,
          check_in_date: h.check_in_date,
          check_out_date: h.check_out_date,
        }));
        await PackageHotel.bulkCreate(hotelLinks, { transaction: t });
      }

      if (data.transport_ids?.length > 0) {
        const transportLinks = data.transport_ids.map((tr) => ({
          package_id: pkg.id,
          transport_id: tr.transport_id,
          route_ar: tr.route_ar,
          route_en: tr.route_en,
        }));
        await PackageTransport.bulkCreate(transportLinks, { transaction: t });
      }

      await t.commit();
      return this.getById(pkg.id);
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getAll(query) {
    const { page, limit, offset } = paginate(query);
    const where = {};

    if (query.status) where.status = query.status;
    if (query.is_featured !== undefined) where.is_featured = query.is_featured;
    if (query.search) {
      where[Op.or] = [
        { title_ar: { [Op.like]: `%${query.search}%` } },
        { title_en: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const { count, rows } = await Package.findAndCountAll({
      where,
      include: [
        { model: Trip, as: 'trips', through: { attributes: ['sort_order'] }, include: [{ model: TripImage, as: 'images', where: { is_primary: true }, required: false }] },
        { model: Hotel, as: 'hotels', through: { attributes: ['nights', 'check_in_date', 'check_out_date'] } },
        { model: Transport, as: 'transports', through: { attributes: ['route_ar', 'route_en'] } },
      ],
      order: [[query.sort_by || 'created_at', query.sort_order || 'DESC']],
      limit,
      offset,
      distinct: true,
    });

    return buildPaginationResponse(rows, count, page, limit);
  }

  async getById(id) {
    const pkg = await Package.findByPk(id, {
      include: [
        { model: Trip, as: 'trips', through: { attributes: ['sort_order'] }, include: [{ model: TripImage, as: 'images' }] },
        { model: Hotel, as: 'hotels', through: { attributes: ['nights', 'check_in_date', 'check_out_date'] } },
        { model: Transport, as: 'transports', through: { attributes: ['route_ar', 'route_en'] } },
        { model: User, as: 'creator', attributes: ['id', 'first_name', 'last_name'] },
      ],
    });
    if (!pkg) throw ApiError.notFound('Package not found');
    return pkg;
  }

  async update(id, data) {
    const pkg = await Package.findByPk(id);
    if (!pkg) throw ApiError.notFound('Package not found');

    const t = await sequelize.transaction();
    try {
      if (data.title_en && data.title_en !== pkg.title_en) {
        data.slug = slugify(data.title_en, { lower: true, strict: true }) + '-' + Date.now();
      }
      data.version = pkg.version + 1;
      await pkg.update(data, { transaction: t });

      if (data.trip_ids) {
        await PackageTrip.destroy({ where: { package_id: id }, transaction: t });
        const tripLinks = data.trip_ids.map((tripId, i) => ({ package_id: id, trip_id: tripId, sort_order: i }));
        await PackageTrip.bulkCreate(tripLinks, { transaction: t });
      }

      if (data.hotel_ids) {
        await PackageHotel.destroy({ where: { package_id: id }, transaction: t });
        const hotelLinks = data.hotel_ids.map((h) => ({ package_id: id, hotel_id: h.hotel_id, nights: h.nights || 1, check_in_date: h.check_in_date, check_out_date: h.check_out_date }));
        await PackageHotel.bulkCreate(hotelLinks, { transaction: t });
      }

      if (data.transport_ids) {
        await PackageTransport.destroy({ where: { package_id: id }, transaction: t });
        const transportLinks = data.transport_ids.map((tr) => ({ package_id: id, transport_id: tr.transport_id, route_ar: tr.route_ar, route_en: tr.route_en }));
        await PackageTransport.bulkCreate(transportLinks, { transaction: t });
      }

      await t.commit();
      return this.getById(id);
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async delete(id) {
    const pkg = await Package.findByPk(id);
    if (!pkg) throw ApiError.notFound('Package not found');
    await pkg.destroy();
  }
}

module.exports = new PackageService();
