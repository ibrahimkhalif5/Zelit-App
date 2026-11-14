const mongoose = require('mongoose');
const { isSupportedRange } = require('../utils/adminRanges');

const isPositiveInteger = (value) => Number.isInteger(Number(value)) && Number(value) > 0;

exports.validateAdminRange = (req) => (
  req.query.range === undefined || isSupportedRange(req.query.range)
    ? null
    : 'Range must be today, 7d, 30d, 90d, or all'
);

exports.validateAdminPagination = (req) => {
  const { page = '1', limit = '20' } = req.query;
  if (!isPositiveInteger(page)) return 'Page must be a positive integer';
  if (!isPositiveInteger(limit) || Number(limit) > 100) return 'Limit must be between 1 and 100';
  if (typeof req.query.search === 'string' && req.query.search.length > 120) return 'Search must be 120 characters or fewer';
  const status = req.query.status;
  if (status !== undefined && !['ALL', 'ACTIVE', 'SUSPENDED'].includes(status)) return 'Status filter is invalid';
  return null;
};

exports.validateAdminUserId = (req) => (
  mongoose.Types.ObjectId.isValid(req.params.userId) ? null : 'A valid user ID is required'
);

exports.validateAdminUserStatus = (req) => (
  ['ACTIVE', 'SUSPENDED'].includes(req.body?.status) ? null : 'Status must be ACTIVE or SUSPENDED'
);
