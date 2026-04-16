const { Notification } = require('../models');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const logger = require('../utils/logger');

let io = null;

class NotificationService {
  setIO(socketIO) {
    io = socketIO;
  }

  async create(data) {
    const notification = await Notification.create(data);

    // Emit via WebSocket
    if (io) {
      io.to(`user_${data.user_id}`).emit('notification', notification.toJSON());
    }

    return notification;
  }

  async getUserNotifications(userId, query) {
    const { page, limit, offset } = paginate(query);
    const { count, rows } = await Notification.findAndCountAll({
      where: { user_id: userId },
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    return buildPaginationResponse(rows, count, page, limit);
  }

  async getUnreadCount(userId) {
    return Notification.count({ where: { user_id: userId, is_read: false } });
  }

  async markAsRead(id, userId) {
    const notification = await Notification.findOne({ where: { id, user_id: userId } });
    if (!notification) return null;
    await notification.update({ is_read: true, read_at: new Date() });
    return notification;
  }

  async markAllAsRead(userId) {
    await Notification.update(
      { is_read: true, read_at: new Date() },
      { where: { user_id: userId, is_read: false } }
    );
  }

  // Helper methods for creating specific notifications
  async notifyBookingConfirmed(userId, bookingRef) {
    return this.create({
      user_id: userId,
      type: 'booking_confirmed',
      title_ar: 'تم تأكيد الحجز',
      title_en: 'Booking Confirmed',
      message_ar: `تم تأكيد حجزك رقم ${bookingRef} بنجاح`,
      message_en: `Your booking ${bookingRef} has been confirmed`,
      data: { booking_ref: bookingRef },
    });
  }

  async notifyPaymentSuccess(userId, bookingRef, amount) {
    return this.create({
      user_id: userId,
      type: 'payment_success',
      title_ar: 'تم الدفع بنجاح',
      title_en: 'Payment Successful',
      message_ar: `تم استلام دفعتك بمبلغ ${amount} للحجز ${bookingRef}`,
      message_en: `Payment of ${amount} received for booking ${bookingRef}`,
      data: { booking_ref: bookingRef, amount },
    });
  }

  async notifyPaymentFailed(userId, bookingRef) {
    return this.create({
      user_id: userId,
      type: 'payment_failed',
      title_ar: 'فشل الدفع',
      title_en: 'Payment Failed',
      message_ar: `فشلت عملية الدفع للحجز ${bookingRef}. يرجى المحاولة مرة أخرى`,
      message_en: `Payment failed for booking ${bookingRef}. Please try again`,
      data: { booking_ref: bookingRef },
    });
  }

  async notifyBookingCancelled(userId, bookingRef, reason) {
    return this.create({
      user_id: userId,
      type: 'booking_cancelled',
      title_ar: 'تم إلغاء الحجز',
      title_en: 'Booking Cancelled',
      message_ar: `تم إلغاء حجزك رقم ${bookingRef}. السبب: ${reason}`,
      message_en: `Your booking ${bookingRef} has been cancelled. Reason: ${reason}`,
      data: { booking_ref: bookingRef, reason },
    });
  }

  async notifyRefundProcessed(userId, bookingRef, amount) {
    return this.create({
      user_id: userId,
      type: 'refund_processed',
      title_ar: 'تم معالجة الاسترداد',
      title_en: 'Refund Processed',
      message_ar: `تم استرداد مبلغ ${amount} للحجز ${bookingRef}`,
      message_en: `Refund of ${amount} processed for booking ${bookingRef}`,
      data: { booking_ref: bookingRef, amount },
    });
  }
}

module.exports = new NotificationService();
