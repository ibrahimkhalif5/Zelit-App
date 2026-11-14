const test = require('node:test');
const assert = require('node:assert/strict');
const musicGenres = require('../services/musicGenres');

test('provider genre aliases normalize into distinct supported categories', () => {
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'Hip-Hop/Rap' }, 'hip-hop'), true);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'Hip-Hop/Rap' }, 'rap'), true);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'R&B/Soul' }, 'r-and-b'), true);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'R&B/Soul' }, 'soul'), true);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'Christian & Gospel' }, 'gospel'), true);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'Afro-pop' }, 'afro-pop'), true);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'Afro-pop' }, 'afrobeats'), false);
  assert.equal(musicGenres.trackMatchesGenre({ genre: 'African' }, 'afrobeats'), false);
});

test('genre catalog includes requested discovery categories and exposes valid IDs', () => {
  const genres = musicGenres.getGenreCatalog();
  const labels = new Set(genres.map((genre) => genre.label));
  for (const requested of ['Afrobeats', 'Gospel', 'Dancehall', 'Afro-pop', 'Traditional', 'Soundtracks']) {
    assert.equal(labels.has(requested), true);
  }
  assert.equal(musicGenres.isSupportedGenre('gospel'), true);
  assert.equal(musicGenres.isSupportedGenre('invented'), false);
});
