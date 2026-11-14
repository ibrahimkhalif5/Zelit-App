const isoCountries = require('i18n-iso-countries');

const COUNTRY_NAMES = isoCountries.getNames('en', { select: 'official' });
const COUNTRY_CODES = new Set(Object.keys(COUNTRY_NAMES));

exports.getIsoCountryNames = () => ({ ...COUNTRY_NAMES });
exports.isIsoCountryCode = (value) => COUNTRY_CODES.has(String(value || '').toUpperCase());
exports.getIsoCountryName = (value) => COUNTRY_NAMES[String(value || '').toUpperCase()] || null;
