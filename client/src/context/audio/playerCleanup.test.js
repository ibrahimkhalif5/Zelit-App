import test from 'node:test';
import assert from 'node:assert/strict';
import { destroyYouTubePlayer, stopAndClearYouTubePlayer } from './useYouTubePlayer.js';
import { stopAndClearPreviewAudio } from './usePreviewPlayer.js';

test('closing a YouTube source stops and clears the existing IFrame player', () => {
  const calls = [];
  const player = {
    stopVideo: () => calls.push('stop'),
    clearVideo: () => calls.push('clear'),
    destroy: () => calls.push('destroy'),
  };

  stopAndClearYouTubePlayer(player);
  assert.deepEqual(calls, ['stop', 'clear']);

  destroyYouTubePlayer(player);
  assert.deepEqual(calls, ['stop', 'clear', 'stop', 'clear', 'destroy']);
});

test('closing an Apple preview pauses and unloads its audio resource', () => {
  const calls = [];
  const audio = {
    currentTime: 18,
    pause: () => calls.push('pause'),
    removeAttribute: (name) => calls.push(`remove:${name}`),
    load: () => calls.push('load'),
  };

  stopAndClearPreviewAudio(audio);
  assert.equal(audio.currentTime, 0);
  assert.deepEqual(calls, ['pause', 'remove:src', 'load']);
});
