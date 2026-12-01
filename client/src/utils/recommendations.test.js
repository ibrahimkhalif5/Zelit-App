import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRecommendationTracks, getRecommendationQuery } from './recommendations.js';

test('builds a recommendation query from the most common genre, then falls back to artist', () => {
  assert.deepEqual(getRecommendationQuery(
    [{ genre: 'Rock' }, { genre: 'Pop' }],
    [{ genre: 'rock' }],
  ), { query: 'Rock', basedOn: 'genre' });
  assert.deepEqual(getRecommendationQuery([], [{ artist: 'Artist A' }]), {
    query: 'Artist A',
    basedOn: 'artist',
  });
  assert.equal(getRecommendationQuery([], []), null);
});

test('filters tracks already in the library and duplicate provider results', () => {
  const candidates = [
    { spotifyId: 'saved' },
    { spotifyId: 'new' },
    { spotifyId: 'new' },
    { title: 'No provider ID' },
  ];
  assert.deepEqual(filterRecommendationTracks(candidates, [{ spotifyId: 'saved' }]), [{ spotifyId: 'new' }]);
});
