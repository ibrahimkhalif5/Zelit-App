import { Search, X } from 'lucide-react';

export default function DiscoverSearch({ searchQuery, onSearchChange, onClearSearch, onSubmitSearch }) {
  return (
    <form
      className={`search-wrap input-group${searchQuery ? ' has-query' : ''}`}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmitSearch();
      }}
    >
      <Search className="search-icon" size={20} aria-hidden="true" />
      <input
        className="form-control sonix-input search-input"
        type="search"
        placeholder="Search songs or artists"
        aria-label="Search songs or artists"
        value={searchQuery}
        onChange={onSearchChange}
      />
      {searchQuery && (
        <button
          className="search-clear-button"
          type="button"
          aria-label="Clear search"
          onClick={onClearSearch}
        >
          <X size={18} />
        </button>
      )}
      <button className="search-submit-button" type="submit">Search</button>
    </form>
  );
}
