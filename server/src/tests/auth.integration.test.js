const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const app = require('../app');
const Favourite = require('../models/Favourite');
const ListeningHistory = require('../models/ListeningHistory');
const User = require('../models/User');
const Playlist = require('../models/Playlist');

const testMongoUri = process.env.TEST_MONGO_URI;

test('registration, login, profile and protected playlist access use persisted accounts', {
  skip: !testMongoUri && 'Set TEST_MONGO_URI to an isolated MongoDB database ending in _test to run auth integration tests',
}, async (t) => {
  const databaseName = new URL(testMongoUri).pathname.slice(1).toLowerCase();
  assert.match(databaseName, /(^|[_-])test$/, 'TEST_MONGO_URI must target a database ending in _test or -test');

  const previousJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'phase5-integration-test-secret';
  await mongoose.connect(testMongoUri);

  const server = await new Promise((resolve) => {
    const activeServer = app.listen(0, () => resolve(activeServer));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const unique = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const credentials = {
    username: `phase5-${unique}`,
    email: `phase5-${unique}@example.invalid`,
    password: `Test-password-${unique}!`,
    role: 'ADMIN',
  };
  let userId;

  t.after(async () => {
    if (userId) {
      await Playlist.deleteMany({ userId });
      await Favourite.deleteMany({ userId });
      await ListeningHistory.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await mongoose.disconnect();
    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
  });

  const unauthenticatedProfile = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(unauthenticatedProfile.status, 401);

  const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const registration = await registrationResponse.json();
  assert.equal(registrationResponse.status, 201);
  assert.equal(registration.role, 'USER', 'public registration must not self-assign ADMIN');
  assert.equal(Object.hasOwn(registration, 'password'), false);

  const storedUser = await User.findOne({ email: credentials.email });
  userId = storedUser._id;
  assert.notEqual(storedUser.password, credentials.password);
  assert.equal(await bcrypt.compare(credentials.password, storedUser.password), true);
  assert.equal(storedUser.role, 'USER');

  const duplicateResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  assert.equal(duplicateResponse.status, 400);

  const invalidLoginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: credentials.email, password: 'incorrect-password' }),
  });
  assert.equal(invalidLoginResponse.status, 400);

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: credentials.email, password: credentials.password }),
  });
  const login = await loginResponse.json();
  assert.equal(loginResponse.status, 200);
  assert.equal(login.role, 'USER');

  const profileResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${login.token}` },
  });
  const profile = await profileResponse.json();
  assert.equal(profileResponse.status, 200);
  assert.equal(profile.username, credentials.username);
  assert.equal(profile.role, 'USER');
  assert.equal(Object.hasOwn(profile, 'password'), false);

  const profileUpdateResponse = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${login.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ username: `${credentials.username}-updated`, email: `updated-${credentials.email}` }),
  });
  const updatedProfile = await profileUpdateResponse.json();
  assert.equal(profileUpdateResponse.status, 200);
  assert.equal(updatedProfile.username, `${credentials.username}-updated`);
  assert.equal(updatedProfile.password, undefined);

  const passwordUpdateResponse = await fetch(`${baseUrl}/api/auth/me/password`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${login.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: credentials.password, newPassword: `New-password-${unique}!` }),
  });
  assert.equal(passwordUpdateResponse.status, 200);

  const updatedLoginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `updated-${credentials.email}`, password: `New-password-${unique}!` }),
  });
  const updatedLogin = await updatedLoginResponse.json();
  assert.equal(updatedLoginResponse.status, 200);

  const playlistsResponse = await fetch(`${baseUrl}/api/playlists`, {
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  });
  assert.equal(playlistsResponse.status, 200);
  assert.deepEqual(await playlistsResponse.json(), []);

  const createPlaylistResponse = await fetch(`${baseUrl}/api/playlists`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${updatedLogin.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Phase 6 test playlist' }),
  });
  const playlist = await createPlaylistResponse.json();
  assert.equal(createPlaylistResponse.status, 201);

  const renamePlaylistResponse = await fetch(`${baseUrl}/api/playlists/${playlist._id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${updatedLogin.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Renamed test playlist' }),
  });
  assert.equal(renamePlaylistResponse.status, 200);
  assert.equal((await renamePlaylistResponse.json()).name, 'Renamed test playlist');

  const testTrack = {
    spotifyId: `itunes-${unique}`,
    trackId: '1234567890',
    title: 'Integration test track',
    artist: 'Integration test artist',
    album: 'Integration test album',
    genre: 'Test',
  };

  const addTrackResponse = await fetch(`${baseUrl}/api/playlists/${playlist._id}/tracks`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${updatedLogin.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(testTrack),
  });
  const playlistWithTrack = await addTrackResponse.json();
  assert.equal(addTrackResponse.status, 200);
  assert.equal(playlistWithTrack.tracks.length, 1);

  const removeTrackResponse = await fetch(`${baseUrl}/api/playlists/${playlist._id}/tracks/${playlistWithTrack.tracks[0]._id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  });
  assert.equal(removeTrackResponse.status, 200);
  assert.equal((await removeTrackResponse.json()).tracks.length, 0);

  const favouriteResponse = await fetch(`${baseUrl}/api/library/favourites`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${updatedLogin.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(testTrack),
  });
  assert.equal(favouriteResponse.status, 201);

  const duplicateFavouriteResponse = await fetch(`${baseUrl}/api/library/favourites`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${updatedLogin.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(testTrack),
  });
  assert.equal(duplicateFavouriteResponse.status, 201);
  assert.equal((await fetch(`${baseUrl}/api/library/favourites`, {
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  }).then((response) => response.json())).length, 1);

  const historyResponse = await fetch(`${baseUrl}/api/library/history`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${updatedLogin.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(testTrack),
  });
  assert.equal(historyResponse.status, 201);

  const overviewResponse = await fetch(`${baseUrl}/api/library/overview`, {
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  });
  const overview = await overviewResponse.json();
  assert.equal(overview.totals.playlists, 1);
  assert.equal(overview.totals.favourites, 1);
  assert.equal(overview.totals.listeningEvents, 1);

  const clearHistoryResponse = await fetch(`${baseUrl}/api/library/history`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  });
  assert.equal(clearHistoryResponse.status, 200);
  assert.deepEqual(await clearHistoryResponse.json(), { cleared: 1 });
  const emptyHistory = await fetch(`${baseUrl}/api/library/history`, {
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  }).then((response) => response.json());
  assert.equal(emptyHistory.total, 0);

  const removeFavouriteResponse = await fetch(`${baseUrl}/api/library/favourites/${encodeURIComponent(testTrack.spotifyId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  });
  assert.equal(removeFavouriteResponse.status, 200);

  const deletePlaylistResponse = await fetch(`${baseUrl}/api/playlists/${playlist._id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${updatedLogin.token}` },
  });
  assert.equal(deletePlaylistResponse.status, 200);
});
