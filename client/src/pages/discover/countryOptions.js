import isoCountries from 'i18n-iso-countries';
import englishLocale from 'i18n-iso-countries/langs/en.json' with { type: 'json' };

isoCountries.registerLocale(englishLocale);

const countryNames = isoCountries.getNames('en', { select: 'official' });

export const COUNTRY_OPTIONS = Object.entries(countryNames)
  .map(([code, name]) => ({ code, name }))
  .sort((left, right) => left.name.localeCompare(right.name, 'en'));

export const getCountryFlag = (code) => String(code || '')
  .toUpperCase()
  .replace(/./g, (letter) => String.fromCodePoint(letter.charCodeAt(0) + 127397));
