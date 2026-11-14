import { Check, ChevronDown, Music2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

export default function GenreSelector({ genres, selectedGenre, onSelect, disabled = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = genres.find((genre) => genre.id === selectedGenre);
  const filteredGenres = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return genres.filter((genre) => !normalizedQuery
      || genre.label.toLocaleLowerCase().includes(normalizedQuery)
      || genre.id.toLocaleLowerCase().includes(normalizedQuery)
      || genre.aliases.some((alias) => alias.toLocaleLowerCase().includes(normalizedQuery)));
  }, [genres, query]);

  const select = (genreId) => {
    onSelect(genreId);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div className="country-selector genre-selector">
      <button
        className="country-selector-trigger"
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="country-selector-value">
          <Music2 size={16} aria-hidden="true" />
          <span>{selected?.label || 'All genres'}</span>
        </span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="country-selector-menu genre-selector-menu">
          <label className="country-selector-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder="Search genres"
              aria-label="Search genres"
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="country-selector-options" role="listbox" aria-label="Music genres">
            <button className="country-selector-option" type="button" role="option" aria-selected={!selectedGenre} onClick={() => select('')}>
              <span>All genres</span>
              {!selectedGenre && <Check size={15} aria-hidden="true" />}
            </button>
            {filteredGenres.map((genre) => (
              <button
                className={`country-selector-option${selectedGenre === genre.id ? ' is-selected' : ''}`}
                type="button"
                role="option"
                aria-selected={selectedGenre === genre.id}
                key={genre.id}
                onClick={() => select(genre.id)}
              >
                <span>{genre.label}</span>
                {selectedGenre === genre.id && <Check size={15} aria-hidden="true" />}
              </button>
            ))}
            {filteredGenres.length === 0 && <p className="country-selector-empty">No genres found.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
