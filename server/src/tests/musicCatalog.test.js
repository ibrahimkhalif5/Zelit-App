const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');

test('music filter APIs expose the ISO country list and supported provider genre catalog', async (t) => {
  const server = await new Promise((resolve) => {
    const activeServer = app.listen(0, () => resolve(activeServer));
  });
  t.after(() => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))));
  const base = `http://127.0.0.1:${server.address().port}`;

  const countryResponse = await fetch(`${base}/api/music/countries`);
  const countryNames = await countryResponse.json();
  assert.equal(countryResponse.status, 200);
  assert.ok(Object.keys(countryNames).length >= 249);
  for (const code of ['KE', 'SO', 'NG', 'ET', 'MX', 'US', 'CA', 'GB', 'IN', 'ZA', 'ZW']) {
    assert.equal(typeof countryNames[code], 'string');
  }

  const genreResponse = await fetch(`${base}/api/music/genres`);
  const genres = await genreResponse.json();
  assert.equal(genreResponse.status, 200);
  for (const id of ['pop', 'hip-hop', 'rap', 'r-and-b', 'afrobeats', 'gospel', 'rock', 'alternative', 'reggae', 'dancehall', 'jazz', 'blues', 'classical', 'country', 'electronic', 'edm', 'soul', 'folk', 'metal', 'latin', 'afro-pop', 'traditional', 'soundtracks']) {
    assert.ok(genres.some((genre) => genre.id === id), `genre ${id} should be selectable`);
  }

  assert.equal((await fetch(`${base}/api/music/country/ZZ`)).status, 400);
  assert.equal((await fetch(`${base}/api/music/genre/not-a-genre`)).status, 400);
  assert.equal((await fetch(`${base}/api/music/genre/gospel?page=0`)).status, 400);
  assert.equal((await fetch(`${base}/api/music/country/MX?genre=not-a-genre`)).status, 400);
});
