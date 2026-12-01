import test from 'node:test';
import assert from 'node:assert/strict';
import { destroyYouTubePlayer, stopAndClearYouTubePlayer } from './useYouTubePlayer.js';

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
