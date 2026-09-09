const paymentService = require('../services/payment.service');
const logger = require('../utils/logger');

exports.initiate = async (req, res, next) => {
  try {
    const result = await paymentService.initiatePayment(req.params.bookingId, req.user.id, req.ip);
    res.json({
      success: true,
      message: 'Payment initiated',
      data: {
        payment_id: result.payment.id,
        transaction_ref: result.payment.transaction_ref,
        merchant_kit_url: result.merchantKitUrl,
        form_data: result.formData,
      },
    });
  } catch (error) {
    next(error);
  }
};

// SamaPay's Merchant Kit expects {"responseCode":"OK"} on success and
// {"responseCode":"KO"} when we could not process the notification (spec 3.7).
// It retries until acknowledged, so this handler never falls through to the
// generic error middleware — that would answer with a shape the gateway
// cannot read and trigger endless retries.
exports.callback = async (req, res) => {
  const callbackIp = req.ip || req.connection?.remoteAddress;
  try {
    const result = await paymentService.handleCallback(req.body, callbackIp);
    res.json(result);
  } catch (error) {
    logger.error('SamaPay callback rejected', {
      message: error.message,
      statusCode: error.statusCode,
      idTransaction: req.body?.idTransaction,
      callbackIp,
    });
    res.status(error.statusCode === 403 ? 403 : 200).json({ responseCode: 'KO' });
  }
};

exports.getStatus = async (req, res, next) => {
  try {
    const payment = await paymentService.getByTransactionRef(req.params.transactionRef, req.user);
    res.json({ success: true, data: payment });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const result = await paymentService.getAll(req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

exports.processRefund = async (req, res, next) => {
  try {
    const payment = await paymentService.processRefund(req.params.id, req.body, req.user.id);
    res.json({ success: true, message: 'Refund processed', data: payment });
  } catch (error) {
    next(error);
  }
};
