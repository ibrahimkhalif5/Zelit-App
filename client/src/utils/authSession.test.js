import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearAuthSession,
  readStoredToken,
  readStoredUser,
  writeAuthSession,
} from './authSession.js';

const createMemoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
};

test('auth session stores token and a role-bearing user snapshot', () => {
  const storage = createMemoryStorage();
  writeAuthSession(storage, { token: 'signed-token', username: 'demo-user', role: 'ADMIN' });

  assert.equal(readStoredToken(storage), 'signed-token');
  assert.deepEqual(readStoredUser(storage), { username: 'demo-user', role: 'ADMIN' });
});

test('logout clears every stored authentication field', () => {
  const storage = createMemoryStorage();
  writeAuthSession(storage, { token: 'signed-token', username: 'demo-user', role: 'USER' });
  clearAuthSession(storage);

  assert.equal(readStoredToken(storage), null);
  assert.equal(readStoredUser(storage), null);
});

test('legacy sessions without a stored role default to USER', () => {
  const storage = createMemoryStorage();
  storage.setItem('token', 'legacy-token');
  storage.setItem('username', 'legacy-user');

  assert.deepEqual(readStoredUser(storage), { username: 'legacy-user', role: 'USER' });
});
