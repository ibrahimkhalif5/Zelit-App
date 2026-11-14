import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getAudioFormat, isSupportedDirectAudioUrl } from './audioSources.js';

test('direct audio sources accept supported HTTPS formats', () => {
  assert.equal(getAudioFormat('https://cdn.example.test/song.mp3'), 'mp3');
  assert.equal(getAudioFormat('https://cdn.example.test/song', 'ogg'), 'ogg');
  assert.equal(isSupportedDirectAudioUrl('https://cdn.example.test/song.m4a'), true);
  assert.equal(isSupportedDirectAudioUrl('https://cdn.example.test/song.flac'), false);
});
