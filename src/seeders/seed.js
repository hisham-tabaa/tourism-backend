require('dotenv').config();
const { sequelize, User, Category, Destination } = require('../models');
const logger = require('../utils/logger');

const seed = async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ force: true });
    logger.info('Database synced (force)');

    // Create admin user
    await User.create({
      first_name: 'Admin',
      last_name: 'System',
      email: 'admin@tourism.sy',
      password: 'Admin@123456',
      role: 'admin',
      is_active: true,
      is_verified: true,
      preferred_language: 'ar',
    });
    logger.info('Admin user created: admin@tourism.sy / Admin@123456');

    // Create sample employee
    await User.create({
      first_name: 'Ahmad',
      last_name: 'Employee',
      email: 'employee@tourism.sy',
      password: 'Employee@123',
      role: 'employee',
      is_active: true,
      is_verified: true,
    });

    // Create sample customer
    await User.create({
      first_name: 'Mohammad',
      last_name: 'Customer',
      email: 'customer@tourism.sy',
      password: 'Customer@123',
      role: 'customer',
      is_active: true,
      is_verified: true,
    });

    // Create categories
    const categories = await Category.bulkCreate([
      { name_ar: 'رحلات ثقافية', name_en: 'Cultural Tours', icon: 'culture', sort_order: 1 },
      { name_ar: 'رحلات مغامرة', name_en: 'Adventure Tours', icon: 'adventure', sort_order: 2 },
      { name_ar: 'رحلات شاطئية', name_en: 'Beach Tours', icon: 'beach', sort_order: 3 },
      { name_ar: 'رحلات دينية', name_en: 'Religious Tours', icon: 'religious', sort_order: 4 },
      { name_ar: 'رحلات عائلية', name_en: 'Family Tours', icon: 'family', sort_order: 5 },
    ]);

    // Create destinations
    await Destination.bulkCreate([
      { name_ar: 'دمشق', name_en: 'Damascus', country_ar: 'سوريا', country_en: 'Syria', country_code: 'SYR' },
      { name_ar: 'حلب', name_en: 'Aleppo', country_ar: 'سوريا', country_en: 'Syria', country_code: 'SYR' },
      { name_ar: 'اللاذقية', name_en: 'Latakia', country_ar: 'سوريا', country_en: 'Syria', country_code: 'SYR' },
      { name_ar: 'طرطوس', name_en: 'Tartous', country_ar: 'سوريا', country_en: 'Syria', country_code: 'SYR' },
      { name_ar: 'تدمر', name_en: 'Palmyra', country_ar: 'سوريا', country_en: 'Syria', country_code: 'SYR' },
      { name_ar: 'بيروت', name_en: 'Beirut', country_ar: 'لبنان', country_en: 'Lebanon', country_code: 'LBN' },
      { name_ar: 'إسطنبول', name_en: 'Istanbul', country_ar: 'تركيا', country_en: 'Turkey', country_code: 'TUR' },
      { name_ar: 'أنطاليا', name_en: 'Antalya', country_ar: 'تركيا', country_en: 'Turkey', country_code: 'TUR' },
    ]);

    logger.info('Seed data created successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Seed error:', error);
    process.exit(1);
  }
};

seed();
