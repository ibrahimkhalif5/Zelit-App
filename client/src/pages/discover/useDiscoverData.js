import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as musicService from '../../services/musicService';
import * as playlistService from '../../services/playlistService';
import * as userLibraryService from '../../services/userLibraryService';
import { useAuth } from '../../hooks/useAuth';
import { showError, showSuccess } from '../../utils/alerts';
import { getFriendlyMusicError } from '../../utils/musicErrors';

export const useDiscoverData = () => {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get('q') || '';
  const countryCode = (searchParams.get('country') || '').toUpperCase();
  const genreId = (searchParams.get('genre') || '').toLowerCase();
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
  const [tracks, setTracks] = useState([]);
  const [loadedQuery, setLoadedQuery] = useState(null);
  const [dataSource, setDataSource] = useState('provider');
  const [genreOptions, setGenreOptions] = useState([]);
  const [genreOptionsError, setGenreOptionsError] = useState('');
  const [genreOptionsRetry, setGenreOptionsRetry] = useState(0);
  const [isLoadingGenres, setIsLoadingGenres] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [discoveryMetadata, setDiscoveryMetadata] = useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [favouriteIds, setFavouriteIds] = useState(() => new Set());
  const [favouritesError, setFavouritesError] = useState('');
  const [isLoadingTracks, setIsLoadingTracks] = useState(true);
  const [tracksError, setTracksError] = useState('');
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [requestVersion, setRequestVersion] = useState(0);
  const requestInFlightRef = useRef(false);
  const retryScheduledRef = useRef(false);
  const forceRefreshRef = useRef(false);
  const loadedFilterKeyRef = useRef(null);

  useEffect(() => {
    let isCurrentRequest = true;
    musicService.getGenreOptions()
      .then((options) => {
        if (isCurrentRequest && Array.isArray(options)) {
          setGenreOptions(options);
          setGenreOptionsError('');
        }
      })
      .catch(() => {
        if (isCurrentRequest) setGenreOptionsError('Music categories are temporarily unavailable.');
      })
      .finally(() => {
        if (isCurrentRequest) setIsLoadingGenres(false);
      });
    return () => { isCurrentRequest = false; };
  }, [genreOptionsRetry]);

  useEffect(() => {
    let isCurrentRequest = true;
    const query = searchQuery.trim();
    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;
    let requestStarted = false;
    const filterKey = JSON.stringify([query, countryCode, genreId]);

    const timeoutId = setTimeout(async () => {
      requestStarted = true;
      requestInFlightRef.current = true;
      try {
        const result = query
            ? await musicService.searchTracks(query, { forceRefresh })
            : countryCode
              ? await musicService.getCountryTracks(countryCode, { genre: genreId, page, forceRefresh })
              : genreId
                ? await musicService.getGenreTracks(genreId, { page, forceRefresh })
                : await musicService.getTrendingTracks({ forceRefresh });
        const isPaginatedResult = Boolean(countryCode || genreId) && !query;
        const nextTracks = isPaginatedResult ? result?.tracks : result;

        if (isCurrentRequest) {
          setTracksError('');
          const nextItems = Array.isArray(nextTracks) ? nextTracks : [];
          if (page > 1 && loadedFilterKeyRef.current === filterKey) {
            setTracks((previous) => {
              const seen = new Set(previous.map((track) => track.spotifyId));
              return [...previous, ...nextItems.filter((track) => !seen.has(track.spotifyId))];
            });
          } else {
            setTracks(nextItems);
          }
          setLoadedQuery(query);
          loadedFilterKeyRef.current = filterKey;
          setDataSource(musicService.getMusicDataMetadata(result).source);
          setHasMore(Boolean(isPaginatedResult && result?.hasMore));
          setDiscoveryMetadata(isPaginatedResult ? result : null);
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error('Failed to load music search results:', error);
          setTracksError(getFriendlyMusicError(error));
        }
      } finally {
        if (isCurrentRequest) {
          setIsLoadingTracks(false);
          requestInFlightRef.current = false;
          retryScheduledRef.current = false;
        }
      }
    }, query ? 300 : 0);

    return () => {
      isCurrentRequest = false;
      clearTimeout(timeoutId);
      if (!requestStarted && forceRefresh) {
        forceRefreshRef.current = true;
        retryScheduledRef.current = false;
      }
    };
  }, [searchQuery, countryCode, genreId, page, requestVersion]);

  useEffect(() => {
    let isCurrentRequest = true;

    const fetchPlaylists = async () => {
      if (!isAuthenticated) {
        setPlaylists([]);
        return;
      }

      try {
        const result = await playlistService.getPlaylists();
        if (isCurrentRequest && Array.isArray(result)) {
          setPlaylists(result);
        }
      } catch (error) {
        console.error('Failed to load playlists:', error);
      }
    };

    fetchPlaylists();
    return () => {
      isCurrentRequest = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    let isCurrentRequest = true;

    const fetchFavourites = async () => {
      if (!isAuthenticated) {
        setFavouriteIds(new Set());
        setFavouritesError('');
        return;
      }

      try {
        const favourites = await userLibraryService.getFavourites();
        if (isCurrentRequest && Array.isArray(favourites)) {
          setFavouriteIds(new Set(favourites.map((favourite) => favourite.spotifyId)));
          setFavouritesError('');
        }
      } catch (error) {
        if (isCurrentRequest) {
          setFavouritesError(error.response?.data?.error || 'Unable to load favourites.');
        }
      }
    };

    fetchFavourites();
    return () => { isCurrentRequest = false; };
  }, [isAuthenticated]);

  const handleAddToPlaylist = async (playlistId, track) => {
    try {
      await playlistService.addTrack(playlistId, track);
      await showSuccess('Track added', 'The track was added to your playlist.');
      setActiveDropdown(null);
    } catch (error) {
      await showError('Could not add track', error.response?.data?.error || error.message || 'Try again.');
    }
  };

  const clearSearch = () => {
    setIsLoadingTracks(true);
    setTracksError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('q');
    nextParams.delete('page');
    setSearchParams(nextParams, { replace: true });
    setActiveDropdown(null);
  };

  const handleToggleFavourite = async (track) => {
    const isFavourite = favouriteIds.has(track.spotifyId);
    try {
      if (isFavourite) {
        await userLibraryService.removeFavourite(track.spotifyId);
        setFavouriteIds((previous) => {
          const next = new Set(previous);
          next.delete(track.spotifyId);
          return next;
        });
      } else {
        await userLibraryService.addFavourite(track);
        setFavouriteIds((previous) => new Set(previous).add(track.spotifyId));
      }
      setFavouritesError('');
    } catch (error) {
      setFavouritesError(error.response?.data?.error || 'Unable to update this favourite.');
    }
  };

  const handleSearchChange = (event) => {
    setIsLoadingTracks(true);
    setTracksError('');
    const nextQuery = event.target.value;
    const nextParams = new URLSearchParams();
    if (nextQuery) nextParams.set('q', nextQuery);
    setSearchParams(nextParams, { replace: true });
  };

  const selectCountry = (nextCountryCode) => {
    setIsLoadingTracks(true);
    setTracksError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('q');
    nextParams.delete('page');
    if (nextCountryCode) nextParams.set('country', nextCountryCode);
    else nextParams.delete('country');
    setSearchParams(nextParams, { replace: true });
    setActiveDropdown(null);
  };

  const selectGenre = (nextGenreId) => {
    setIsLoadingTracks(true);
    setTracksError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('q');
    nextParams.delete('page');
    if (nextGenreId) nextParams.set('genre', nextGenreId);
    else nextParams.delete('genre');
    setSearchParams(nextParams, { replace: true });
    setActiveDropdown(null);
  };

  const loadMoreTracks = () => {
    if (!hasMore || isLoadingTracks) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('page', String(page + 1));
    setIsLoadingTracks(true);
    setTracksError('');
    setSearchParams(nextParams, { replace: true });
  };

  const clearFilters = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('country');
    nextParams.delete('genre');
    nextParams.delete('page');
    setIsLoadingTracks(true);
    setTracksError('');
    setSearchParams(nextParams, { replace: true });
  };

  const retryGenreOptions = () => {
    setIsLoadingGenres(true);
    setGenreOptionsError('');
    setGenreOptionsRetry((version) => version + 1);
  };

  const retryMusicRequest = () => {
    if (requestInFlightRef.current || retryScheduledRef.current) return;
    retryScheduledRef.current = true;
    forceRefreshRef.current = true;
    setTracksError('');
    setIsLoadingTracks(true);
    setRequestVersion((version) => version + 1);
  };

  return {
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
    hasMore,
    discoveryMetadata,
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
  };
};
