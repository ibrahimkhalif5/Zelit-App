import { Check, ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COUNTRY_OPTIONS, getCountryFlag } from './countryOptions';

export default function CountrySelector({ selectedCountry, onSelect, disabled = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = COUNTRY_OPTIONS.find((country) => country.code === selectedCountry);
  const filteredCountries = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return COUNTRY_OPTIONS.filter((country) => !normalizedQuery
      || country.name.toLocaleLowerCase().includes(normalizedQuery)
      || country.code.toLocaleLowerCase().includes(normalizedQuery));
  }, [query]);

  const handleSelect = (country) => {
    onSelect(country.code);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div className="country-selector">
      <button
        className="country-selector-trigger"
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="country-selector-value">
          {selected ? <>{getCountryFlag(selected.code)} <span>{selected.name}</span></> : 'Explore by country'}
        </span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="country-selector-menu">
          <label className="country-selector-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder="Search countries"
              aria-label="Search countries"
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="country-selector-options" role="listbox" aria-label="Countries">
            {filteredCountries.map((country) => (
              <button
                className={`country-selector-option${selectedCountry === country.code ? ' is-selected' : ''}`}
                type="button"
                role="option"
                aria-selected={selectedCountry === country.code}
                key={country.code}
                onClick={() => handleSelect(country)}
              >
                <span>{getCountryFlag(country.code)}</span>
                <span>{country.name}</span>
                {selectedCountry === country.code && <Check size={15} aria-hidden="true" />}
              </button>
            ))}
            {filteredCountries.length === 0 && <p className="country-selector-empty">No countries found.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
