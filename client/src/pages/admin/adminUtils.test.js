import test from 'node:test';
import assert from 'node:assert/strict';
import { RANGE_OPTIONS, formatDate, formatNumber } from './adminUtils.js';

test('admin date filters expose only supported report windows', () => {
  assert.deepEqual(RANGE_OPTIONS.map(([key]) => key), ['today', '7d', '30d', '90d', 'all']);
});

test('admin display helpers handle empty dates and format real counts', () => {
  assert.equal(formatDate(null), '—');
  assert.equal(formatNumber(1234), new Intl.NumberFormat().format(1234));
  assert.equal(formatNumber(0), '0');
});
