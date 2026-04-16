const { User, Booking, Payment, Trip, Package, Review, AuditLog, sequelize } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const { Op } = require('sequelize');

// ── Dashboard Stats ──
exports.getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalCustomers,
      totalBookings,
      pendingBookings,
      totalTrips,
      totalPackages,
      pendingReviews,
    ] = await Promise.all([
      User.count({ where: { role: 'customer' } }),
      Booking.count(),
      Booking.count({ where: { status: 'pending' } }),
      Trip.count(),
      Package.count(),
      Review.count({ where: { status: 'pending' } }),
    ]);

    const totalRevenue = await Payment.sum('amount', { where: { status: 'success' } }) || 0;

    // Monthly revenue for last 12 months
    const monthlyRevenue = await Payment.findAll({
      where: {
        status: 'success',
        created_at: { [Op.gte]: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
      },
      attributes: [
        [sequelize.fn('YEAR', sequelize.col('created_at')), 'year'],
        [sequelize.fn('MONTH', sequelize.col('created_at')), 'month'],
        [sequelize.fn('SUM', sequelize.col('amount')), 'revenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: [
        sequelize.fn('YEAR', sequelize.col('created_at')),
        sequelize.fn('MONTH', sequelize.col('created_at')),
      ],
      order: [[sequelize.fn('YEAR', sequelize.col('created_at')), 'ASC'], [sequelize.fn('MONTH', sequelize.col('created_at')), 'ASC']],
      raw: true,
    });

    // Recent bookings
    const recentBookings = await Booking.findAll({
      include: [{ model: User, attributes: ['id', 'first_name', 'last_name', 'email'] }],
      order: [['created_at', 'DESC']],
      limit: 10,
    });

    // Top trips by bookings
    const topTrips = await Trip.findAll({
      where: { status: 'published' },
      order: [['total_bookings', 'DESC']],
      limit: 5,
      attributes: ['id', 'title_ar', 'title_en', 'total_bookings', 'average_rating', 'price'],
    });

    res.json({
      success: true,
      data: {
        stats: {
          total_customers: totalCustomers,
          total_bookings: totalBookings,
          pending_bookings: pendingBookings,
          total_revenue: totalRevenue,
          total_trips: totalTrips,
          total_packages: totalPackages,
          pending_reviews: pendingReviews,
        },
        monthly_revenue: monthlyRevenue,
        recent_bookings: recentBookings,
        top_trips: topTrips,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── User Management ──
exports.getUsers = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const where = {};
    if (req.query.role) where.role = req.query.role;
    if (req.query.is_active !== undefined) where.is_active = req.query.is_active;
    if (req.query.search) {
      where[Op.or] = [
        { first_name: { [Op.like]: `%${req.query.search}%` } },
        { last_name: { [Op.like]: `%${req.query.search}%` } },
        { email: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const { count, rows } = await User.findAndCountAll({
      where,
      attributes: { exclude: ['password', 'refresh_token'] },
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    res.json({ success: true, ...buildPaginationResponse(rows, count, page, limit) });
  } catch (error) {
    next(error);
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password', 'refresh_token'] },
    });
    if (!user) throw ApiError.notFound('User not found');

    // Get user's booking stats
    const bookingStats = await Booking.findAll({
      where: { user_id: user.id },
      attributes: [
        [sequelize.fn('COUNT', sequelize.col('id')), 'total_bookings'],
        [sequelize.fn('SUM', sequelize.col('total_price')), 'total_spent'],
      ],
      raw: true,
    });

    res.json({
      success: true,
      data: {
        ...user.toJSON(),
        booking_stats: bookingStats[0],
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) throw ApiError.notFound('User not found');
    await user.update(req.body);
    res.json({ success: true, message: 'User updated', data: user });
  } catch (error) {
    next(error);
  }
};

exports.toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) throw ApiError.notFound('User not found');
    await user.update({ is_active: !user.is_active });
    res.json({
      success: true,
      message: `User ${user.is_active ? 'activated' : 'deactivated'}`,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// ── Audit Logs ──
exports.getAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const where = {};
    if (req.query.user_id) where.user_id = req.query.user_id;
    if (req.query.action) where.action = req.query.action;
    if (req.query.entity) where.entity = req.query.entity;
    if (req.query.from_date || req.query.to_date) {
      where.created_at = {};
      if (req.query.from_date) where.created_at[Op.gte] = req.query.from_date;
      if (req.query.to_date) where.created_at[Op.lte] = req.query.to_date;
    }

    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      include: [{ model: User, attributes: ['id', 'first_name', 'last_name', 'email'] }],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    res.json({ success: true, ...buildPaginationResponse(rows, count, page, limit) });
  } catch (error) {
    next(error);
  }
};

// ── Reports ──
exports.getRevenueReport = async (req, res, next) => {
  try {
    const { from_date, to_date, group_by = 'day' } = req.query;
    const where = { status: 'success' };
    if (from_date) where.created_at = { ...where.created_at, [Op.gte]: from_date };
    if (to_date) where.created_at = { ...where.created_at, [Op.lte]: to_date };

    let groupFn;
    if (group_by === 'month') {
      groupFn = [sequelize.fn('YEAR', sequelize.col('created_at')), sequelize.fn('MONTH', sequelize.col('created_at'))];
    } else if (group_by === 'week') {
      groupFn = [sequelize.fn('YEARWEEK', sequelize.col('created_at'))];
    } else {
      groupFn = [sequelize.fn('DATE', sequelize.col('created_at'))];
    }

    const report = await Payment.findAll({
      where,
      attributes: [
        ...groupFn.map((fn) => [fn, fn.args?.[0]?.col || 'period']),
        [sequelize.fn('SUM', sequelize.col('amount')), 'total_revenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'total_transactions'],
      ],
      group: groupFn,
      order: groupFn.map((fn) => [fn, 'ASC']),
      raw: true,
    });

    const summary = await Payment.findAll({
      where,
      attributes: [
        [sequelize.fn('SUM', sequelize.col('amount')), 'total_revenue'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'total_transactions'],
        [sequelize.fn('AVG', sequelize.col('amount')), 'average_transaction'],
      ],
      raw: true,
    });

    res.json({ success: true, data: { summary: summary[0], details: report } });
  } catch (error) {
    next(error);
  }
};

exports.getBookingReport = async (req, res, next) => {
  try {
    const statusCounts = await Booking.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });

    const typeCounts = await Booking.findAll({
      attributes: [
        'bookable_type',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        [sequelize.fn('SUM', sequelize.col('total_price')), 'total_revenue'],
      ],
      group: ['bookable_type'],
      raw: true,
    });

    res.json({ success: true, data: { by_status: statusCounts, by_type: typeCounts } });
  } catch (error) {
    next(error);
  }
};

// ── CRM ──
exports.getCustomerDetails = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password', 'refresh_token'] },
    });
    if (!user) throw ApiError.notFound('Customer not found');

    const [bookings, reviews, totalSpent] = await Promise.all([
      Booking.findAll({
        where: { user_id: user.id },
        order: [['created_at', 'DESC']],
        limit: 20,
      }),
      Review.findAll({
        where: { user_id: user.id },
        order: [['created_at', 'DESC']],
        limit: 10,
      }),
      Payment.sum('amount', { where: { user_id: user.id, status: 'success' } }),
    ]);

    res.json({
      success: true,
      data: {
        customer: user,
        bookings,
        reviews,
        lifetime_value: totalSpent || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};
