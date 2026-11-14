const test = require('node:test');
const assert = require('node:assert/strict');
const authorizeRoles = require('../middleware/authorizeRoles');

const invoke = (role, allowedRoles) => {
  const result = { statusCode: 200, body: null, nextCalled: false };
  const req = role ? { user: { role } } : {};
  const res = {
    status(statusCode) { result.statusCode = statusCode; return this; },
    json(body) { result.body = body; return this; },
  };

  authorizeRoles(...allowedRoles)(req, res, () => { result.nextCalled = true; });
  return result;
};

test('role authorization allows explicitly permitted roles', () => {
  assert.equal(invoke('USER', ['USER', 'ADMIN']).nextCalled, true);
  assert.equal(invoke('ADMIN', ['ADMIN']).nextCalled, true);
});

test('role authorization rejects missing users and disallowed roles', () => {
  assert.equal(invoke(null, ['ADMIN']).statusCode, 401);
  const forbidden = invoke('USER', ['ADMIN']);
  assert.equal(forbidden.statusCode, 403);
  assert.equal(forbidden.body.error, 'You do not have permission to access this resource');
});
