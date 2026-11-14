const test = require('node:test');
const assert = require('node:assert/strict');
const { getAudioFormat, isSupportedDirectAudioUrl } = require('../utils/audioSources');

test('direct audio validation accepts supported HTTPS formats only', () => {
  assert.equal(getAudioFormat('https://cdn.example.test/song.mp3'), 'mp3');
  assert.equal(getAudioFormat('https://cdn.example.test/song', 'm4a'), 'm4a');
  assert.equal(isSupportedDirectAudioUrl('https://cdn.example.test/song.mp3'), true);
  assert.equal(isSupportedDirectAudioUrl('http://cdn.example.test/song.mp3'), false);
  assert.equal(isSupportedDirectAudioUrl('https://cdn.example.test/song.flac'), false);
});
