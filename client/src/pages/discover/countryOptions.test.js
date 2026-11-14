import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRY_OPTIONS, getCountryFlag } from './countryOptions.js';

test('country selector uses the full unique ISO 3166-1 alpha-2 English dataset', () => {
  const codes = COUNTRY_OPTIONS.map((country) => country.code);
  assert.ok(codes.length >= 249);
  assert.equal(new Set(codes).size, codes.length);
  assert.ok(COUNTRY_OPTIONS.some((country) => country.code === 'KE' && country.name === 'Kenya'));
  assert.ok(COUNTRY_OPTIONS.some((country) => country.code === 'ZW' && country.name === 'Zimbabwe'));
  for (const code of ['SO', 'NG', 'ET', 'MX', 'US', 'CA', 'GB', 'IN', 'ZA']) {
    assert.ok(COUNTRY_OPTIONS.some((country) => country.code === code), `${code} must be present in the ISO dataset`);
  }
  assert.deepEqual(COUNTRY_OPTIONS.map((country) => country.name), [...COUNTRY_OPTIONS.map((country) => country.name)].sort((a, b) => a.localeCompare(b, 'en')));
  assert.equal(getCountryFlag('MX'), '🇲🇽');
});
