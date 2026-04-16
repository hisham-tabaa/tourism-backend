const slugify = require('slugify');
const { Article, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { paginate, buildPaginationResponse } = require('../utils/helpers');
const { Op } = require('sequelize');

exports.create = async (req, res, next) => {
  try {
    const slug = slugify(req.body.title_en, { lower: true, strict: true }) + '-' + Date.now();
    const article = await Article.create({
      ...req.body,
      slug,
      created_by: req.user.id,
      published_at: req.body.status === 'published' ? new Date() : null,
    });
    res.status(201).json({ success: true, message: 'Article created', data: article });
  } catch (error) {
    next(error);
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const where = {};
    // Public only sees published
    if (!req.user || req.user.role === 'customer') {
      where.status = 'published';
    } else if (req.query.status) {
      where.status = req.query.status;
    }
    if (req.query.search) {
      where[Op.or] = [
        { title_ar: { [Op.like]: `%${req.query.search}%` } },
        { title_en: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    const { count, rows } = await Article.findAndCountAll({
      where,
      include: [{ model: User, as: 'author', attributes: ['id', 'first_name', 'last_name'] }],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    res.json({ success: true, ...buildPaginationResponse(rows, count, page, limit) });
  } catch (error) {
    next(error);
  }
};

exports.getBySlug = async (req, res, next) => {
  try {
    const article = await Article.findOne({
      where: { slug: req.params.slug },
      include: [{ model: User, as: 'author', attributes: ['id', 'first_name', 'last_name'] }],
    });
    if (!article) throw ApiError.notFound('Article not found');
    // Increment views
    await article.increment('views');
    res.json({ success: true, data: article });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const article = await Article.findByPk(req.params.id, {
      include: [{ model: User, as: 'author', attributes: ['id', 'first_name', 'last_name'] }],
    });
    if (!article) throw ApiError.notFound('Article not found');
    res.json({ success: true, data: article });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    const article = await Article.findByPk(req.params.id);
    if (!article) throw ApiError.notFound('Article not found');
    if (req.body.title_en && req.body.title_en !== article.title_en) {
      req.body.slug = slugify(req.body.title_en, { lower: true, strict: true }) + '-' + Date.now();
    }
    if (req.body.status === 'published' && !article.published_at) {
      req.body.published_at = new Date();
    }
    await article.update(req.body);
    res.json({ success: true, message: 'Article updated', data: article });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const article = await Article.findByPk(req.params.id);
    if (!article) throw ApiError.notFound('Article not found');
    await article.destroy();
    res.json({ success: true, message: 'Article deleted' });
  } catch (error) {
    next(error);
  }
};
