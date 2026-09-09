const { Payment, Booking, User, sequelize } = require('../models');
const { Op } = require('sequelize');
const ApiError = require('../utils/ApiError');
const { generateTransactionRef, paginate, buildPaginationResponse } = require('../utils/helpers');
const { formatSamaPayDate, formatAmount, normalizeBuyerIp } = require('../utils/samapay');
const notificationService = require('./notification.service');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class PaymentService {
  // Initiate payment - prepare the Merchant Kit form for the browser to POST
  async initiatePayment(bookingId, userId, clientIp = '') {
    const booking = await Booking.findOne({
      where: { id: bookingId, user_id: userId },
      include: [{ model: User }],
    });
    if (!booking) throw ApiError.notFound('Booking not found');
    if (booking.payment_status === 'paid') throw ApiError.badRequest('Booking already paid');
    if (booking.status === 'cancelled') throw ApiError.badRequest('Booking is cancelled');

    const transactionRef = generateTransactionRef();
    const idempotencyKey = uuidv4();

    const payment = await Payment.create({
      booking_id: booking.id,
      user_id: userId,
      transaction_ref: transactionRef,
      idempotency_key: idempotencyKey,
      amount: booking.total_price,
      currency: booking.currency,
      payment_method: 'samapay',
      status: 'initiated',
      metadata: {
        booking_ref: booking.booking_ref,
        user_email: booking.User?.email,
        user_phone: booking.User?.phone,
      },
    });

    await booking.update({ payment_status: 'pending' });

    const now = formatSamaPayDate(new Date());

    // Field names, order and constants come from SamaPay's own
    // "Merchant Integration" Postman collection (Merchant Kit buyForm).
    const samaPayData = {
      pspId: process.env.SAMAPAY_PSP_ID,
      mpiId: process.env.SAMAPAY_MPI_ID,
      cardAcceptor: process.env.SAMAPAY_CARD_ACCEPTOR,
      merchantKitId: process.env.SAMAPAY_MERCHANT_KIT_ID,
      mcc: process.env.SAMAPAY_MCC,
      authenticationToken: process.env.SAMAPAY_AUTH_TOKEN,
      currency: booking.currency,
      language: booking.User?.preferred_language || 'ar',
      countryCode: 'SYP',
      transactionTypeIndicator: 'SS',
      callBackUrl: process.env.SAMAPAY_CALLBACK_URL,
      redirectBackUrl: `${process.env.SAMAPAY_REDIRECT_URL}?ref=${transactionRef}`,
      transactionReference: transactionRef,
      dateTimeBuyer: now,
      dateTimeSIC: now,
      transactionAmount: formatAmount(booking.total_price),
      cardHolderPhoneNumber: booking.User?.phone || '',
      cardHolderIPAddress: normalizeBuyerIp(clientIp),
      cardHolderMailAddress: booking.User?.email || '',
    };

    return {
      payment,
      merchantKitUrl: process.env.SAMAPAY_MERCHANT_KIT_URL,
      formData: samaPayData,
    };
  }

  // Handle SamaPay callback
  async handleCallback(callbackData, callbackIp) {
    const { idTransaction, transactionStat } = callbackData;

    logger.info('SamaPay callback received', { idTransaction, transactionStat, callbackIp });

    // Verify IP if configured
    const allowedIps = process.env.SAMAPAY_ALLOWED_IPS;
    if (allowedIps && allowedIps.length > 0) {
      const ips = allowedIps.split(',').map((ip) => ip.trim());
      if (!ips.includes(callbackIp)) {
        logger.warn('SamaPay callback from unauthorized IP', { callbackIp });
        throw ApiError.forbidden('Unauthorized callback source');
      }
    }

    // Find payment by transaction reference
    const payment = await Payment.findOne({
      where: { transaction_ref: idTransaction },
    });

    if (!payment) {
      logger.error('Payment not found for callback', { idTransaction });
      throw ApiError.notFound('Payment not found');
    }

    // Idempotency check - already processed. SamaPay retries until it gets an
    // acknowledgement, so a duplicate must still answer OK.
    if (payment.status === 'success' || payment.status === 'failed') {
      logger.info('Duplicate callback ignored', { idTransaction, existingStatus: payment.status });
      return { responseCode: 'OK', message: 'Already processed' };
    }

    // Anything other than S/F is not a result we can act on (spec 3.7 → KO).
    if (transactionStat !== 'S' && transactionStat !== 'F') {
      logger.warn('Unknown transactionStat in callback', { idTransaction, transactionStat });
      throw ApiError.badRequest('Unknown transaction status');
    }

    const t = await sequelize.transaction();
    try {
      const newStatus = transactionStat === 'S' ? 'success' : 'failed';

      await payment.update({
        status: newStatus,
        samapay_transaction_id: idTransaction,
        samapay_status: transactionStat,
        callback_received_at: new Date(),
        callback_ip: callbackIp,
        callback_raw: callbackData,
      }, { transaction: t });

      // Update booking payment status
      const booking = await Booking.findByPk(payment.booking_id, { transaction: t });
      if (booking) {
        if (newStatus === 'success') {
          await booking.update({
            payment_status: 'paid',
            status: 'confirmed',
            confirmed_at: new Date(),
          }, { transaction: t });
        } else {
          await booking.update({ payment_status: 'failed' }, { transaction: t });
        }
      }

      await t.commit();

      // Fire-and-forget: a notification failure must never fail the gateway callback.
      if (booking) {
        const notify = newStatus === 'success'
          ? notificationService.notifyPaymentSuccess(booking.user_id, booking.booking_ref, payment.amount)
          : notificationService.notifyPaymentFailed(booking.user_id, booking.booking_ref);
        notify.catch((err) => logger.error('Payment notification failed', { transactionRef: idTransaction, err }));
      }

      return { responseCode: 'OK', message: `Payment ${newStatus}` };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  // Get payment status by transaction ref. Customers only see their own payments;
  // a foreign ref returns 404 so existence is not leaked.
  async getByTransactionRef(transactionRef, requester) {
    const payment = await Payment.findOne({
      where: { transaction_ref: transactionRef },
      include: [{ model: Booking }],
    });
    if (!payment) throw ApiError.notFound('Payment not found');
    if (requester?.role === 'customer' && payment.user_id !== requester.id) {
      throw ApiError.notFound('Payment not found');
    }
    return payment;
  }

  // Get all payments (admin)
  async getAll(query) {
    const { page, limit, offset } = paginate(query);
    const where = {};

    if (query.status) where.status = query.status;
    if (query.user_id) where.user_id = query.user_id;
    if (query.payment_method) where.payment_method = query.payment_method;

    const { count, rows } = await Payment.findAndCountAll({
      where,
      include: [
        { model: Booking, attributes: ['id', 'booking_ref', 'bookable_type', 'bookable_id'] },
        { model: User, attributes: ['id', 'first_name', 'last_name', 'email'] },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    return buildPaginationResponse(rows, count, page, limit);
  }

  // Process refund (admin)
  async processRefund(paymentId, data, adminId) {
    const payment = await Payment.findByPk(paymentId, {
      include: [{ model: Booking }],
    });
    if (!payment) throw ApiError.notFound('Payment not found');
    if (payment.status !== 'success') throw ApiError.badRequest('Can only refund successful payments');

    const t = await sequelize.transaction();
    try {
      await payment.update({
        status: 'refunded',
        refund_amount: data.amount || payment.amount,
        refund_reason: data.reason,
        refunded_at: new Date(),
        refunded_by: adminId,
      }, { transaction: t });

      if (payment.Booking) {
        await payment.Booking.update({
          status: 'refunded',
          payment_status: 'refunded',
        }, { transaction: t });
      }

      await t.commit();

      // Fire-and-forget, like the callback: the refund itself is already committed.
      if (payment.Booking) {
        notificationService
          .notifyRefundProcessed(payment.user_id, payment.Booking.booking_ref, payment.refund_amount)
          .catch((err) => logger.error('Refund notification failed', { paymentId, err }));
      }

      return payment.reload();
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  // Check for timed-out payments (scheduled job)
  async checkTimeouts() {
    const timeoutThreshold = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes

    const timedOut = await Payment.findAll({
      where: {
        status: 'initiated',
        created_at: { [Op.lt]: timeoutThreshold },
      },
    });

    for (const payment of timedOut) {
      await payment.update({ status: 'timeout' });
      await Booking.update(
        { payment_status: 'failed' },
        { where: { id: payment.booking_id } }
      );
      logger.warn('Payment timed out', { transactionRef: payment.transaction_ref });
    }

    return timedOut.length;
  }
}

module.exports = new PaymentService();
