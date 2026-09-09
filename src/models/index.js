const sequelize = require('../config/database');
const User = require('./User');
const Category = require('./Category');
const Destination = require('./Destination');
const Trip = require('./Trip');
const TripImage = require('./TripImage');
const TripProgram = require('./TripProgram');
const Hotel = require('./Hotel');
const Transport = require('./Transport');
const Package = require('./Package');
const PackageTrip = require('./PackageTrip');
const PackageHotel = require('./PackageHotel');
const PackageTransport = require('./PackageTransport');
const Booking = require('./Booking');
const Payment = require('./Payment');
const Review = require('./Review');
const Favorite = require('./Favorite');
const Notification = require('./Notification');
const AuditLog = require('./AuditLog');
const Article = require('./Article');
const OtpCode = require('./OtpCode');

// ── Trip associations ──
Category.hasMany(Trip, { foreignKey: 'category_id' });
Trip.belongsTo(Category, { foreignKey: 'category_id' });

Destination.hasMany(Trip, { foreignKey: 'destination_id' });
Trip.belongsTo(Destination, { foreignKey: 'destination_id' });

Trip.hasMany(TripImage, { foreignKey: 'trip_id', as: 'images', onDelete: 'CASCADE' });
TripImage.belongsTo(Trip, { foreignKey: 'trip_id' });

Trip.hasMany(TripProgram, { foreignKey: 'trip_id', as: 'programs', onDelete: 'CASCADE' });
TripProgram.belongsTo(Trip, { foreignKey: 'trip_id' });

User.hasMany(Trip, { foreignKey: 'created_by', as: 'createdTrips' });
Trip.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// ── Hotel associations ──
Destination.hasMany(Hotel, { foreignKey: 'destination_id' });
Hotel.belongsTo(Destination, { foreignKey: 'destination_id' });

// ── Package associations ──
Package.belongsToMany(Trip, { through: PackageTrip, foreignKey: 'package_id', otherKey: 'trip_id', as: 'trips' });
Trip.belongsToMany(Package, { through: PackageTrip, foreignKey: 'trip_id', otherKey: 'package_id', as: 'packages' });

Package.belongsToMany(Hotel, { through: PackageHotel, foreignKey: 'package_id', otherKey: 'hotel_id', as: 'hotels' });
Hotel.belongsToMany(Package, { through: PackageHotel, foreignKey: 'hotel_id', otherKey: 'package_id', as: 'packages' });

Package.belongsToMany(Transport, { through: PackageTransport, foreignKey: 'package_id', otherKey: 'transport_id', as: 'transports' });
Transport.belongsToMany(Package, { through: PackageTransport, foreignKey: 'transport_id', otherKey: 'package_id', as: 'packages' });

User.hasMany(Package, { foreignKey: 'created_by', as: 'createdPackages' });
Package.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// ── Booking associations ──
User.hasMany(Booking, { foreignKey: 'user_id' });
Booking.belongsTo(User, { foreignKey: 'user_id' });

Booking.hasMany(Payment, { foreignKey: 'booking_id', as: 'payments' });
Payment.belongsTo(Booking, { foreignKey: 'booking_id' });

User.hasMany(Payment, { foreignKey: 'user_id' });
Payment.belongsTo(User, { foreignKey: 'user_id' });

// ── Review associations ──
User.hasMany(Review, { foreignKey: 'user_id' });
Review.belongsTo(User, { foreignKey: 'user_id' });

Booking.hasOne(Review, { foreignKey: 'booking_id' });
Review.belongsTo(Booking, { foreignKey: 'booking_id' });

// ── Favorite associations ──
User.hasMany(Favorite, { foreignKey: 'user_id' });
Favorite.belongsTo(User, { foreignKey: 'user_id' });

// ── Notification associations ──
User.hasMany(Notification, { foreignKey: 'user_id' });
Notification.belongsTo(User, { foreignKey: 'user_id' });

// ── Audit Log associations ──
User.hasMany(AuditLog, { foreignKey: 'user_id' });
AuditLog.belongsTo(User, { foreignKey: 'user_id' });

// ── Article associations ──
User.hasMany(Article, { foreignKey: 'created_by', as: 'articles' });
Article.belongsTo(User, { foreignKey: 'created_by', as: 'author' });

// ── OTP associations ──
User.hasMany(OtpCode, { foreignKey: 'user_id', onDelete: 'CASCADE' });
OtpCode.belongsTo(User, { foreignKey: 'user_id' });

module.exports = {
  sequelize,
  User,
  Category,
  Destination,
  Trip,
  TripImage,
  TripProgram,
  Hotel,
  Transport,
  Package,
  PackageTrip,
  PackageHotel,
  PackageTransport,
  Booking,
  Payment,
  Review,
  Favorite,
  Notification,
  AuditLog,
  Article,
  OtpCode,
};
