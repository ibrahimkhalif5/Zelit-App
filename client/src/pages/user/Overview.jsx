import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Heart, ListMusic, Music2, RotateCcw, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import MusicLoadingState from '../../components/common/MusicLoadingState';
import MusicDataNotice from '../../components/common/MusicDataNotice';
import PageHeader from '../../components/common/PageHeader';
import { getFavourites, getOverview } from '../../services/userLibraryService';
import { getMusicDataMetadata, getTrendingTracks, searchTracks } from '../../services/musicService';
import { getFriendlyMusicError } from '../../utils/musicErrors';
import { useAudio } from '../../hooks/useAudio';
import { useAuth } from '../../hooks/useAuth';
import DiscoverTrackCard from '../discover/DiscoverTrackCard';
import { confirmAction } from '../../utils/alerts';
import {
  getPersonalizedRecommendationsEnabled,
  setPersonalizedRecommendationsEnabled,
} from '../../utils/recommendationPreferences';
import { filterRecommendationTracks, getRecommendationQuery } from '../../utils/recommendations';

const formatPlayedAt = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

export default function Overview() {
  const { user } = useAuth();
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const [overview, setOverview] = useState(null);
  const [trending, setTrending] = useState([]);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState('');
  const [trendingError, setTrendingError] = useState('');
  const [trendingRetry, setTrendingRetry] = useState(0);
  const [isLoadingTrending, setIsLoadingTrending] = useState(true);
  const [trendingSource, setTrendingSource] = useState('provider');
  const [favourites, setFavourites] = useState([]);
  const [isLoadingTaste, setIsLoadingTaste] = useState(true);
  const [tasteError, setTasteError] = useState('');
  const [recommendationResult, setRecommendationResult] = useState(null);
  const [recommendationsRetry, setRecommendationsRetry] = useState(0);
  const [recommendationsEnabled, setRecommendationsEnabled] = useState(getPersonalizedRecommendationsEnabled);
  const retryInFlightRef = useRef(false);

  useEffect(() => {
    let isCurrent = true;
    getOverview()
      .then((result) => { if (isCurrent) setOverview(result); })
      .catch((error) => {
        if (isCurrent) setOverviewError(error.response?.data?.error || 'Unable to load your dashboard data.');
      })
      .finally(() => { if (isCurrent) setIsLoadingOverview(false); });
    return () => { isCurrent = false; };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    getFavourites()
      .then((result) => {
        if (!Array.isArray(result)) throw new TypeError('The favourites response was invalid.');
        if (isCurrent) {
          setFavourites(result);
          setTasteError('');
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setTasteError(error.response?.data?.error || 'Unable to load favourites for personalized picks.');
        }
      })
      .finally(() => { if (isCurrent) setIsLoadingTaste(false); });
    return () => { isCurrent = false; };
  }, []);

  useEffect(() => {
    let isCurrent = true;
    getTrendingTracks({ forceRefresh: trendingRetry > 0 })
      .then((result) => {
        if (isCurrent) {
          setTrending(Array.isArray(result) ? result.slice(0, 5) : []);
          setTrendingSource(getMusicDataMetadata(result).source);
          setTrendingError('');
        }
      })
      .catch((error) => {
        if (isCurrent) setTrendingError(getFriendlyMusicError(error));
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoadingTrending(false);
          retryInFlightRef.current = false;
        }
      });
    return () => { isCurrent = false; };
  }, [trendingRetry]);

  const recommendationQuery = getRecommendationQuery(favourites, overview?.recentHistory || []);
  const recommendationTerm = recommendationQuery?.query || '';
  const recommendationReason = recommendationQuery?.basedOn || '';
  const recommendationRequestKey = `${recommendationTerm}:${recommendationsRetry}`;
  const activeRecommendationResult = recommendationResult?.key === recommendationRequestKey
    ? recommendationResult
    : null;
  const recommendations = activeRecommendationResult?.tracks || [];
  const recommendationsError = activeRecommendationResult?.error || '';
  const isLoadingRecommendations = Boolean(
    recommendationsEnabled
    && !isLoadingTaste
    && !isLoadingOverview
    && recommendationTerm
    && !activeRecommendationResult,
  );

  useEffect(() => {
    if (!recommendationsEnabled || isLoadingTaste || isLoadingOverview || !recommendationTerm) {
      return undefined;
    }

    let isCurrent = true;
    searchTracks(recommendationTerm)
      .then((result) => {
        if (!Array.isArray(result)) throw new TypeError('The recommendation search response was invalid.');
        if (isCurrent) {
          setRecommendationResult({
            key: recommendationRequestKey,
            tracks: filterRecommendationTracks(
              result,
              [...favourites, ...(overview?.recentHistory || [])],
            ).slice(0, 5),
            error: '',
          });
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setRecommendationResult({
            key: recommendationRequestKey,
            tracks: [],
            error: getFriendlyMusicError(error),
          });
        }
      });
    return () => { isCurrent = false; };
  }, [
    favourites,
    isLoadingOverview,
    isLoadingTaste,
    overview,
    recommendationReason,
    recommendationRequestKey,
    recommendationTerm,
    recommendationsEnabled,
    recommendationsRetry,
  ]);

  const totals = overview?.totals;
  const retryTrending = () => {
    if (retryInFlightRef.current || isLoadingTrending) return;
    retryInFlightRef.current = true;
    setTrendingError('');
    setIsLoadingTrending(true);
    setTrendingRetry((value) => value + 1);
  };

  const resetRecommendations = async () => {
    const confirmation = await confirmAction({
      title: 'Reset personalized recommendations?',
      text: 'This pauses personalized picks and returns discovery to the regular charts. Your listening history and favourites will stay saved.',
      confirmText: 'Reset recommendations',
    });
    if (!confirmation.isConfirmed) return;

    try {
      setPersonalizedRecommendationsEnabled(false);
      setRecommendationsEnabled(false);
      setRecommendationResult(null);
    } catch (error) {
      setRecommendationResult({
        key: recommendationRequestKey,
        tracks: [],
        error: error.message || 'Unable to reset personalized recommendations.',
      });
    }
  };

  const renderTrackGrid = (items) => (
    <div className="row row-cols-2 row-cols-lg-3 row-cols-xl-5 g-3">
      {items.map((track) => (
        <div className="col" key={track.spotifyId}>
          <DiscoverTrackCard
            track={track}
            tracks={items}
            playlists={[]}
            showPlaylistAction={false}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            activeDropdown={null}
            onPlayTrack={playTrack}
            onTogglePlay={togglePlay}
            onToggleDropdown={() => {}}
            onAddToPlaylist={() => {}}
          />
        </div>
      ))}
    </div>
  );

  return (
    <main className="dashboard-overview">
      <PageHeader
        title={`Welcome back, ${user.username}`}
        subtitle="Your playlists, favourites and recent listening activity in one place."
      />

      {overviewError && <ErrorMessage title="Dashboard data unavailable">{overviewError}</ErrorMessage>}
      <div className="row g-3 dashboard-stat-grid">
        <div className="col-12 col-sm-4">
          <Card className="dashboard-stat-card"><span className="dashboard-stat-icon"><ListMusic size={18} /></span><span className="dashboard-stat-label">Playlists</span><strong>{isLoadingOverview || overviewError ? '—' : totals?.playlists ?? 0}</strong></Card>
        </div>
        <div className="col-12 col-sm-4">
          <Card className="dashboard-stat-card"><span className="dashboard-stat-icon"><Heart size={18} /></span><span className="dashboard-stat-label">Favourites</span><strong>{isLoadingOverview || overviewError ? '—' : totals?.favourites ?? 0}</strong></Card>
        </div>
        <div className="col-12 col-sm-4">
          <Card className="dashboard-stat-card"><span className="dashboard-stat-icon"><Music2 size={18} /></span><span className="dashboard-stat-label">Listening events</span><strong>{isLoadingOverview || overviewError ? '—' : totals?.listeningEvents ?? 0}</strong></Card>
        </div>
      </div>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><span className="section-eyebrow">Your activity</span><h2>Recently played</h2></div>
          <Link className="section-link" to="/dashboard/history">View history <ArrowRight size={15} /></Link>
        </div>
        {isLoadingOverview ? <LoadingSkeleton count={4} />
          : overviewError ? null
          : overview?.recentHistory?.length ? (
            <div className="recent-history-list">
              {overview.recentHistory.map((entry) => (
                <Link className="recent-history-row" to={entry.trackId ? `/tracks/${entry.trackId}` : '/dashboard/history'} key={entry._id}>
                  <img src={entry.artwork || '/music-artwork-placeholder.svg'} alt="" />
                  <span className="recent-history-track"><strong>{entry.title}</strong><small>{entry.artist}</small></span>
                  <time dateTime={entry.playedAt}>{formatPlayedAt(entry.playedAt)}</time>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Music2 size={20} />} title="Nothing played yet" description="Start a track from Explore to build your listening history." action={<Link className="btn btn-primary sonix-btn" to="/dashboard/explore">Explore music <ArrowRight size={15} /></Link>} />
          )}
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="section-eyebrow"><Sparkles size={14} /> Your taste</span>
            <h2>Made for you</h2>
          </div>
          {recommendationsEnabled ? (
            <Button variant="outline-light" size="sm" onClick={resetRecommendations}>
              <RotateCcw size={15} /> Reset recommendations
            </Button>
          ) : (
            <Link className="section-link" to="/dashboard/settings">Turn on in settings <ArrowRight size={15} /></Link>
          )}
        </div>
        {!recommendationsEnabled ? (
          <p className="recommendations-paused" role="status">
            Personalized picks are paused. Your history and favourites have not been changed.
          </p>
        ) : isLoadingOverview || isLoadingTaste ? (
          <MusicLoadingState message="Finding picks from your library…" cards={3} />
        ) : (
          <>
            {tasteError && <ErrorMessage title="Some taste signals are unavailable">{tasteError}</ErrorMessage>}
            {!recommendationTerm ? (
              <EmptyState
                icon={<Sparkles size={20} />}
                title="Save or play a few tracks"
                description="Your favourites and listening history will help us find music that fits your taste."
                action={<Link className="btn btn-primary sonix-btn" to="/dashboard/explore">Explore music <ArrowRight size={15} /></Link>}
              />
            ) : isLoadingRecommendations ? (
              <MusicLoadingState message="Finding picks from your library…" cards={3} />
            ) : recommendationsError ? (
              <ErrorMessage
                title="Personalized picks unavailable"
                action={<Button variant="outline-light" size="sm" disabled={isLoadingRecommendations} onClick={() => setRecommendationsRetry((value) => value + 1)}>Retry</Button>}
              >
                {recommendationsError}
              </ErrorMessage>
            ) : recommendations.length ? (
              <>
                <p className="recommendations-context">
                  Inspired by {recommendationReason === 'genre' ? 'genres' : 'artists'} in your favourites and listening history.
                </p>
                {renderTrackGrid(recommendations)}
              </>
            ) : (
              <EmptyState
                icon={<Sparkles size={20} />}
                title="No new matches yet"
                description="Try saving or playing more music to shape your personalized picks."
              />
            )}
          </>
        )}
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div><span className="section-eyebrow">From the live chart</span><h2>Trending picks</h2></div>
          <Link className="section-link" to="/trending">View chart <ArrowRight size={15} /></Link>
        </div>
        {isLoadingTrending && trending.length === 0 ? <MusicLoadingState message="Fetching music for you…" cards={5} /> : (
          <>
            {isLoadingTrending && trending.length > 0 ? <MusicDataNotice refreshing /> : <MusicDataNotice source={trendingSource} />}
            {trendingError && <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isLoadingTrending} onClick={retryTrending}>Retry</Button>}>
              {trendingError}{trending.length > 0 ? ' Your previously loaded picks are still available.' : ''}
            </ErrorMessage>}
            {trending.length ? (
            renderTrackGrid(trending)
            ) : !trendingError && !isLoadingTrending ? <EmptyState icon={<Music2 size={20} />} title="No chart picks returned" description="The chart did not return tracks right now." /> : null}
          </>
        )}
      </section>

      <div className="dashboard-quick-links">
        <Link to="/dashboard/playlists"><ListMusic size={17} /> Manage playlists</Link>
        <Link to="/dashboard/favourites"><Heart size={17} /> Open favourites</Link>
        <Badge variant="muted">Statistics shown are loaded from your account</Badge>
      </div>
    </main>
  );
}
