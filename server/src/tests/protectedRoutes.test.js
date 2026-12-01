const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../app');

test('protected profile and playlist routes reject missing or expired tokens', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'phase5-protected-route-test-secret';
  const server = await new Promise((resolve) => {
    const activeServer = app.listen(0, () => resolve(activeServer));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const missingProfileToken = await fetch(`${baseUrl}/api/auth/me`);
  const missingLogoutToken = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
  const missingPlaylistToken = await fetch(`${baseUrl}/api/playlists`);
  const missingLibraryToken = await fetch(`${baseUrl}/api/library/overview`);
  const missingHistoryDeleteToken = await fetch(`${baseUrl}/api/library/history`, { method: 'DELETE' });
  assert.equal(missingProfileToken.status, 401);
  assert.equal(missingLogoutToken.status, 401);
  assert.equal(missingPlaylistToken.status, 401);
  assert.equal(missingLibraryToken.status, 401);
  assert.equal(missingHistoryDeleteToken.status, 401);

  const expiredToken = jwt.sign({ userId: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET, { expiresIn: '-1s' });
  const expiredProfileToken = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${expiredToken}` },
  });
  assert.equal(expiredProfileToken.status, 401);
});
