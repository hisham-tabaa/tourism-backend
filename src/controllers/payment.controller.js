const paymentService = require('../services/payment.service');

exports.initiate = async (req, res, next) => {
  try {
    const result = await paymentService.initiatePayment(req.params.bookingId, req.user.id);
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

exports.callback = async (req, res, next) => {
  try {
    const callbackIp = req.ip || req.connection.remoteAddress;
    const result = await paymentService.handleCallback(req.body, callbackIp);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

exports.getStatus = async (req, res, next) => {
  try {
    const payment = await paymentService.getByTransactionRef(req.params.transactionRef);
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
