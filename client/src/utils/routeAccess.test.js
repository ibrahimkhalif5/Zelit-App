import test from 'node:test';
import assert from 'node:assert/strict';
import { hasAnyRole } from './routeAccess.js';

test('admin route role checks reject users and accept administrators', () => {
  assert.equal(hasAnyRole('ADMIN', ['ADMIN']), true);
  assert.equal(hasAnyRole('USER', ['ADMIN']), false);
  assert.equal(hasAnyRole(undefined, ['ADMIN']), false);
  assert.equal(hasAnyRole('USER', []), true);
});
