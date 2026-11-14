const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const app = require('../app');
const AdminActivity = require('../models/AdminActivity');
const Favourite = require('../models/Favourite');
const ListeningHistory = require('../models/ListeningHistory');
const Playlist = require('../models/Playlist');
const User = require('../models/User');

const testMongoUri = process.env.TEST_MONGO_URI;

test('admin APIs enforce roles and manage accounts with auditable database records', {
  skip: !testMongoUri && 'Set TEST_MONGO_URI to an isolated MongoDB database ending in _test to run admin integration tests',
}, async (t) => {
  const databaseName = new URL(testMongoUri).pathname.slice(1).toLowerCase();
  assert.match(databaseName, /(^|[_-])test$/, 'TEST_MONGO_URI must target a database ending in _test or -test');
  const previousJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'admin-integration-test-secret';
  await mongoose.connect(testMongoUri);
  const server = await new Promise((resolve) => {
    const activeServer = app.listen(0, () => resolve(activeServer));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const adminEmail = `admin-${suffix}@example.invalid`;
  const userEmail = `member-${suffix}@example.invalid`;
  let adminId;
  let userId;

  t.after(async () => {
    if (adminId) await AdminActivity.deleteMany({ adminUserId: adminId });
    if (userId) {
      await AdminActivity.deleteMany({ affectedUserId: userId });
      await Playlist.deleteMany({ userId });
      await Favourite.deleteMany({ userId });
      await ListeningHistory.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
    if (adminId) await User.deleteOne({ _id: adminId });
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await mongoose.disconnect();
    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
  });

  const adminPassword = 'Test-admin-password-123!';
  const memberPassword = 'Test-member-password-123!';
  const [adminHash, memberHash] = await Promise.all([bcrypt.hash(adminPassword, 10), bcrypt.hash(memberPassword, 10)]);
  const admin = await User.create({ username: `admin-${suffix}`, email: adminEmail, password: adminHash, role: 'ADMIN' });
  const member = await User.create({ username: `member-${suffix}`, email: userEmail, password: memberHash, role: 'USER' });
  adminId = admin._id;
  userId = member._id;

  const login = async (email, password) => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    return { response, data: await response.json() };
  };
  const adminLogin = await login(adminEmail, adminPassword);
  const memberLogin = await login(userEmail, memberPassword);
  assert.equal(adminLogin.response.status, 200);
  assert.equal(adminLogin.data.role, 'ADMIN');
  assert.equal(memberLogin.response.status, 200);

  const unauthenticated = await fetch(`${baseUrl}/api/admin/overview`);
  assert.equal(unauthenticated.status, 401);
  const forbidden = await fetch(`${baseUrl}/api/admin/users`, { headers: { Authorization: `Bearer ${memberLogin.data.token}` } });
  assert.equal(forbidden.status, 403);

  const testTrack = { spotifyId: `admin-test-${suffix}`, title: 'Admin test song', artist: 'Admin test artist' };
  await Promise.all([
    Playlist.create({ userId, name: 'Private test playlist', tracks: [testTrack] }),
    Favourite.create({ userId, ...testTrack }),
    ListeningHistory.create({ userId, ...testTrack, playedAt: new Date() }),
  ]);

  const headers = { Authorization: `Bearer ${adminLogin.data.token}` };
  const overviewResponse = await fetch(`${baseUrl}/api/admin/overview?range=7d`, { headers });
  const overview = await overviewResponse.json();
  assert.equal(overviewResponse.status, 200);
  assert.ok(Number.isInteger(overview.totals.registeredUsers));
  assert.ok(Number.isInteger(overview.period.listeningEvents));
  assert.ok(Array.isArray(overview.mostPlayedSongs));

  const usersResponse = await fetch(`${baseUrl}/api/admin/users?search=${encodeURIComponent(`member-${suffix}`)}&status=ACTIVE`, { headers });
  const users = await usersResponse.json();
  assert.equal(usersResponse.status, 200);
  assert.equal(users.total, 1);
  assert.equal(Object.hasOwn(users.items[0], 'password'), false);
  assert.equal(users.items[0].playlistCount, 1);
  assert.equal(users.items[0].favouriteCount, 1);
  assert.equal(users.items[0].listeningEvents, 1);

  const detailResponse = await fetch(`${baseUrl}/api/admin/users/${userId}`, { headers });
  const detail = await detailResponse.json();
  assert.equal(detailResponse.status, 200);
  assert.equal(detail.summary.listeningEvents, 1);
  assert.equal(detail.recentlyPlayed.length, 1);
  assert.equal(Object.hasOwn(detail.user, 'password'), false);

  const suspendResponse = await fetch(`${baseUrl}/api/admin/users/${userId}/status`, {
    method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ status: 'SUSPENDED' }),
  });
  assert.equal(suspendResponse.status, 200);
  assert.equal((await suspendResponse.json()).user.status, 'SUSPENDED');
  const deniedProtectedRequest = await fetch(`${baseUrl}/api/playlists`, { headers: { Authorization: `Bearer ${memberLogin.data.token}` } });
  assert.equal(deniedProtectedRequest.status, 403);
  assert.equal((await deniedProtectedRequest.json()).code, 'ACCOUNT_SUSPENDED');
  const deniedLogin = await login(userEmail, memberPassword);
  assert.equal(deniedLogin.response.status, 403);

  const reactivateResponse = await fetch(`${baseUrl}/api/admin/users/${userId}/status`, {
    method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ status: 'ACTIVE' }),
  });
  assert.equal(reactivateResponse.status, 200);
  assert.equal((await reactivateResponse.json()).user.status, 'ACTIVE');

  const ownSuspend = await fetch(`${baseUrl}/api/admin/users/${adminId}/status`, {
    method: 'PATCH', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ status: 'SUSPENDED' }),
  });
  assert.equal(ownSuspend.status, 400);
  const ownDelete = await fetch(`${baseUrl}/api/admin/users/${adminId}`, { method: 'DELETE', headers });
  assert.equal(ownDelete.status, 400);

  const favourites = await fetch(`${baseUrl}/api/admin/users/${userId}/favourites`, { headers }).then((response) => response.json());
  const playlists = await fetch(`${baseUrl}/api/admin/users/${userId}/playlists`, { headers }).then((response) => response.json());
  assert.equal(favourites.total, 1);
  assert.equal(playlists.items[0].tracks.length, 1);

  const activity = await fetch(`${baseUrl}/api/admin/activity`, { headers }).then((response) => response.json());
  assert.ok(activity.items.some((item) => item.action === 'USER_SUSPENDED' && item.affectedUsername === `member-${suffix}`));
  assert.ok(activity.items.some((item) => item.action === 'USER_REACTIVATED' && item.affectedUsername === `member-${suffix}`));

  const deleteResponse = await fetch(`${baseUrl}/api/admin/users/${userId}`, { method: 'DELETE', headers });
  assert.equal(deleteResponse.status, 200);
  assert.equal(await User.exists({ _id: userId }), null);
  assert.equal(await Playlist.countDocuments({ userId }), 0);
  assert.equal(await Favourite.countDocuments({ userId }), 0);
  assert.equal(await ListeningHistory.countDocuments({ userId }), 0);
});
