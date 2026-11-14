const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateLogin,
  validatePasswordChange,
  validateProfileUpdate,
  validateRegistration,
} = require('../validators/authValidators');

test('registration validation requires username, email and password', () => {
  assert.equal(validateRegistration({ body: { username: 'musicfan', email: 'fan@example.com', password: 'long-password' } }), null);
  assert.equal(validateRegistration({ body: { username: 'musicfan', email: 'invalid', password: 'long-password' } }), 'A valid email address is required');
  assert.equal(validateRegistration({ body: { username: 'ab', email: 'fan@example.com', password: 'long-password' } }), 'Username must be between 3 and 30 characters');
  assert.equal(validateRegistration({ body: { username: 'musicfan', email: 'fan@example.com', password: 'short' } }), 'Password must be between 8 and 72 UTF-8 bytes');
  assert.equal(validateRegistration({ body: { email: 'fan@example.com', password: 'long-password' } }), 'Username, email and password are required');
});

test('login validation requires email and password', () => {
  assert.equal(validateLogin({ body: { email: 'fan@example.com', password: 'secret' } }), null);
  assert.equal(validateLogin({ body: { email: 'fan@example.com' } }), 'Email and password are required');
});

test('profile and password update validation protects required account fields', () => {
  assert.equal(validateProfileUpdate({ body: { username: 'listener', email: 'listener@example.com' } }), null);
  assert.equal(validateProfileUpdate({ body: { username: 'listener', email: 'bad-email' } }), 'A valid email address is required');
  assert.equal(validatePasswordChange({ body: { currentPassword: 'current-pass', newPassword: 'new-password' } }), null);
  assert.equal(validatePasswordChange({ body: { currentPassword: 'current-pass', newPassword: 'short' } }), 'New password must be between 8 and 72 UTF-8 bytes');
});
