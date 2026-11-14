const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateFavouriteId,
  validateHistoryPagination,
  validateTrackSnapshot,
} = require('../validators/libraryValidators');

test('favourite and history records require a provider track ID and useful metadata', () => {
  const validTrack = { body: { spotifyId: 'itunes-123', title: 'Track', artist: 'Artist' } };
  assert.equal(validateTrackSnapshot(validTrack), null);
  assert.equal(validateTrackSnapshot({ body: { spotifyId: 'itunes-123', title: 'Track' } }), 'Track ID, title and artist are required');
  assert.equal(validateFavouriteId({ params: { spotifyId: 'itunes-123' } }), null);
  assert.equal(validateFavouriteId({ params: { spotifyId: '' } }), 'A valid track ID is required');
});

test('history pagination rejects invalid bounds', () => {
  assert.equal(validateHistoryPagination({ query: { page: '1', limit: '20' } }), null);
  assert.equal(validateHistoryPagination({ query: { page: '0', limit: '20' } }), 'Page must be a positive integer');
  assert.equal(validateHistoryPagination({ query: { page: '1', limit: '101' } }), 'Limit must be between 1 and 100');
});
