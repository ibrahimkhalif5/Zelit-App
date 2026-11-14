const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

const invoke = async (user) => {
  const previousSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  process.env.JWT_SECRET = 'auth-middleware-unit-test-secret';
  User.findById = () => ({ select: async () => user });
  const token = jwt.sign({ userId: 'unit-user-id' }, process.env.JWT_SECRET);
  const req = { get: () => `Bearer ${token}` };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;
  try {
    await authMiddleware(req, res, () => { nextCalled = true; });
    return { req, res, nextCalled };
  } finally {
    User.findById = originalFindById;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
};

test('authentication middleware allows existing accounts with no status as active', async () => {
  const result = await invoke({ _id: { toString: () => 'unit-user-id' }, username: 'member', email: 'member@example.invalid', role: 'USER' });
  assert.equal(result.nextCalled, true);
  assert.equal(result.req.user.status, 'ACTIVE');
});

test('authentication middleware blocks suspended accounts on every protected request', async () => {
  const result = await invoke({ _id: { toString: () => 'unit-user-id' }, username: 'member', email: 'member@example.invalid', role: 'USER', status: 'SUSPENDED' });
  assert.equal(result.nextCalled, false);
  assert.equal(result.res.statusCode, 403);
  assert.equal(result.res.body.code, 'ACCOUNT_SUSPENDED');
});
