const { Booking, Payment, Trip, Package, User, sequelize } = require('../models');
const ApiError = require('../utils/ApiError');
const { generateBookingRef, paginate, buildPaginationResponse } = require('../utils/helpers');
const notificationService = require('./notification.service');
const logger = require('../utils/logger');
const { Op } = require('sequelize');

class BookingService {
  async create(data, userId) {
    const t = await sequelize.transaction();
    try {
      // Get bookable item and check availability
      let bookable;
      if (data.bookable_type === 'trip') {
        bookable = await Trip.findByPk(data.bookable_id, { transaction: t, lock: true });
      } else {
        bookable = await Package.findByPk(data.bookable_id, { transaction: t, lock: true });
      }

      if (!bookable) throw ApiError.notFound(`${data.bookable_type} not found`);
      if (bookable.status !== 'published') throw ApiError.badRequest(`${data.bookable_type} is not available for booking`);

      const availableSlots = bookable.max_participants - bookable.current_participants;
      if (data.participants > availableSlots) {
        throw ApiError.badRequest(`Only ${availableSlots} slots available`);
      }

      const unitPrice = bookable.discount_price || bookable.price;
      const totalPrice = unitPrice * data.participants;

      const booking = await Booking.create({
        booking_ref: generateBookingRef(),
        user_id: userId,
        bookable_type: data.bookable_type,
        bookable_id: data.bookable_id,
        participants: data.participants,
        unit_price: unitPrice,
        total_price: totalPrice,
        currency: bookable.currency,
        notes: data.notes,
        passenger_details: data.passenger_details,
      }, { transaction: t });

      // Reserve spots (optimistic locking)
      await bookable.update({
        current_participants: bookable.current_participants + data.participants,
        version: bookable.version + 1,
      }, { transaction: t });

      await t.commit();
      return this.getById(booking.id, userId);
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getAll(query, userId = null, isAdmin = false) {
    const { page, limit, offset } = paginate(query);
    const where = {};

    if (!isAdmin && userId) where.user_id = userId;
    if (query.user_id && isAdmin) where.user_id = query.user_id;
    if (query.status) where.status = query.status;
    if (query.payment_status) where.payment_status = query.payment_status;
    if (query.bookable_type) where.bookable_type = query.bookable_type;

    if (query.from_date || query.to_date) {
      where.created_at = {};
      if (query.from_date) where.created_at[Op.gte] = query.from_date;
      if (query.to_date) where.created_at[Op.lte] = query.to_date;
    }

    const { count, rows } = await Booking.findAndCountAll({
      where,
      include: [
        { model: User, attributes: ['id', 'first_name', 'last_name', 'email', 'phone'] },
        { model: Payment, as: 'payments', attributes: ['id', 'transaction_ref', 'amount', 'status', 'payment_method'] },
      ],
      order: [[query.sort_by || 'created_at', query.sort_order || 'DESC']],
      limit,
      offset,
    });

    return buildPaginationResponse(rows, count, page, limit);
  }

  async getById(id, userId = null) {
    const where = { id };
    if (userId) where.user_id = userId;

    const booking = await Booking.findOne({
      where,
      include: [
        { model: User, attributes: ['id', 'first_name', 'last_name', 'email', 'phone'] },
        { model: Payment, as: 'payments' },
      ],
    });
    if (!booking) throw ApiError.notFound('Booking not found');
    return booking;
  }

  async updateStatus(id, data, adminId = null) {
    const booking = await Booking.findByPk(id);
    if (!booking) throw ApiError.notFound('Booking not found');

    const t = await sequelize.transaction();
    try {
      const updates = { status: data.status, version: booking.version + 1 };

      if (data.status === 'confirmed') {
        updates.confirmed_at = new Date();
      }

      if (data.status === 'cancelled') {
        updates.cancellation_reason = data.cancellation_reason;
        updates.cancelled_at = new Date();
        updates.cancelled_by = adminId;

        // Release spots
        let bookable;
        if (booking.bookable_type === 'trip') {
          bookable = await Trip.findByPk(booking.bookable_id, { transaction: t });
        } else {
          bookable = await Package.findByPk(booking.bookable_id, { transaction: t });
        }
        if (bookable) {
          await bookable.update({
            current_participants: Math.max(0, bookable.current_participants - booking.participants),
          }, { transaction: t });
        }
      }

      await booking.update(updates, { transaction: t });
      await t.commit();

      // Fire-and-forget: a notification failure must not undo a committed status change.
      let notify = null;
      if (data.status === 'confirmed') {
        notify = notificationService.notifyBookingConfirmed(booking.user_id, booking.booking_ref);
      } else if (data.status === 'cancelled') {
        notify = notificationService.notifyBookingCancelled(
          booking.user_id, booking.booking_ref, data.cancellation_reason || '-'
        );
      }
      if (notify) {
        notify.catch((err) => logger.error('Booking notification failed', { bookingId: id, err }));
      }

      return this.getById(id);
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getMyBookings(userId, query) {
    return this.getAll(query, userId, false);
  }
}

module.exports = new BookingService();
