import test from 'node:test';
import assert from 'node:assert/strict';
import { getFriendlyMusicError } from './musicErrors.js';

test('music provider errors are presented without exposing upstream timeout details', () => {
  assert.equal(getFriendlyMusicError({ response: { status: 504, data: { error: 'Apple Music request timed out.' } } }), 'Music is temporarily unavailable. Please try again.');
  assert.equal(getFriendlyMusicError({ response: { status: 429, data: { code: 'APPLE_RATE_LIMITED' } } }), 'Music services are busy right now. Please try again shortly.');
  assert.equal(getFriendlyMusicError({ response: { status: 404 } }), 'This item is not currently available in the music catalog.');
});
