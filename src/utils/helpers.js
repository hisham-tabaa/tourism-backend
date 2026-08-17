const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const generateTransactionRef = () => {
  const prefix = 'TXN';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${timestamp}${random}`.substring(0, 12);
};

const generateBookingRef = () => {
  const prefix = 'BK';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${timestamp}${random}`.substring(0, 12);
};

const paginate = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const buildPaginationResponse = (data, total, page, limit) => {
  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    },
  };
};

// Removes a locally-stored upload (e.g. "/uploads/hotels/abc.jpg").
// External URLs and values outside the given folder are left untouched;
// basename() guards against path traversal in stored values.
const deleteUploadedImage = async (imageUrl, folder) => {
  if (!imageUrl || !imageUrl.startsWith(`/uploads/${folder}/`)) return;
  const filename = path.basename(imageUrl);
  try {
    await fs.unlink(path.join('uploads', folder, filename));
  } catch (_) {
    // file already gone — nothing to clean up
  }
};

module.exports = {
  generateTransactionRef,
  generateBookingRef,
  paginate,
  buildPaginationResponse,
  deleteUploadedImage,
};
