import { useAudio } from '../hooks/useAudio';
import { useAuth } from '../hooks/useAuth';
import { useDiscoverData } from './discover/useDiscoverData';
import DiscoverSearch from './discover/DiscoverSearch';
import CountrySelector from './discover/CountrySelector';
import GenreSelector from './discover/GenreSelector';
import { COUNTRY_OPTIONS } from './discover/countryOptions';
import DiscoverTrackCard from './discover/DiscoverTrackCard';
import EmptyState from '../components/common/EmptyState';
import ErrorMessage from '../components/common/ErrorMessage';
import MusicLoadingState from '../components/common/MusicLoadingState';
import MusicDataNotice from '../components/common/MusicDataNotice';
import PageHeader from '../components/common/PageHeader';
import Button from '../components/common/Button';
import { Disc, RefreshCw, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Discover() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    tracks,
    loadedQuery,
    dataSource,
    playlists,
    favouriteIds,
    favouritesError,
    searchQuery,
    countryCode,
    genreId,
    genreOptions,
    genreOptionsError,
    isLoadingGenres,
    retryGenreOptions,
    discoveryMetadata,
    hasMore,
    isLoadingTracks,
    tracksError,
    activeDropdown,
    setActiveDropdown,
    handleAddToPlaylist,
    handleToggleFavourite,
    clearSearch,
    handleSearchChange,
    selectCountry,
    selectGenre,
    clearFilters,
    loadMoreTracks,
    retryMusicRequest,
  } = useDiscoverData();
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const selectedCountry = COUNTRY_OPTIONS.find((country) => country.code === countryCode);
  const selectedGenre = genreOptions.find((genre) => genre.id === genreId);
  const genreRanking = discoveryMetadata?.ranking;
  const isCatalogRankedGenre = genreRanking?.mode === 'catalog-relevance'
    || Boolean(selectedGenre && !genreRanking && !selectedGenre.hasGlobalChart);
  const catalogMarketNames = (genreRanking?.catalogMarkets || [])
    .map((code) => COUNTRY_OPTIONS.find((country) => country.code === code)?.name || code);
  const heading = searchQuery.trim()
    ? 'Search results'
    : selectedCountry && selectedGenre
      ? `${selectedGenre.label} Music from ${selectedCountry.name}`
      : selectedCountry
        ? `Music from ${selectedCountry.name}`
        : selectedGenre
          ? `${isCatalogRankedGenre ? 'Explore' : 'Popular'} ${selectedGenre.label} Music Worldwide`
          : 'Popular Music Worldwide';

  const handleSearchSubmit = () => {
    const query = searchQuery.trim();
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/explore');
  };

  const handleClearSearch = () => {
    clearSearch();
    navigate('/explore');
  };

  return (
    <main className="discover-page container-xxl">
      <PageHeader
        title={heading}
        subtitle={searchQuery.trim()
          ? 'Results from the iTunes Search catalog.'
          : selectedCountry
            ? `Tracks by artists with a verified ${selectedCountry.name} origin${selectedGenre ? ` and provider genre metadata for ${selectedGenre.label}` : ''}. No listener-country chart is used as proof of origin.`
            : selectedGenre
              ? (isCatalogRankedGenre
                ? `Provider genre-matched catalog results from ${catalogMarketNames.join(', ') || 'available storefronts'}, ordered by search relevance; no global chart rank is implied.`
                : 'Worldwide chart-ranked tracks matching provider genre metadata, with multi-market catalog matches added where available.')
              : 'Worldwide popular tracks ordered by the provider’s actual chart rank.'}
        action={(
          <button
            className="btn btn-outline-light sonix-btn"
            type="button"
            onClick={retryMusicRequest}
            disabled={isLoadingTracks}
            aria-busy={isLoadingTracks}
          >
            <RefreshCw className={isLoadingTracks ? 'music-refresh-icon is-refreshing' : 'music-refresh-icon'} size={17} aria-hidden="true" />
            {isLoadingTracks ? 'Refreshing…' : 'Refresh Music'}
          </button>
        )}
      />
      <div className="discover-country-row">
        <div>
          <p className="discover-section-eyebrow">Music filters</p>
          <p className="discover-country-help">Country uses verified artist origin; genre uses provider-supplied metadata.</p>
        </div>
        <div className="discover-filter-controls">
          <div className="discover-filter-field">
            <span className="discover-filter-label">Country</span>
            <CountrySelector selectedCountry={countryCode} onSelect={selectCountry} />
          </div>
          <div className="discover-filter-field">
            <span className="discover-filter-label">Genre</span>
            <GenreSelector genres={genreOptions} selectedGenre={genreId} onSelect={selectGenre} disabled={isLoadingGenres || Boolean(genreOptionsError)} />
          </div>
          {(countryCode || genreId) && <Button variant="outline-light" size="sm" className="discover-clear-filters" onClick={clearFilters}>Clear filters</Button>}
          {genreOptionsError && <p className="genre-options-error" role="alert">{genreOptionsError} <button type="button" onClick={retryGenreOptions}>Retry</button></p>}
        </div>
      </div>
      <DiscoverSearch
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onClearSearch={handleClearSearch}
        onSubmitSearch={handleSearchSubmit}
      />

      {favouritesError && <ErrorMessage title="Favourite action unavailable">{favouritesError}</ErrorMessage>}
      {countryCode && discoveryMetadata?.originCoverage && (
        <p className="discover-origin-coverage" role="status">
          Verified artist origins: {discoveryMetadata.originCoverage.verifiedArtists}.
          {discoveryMetadata.originCoverage.unknownArtists > 0 && ` ${discoveryMetadata.originCoverage.unknownArtists} unknown origins were not guessed.`}
          {discoveryMetadata.originCoverage.conflictingArtists > 0 && ` ${discoveryMetadata.originCoverage.conflictingArtists} conflicting origin records were excluded.`}
          {!discoveryMetadata.originCoverage.wikidataAvailable && ' Wikidata enrichment was unavailable; MusicBrainz evidence only was used.'}
        </p>
      )}

      {isLoadingTracks && tracks.length === 0 ? (
        <MusicLoadingState message="Fetching music for you…" cards={8} />
      ) : (
        <>
          {isLoadingTracks && tracks.length > 0
            ? <MusicDataNotice refreshing />
            : <MusicDataNotice source={dataSource} />}
          {tracks.length > 0 && !countryCode && loadedQuery !== null && loadedQuery !== searchQuery.trim() && (
            <p className="music-previous-query-note" role="status">Your previous results are still shown while we fetch this search.</p>
          )}
          {tracksError && (
            <ErrorMessage title="Music is temporarily unavailable" action={<button className="btn btn-outline-light sonix-btn btn-sm" type="button" onClick={retryMusicRequest} disabled={isLoadingTracks}>Retry</button>}>
              {tracksError}{tracks.length > 0 ? ' Your previously loaded music is still available.' : ''}
            </ErrorMessage>
          )}
          {tracks.length > 0 ? (
            <div className="row row-cols-2 row-cols-sm-3 row-cols-lg-4 row-cols-xxl-5 g-3 g-xl-4">
              {tracks.map((track) => (
                <div className="col" key={track.spotifyId}>
                  <DiscoverTrackCard
                    track={track}
                    tracks={tracks}
                    playlists={playlists}
                    isAuthenticated={isAuthenticated}
                    showFavouriteAction={isAuthenticated}
                    isFavourite={favouriteIds.has(track.spotifyId)}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    activeDropdown={activeDropdown}
                    onPlayTrack={playTrack}
                    onTogglePlay={togglePlay}
                    onToggleDropdown={setActiveDropdown}
                    onAddToPlaylist={handleAddToPlaylist}
                    onToggleFavourite={handleToggleFavourite}
                  />
                </div>
              ))}
            </div>
          ) : tracksError ? null : isLoadingTracks ? null : (
            <EmptyState
              icon={searchQuery.trim() ? <Search size={22} /> : <Disc size={22} />}
              title={selectedCountry ? `No verified catalog matches for ${selectedCountry.name}` : selectedGenre ? `No ${selectedGenre.label} catalog matches found` : searchQuery.trim() ? 'No matches found' : 'No worldwide chart entries available'}
              description={selectedCountry
                ? discoveryMetadata?.originCoverage?.verifiedArtists === 0 && discoveryMetadata?.originCoverage?.unknownArtists > 0
                  ? 'Artist origins could not be verified for these candidates. Zelit does not guess nationality; try again later or clear the country filter.'
                  : `No returned tracks matched verified artist origin${selectedGenre ? ` and ${selectedGenre.label} metadata` : ''}. Playback availability is handled separately.`
                : selectedGenre
                ? 'No tracks with matching provider-supplied genre metadata were returned. Try a related category or clear filters.'
                : searchQuery.trim()
                ? `No songs or artists found for “${searchQuery.trim()}”. Try another search.`
                : 'The worldwide chart did not return any entries right now.'}
            />
          )}
          {hasMore && <div className="discover-load-more"><Button variant="outline-light" onClick={loadMoreTracks} disabled={isLoadingTracks}>{isLoadingTracks ? 'Fetching more…' : 'Load more music'}</Button></div>}
        </>
      )}
    </main>
  );
}
