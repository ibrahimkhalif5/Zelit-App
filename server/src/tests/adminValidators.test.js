const test = require('node:test');
const assert = require('node:assert/strict');
const { isSupportedRange, getDateMatch, getRangeWindow } = require('../utils/adminRanges');
const {
  validateAdminPagination,
  validateAdminRange,
  validateAdminUserId,
  validateAdminUserStatus,
} = require('../validators/adminValidators');

test('admin analytics range windows are bounded and use UTC buckets', () => {
  const now = new Date('2026-11-12T12:34:56.000Z');
  assert.equal(isSupportedRange('30d'), true);
  assert.equal(isSupportedRange('all'), true);
  assert.equal(isSupportedRange('forever'), false);
  assert.equal(getRangeWindow('today', now).start.toISOString(), '2026-11-12T00:00:00.000Z');
  assert.equal(getRangeWindow('7d', now).start.toISOString(), '2026-11-05T12:34:56.000Z');
  assert.deepEqual(getDateMatch('playedAt', getRangeWindow('all', now)), {});
});

test('admin range and pagination query validators reject unsupported or unbounded values', () => {
  assert.equal(validateAdminRange({ query: { range: '30d' } }), null);
  assert.match(validateAdminRange({ query: { range: 'forever' } }), /Range/);
  assert.equal(validateAdminPagination({ query: { page: '2', limit: '50', search: 'listener', status: 'ACTIVE' } }), null);
  assert.match(validateAdminPagination({ query: { page: '0' } }), /Page/);
  assert.match(validateAdminPagination({ query: { limit: '500' } }), /Limit/);
  assert.match(validateAdminPagination({ query: { search: 'x'.repeat(121) } }), /Search/);
  assert.match(validateAdminPagination({ query: { status: 'DISABLED' } }), /Status/);
});

test('admin user status changes accept only the supported account states', () => {
  assert.equal(validateAdminUserStatus({ body: { status: 'SUSPENDED' } }), null);
  assert.equal(validateAdminUserStatus({ body: { status: 'ACTIVE' } }), null);
  assert.match(validateAdminUserStatus({ body: { role: 'ADMIN' } }), /Status/);
  assert.equal(validateAdminUserId({ params: { userId: 'invalid' } }), 'A valid user ID is required');
});
