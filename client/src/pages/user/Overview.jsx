import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Heart, ListMusic, Music2 } from 'lucide-react';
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
import { getOverview } from '../../services/userLibraryService';
import { getMusicDataMetadata, getTrendingTracks } from '../../services/musicService';
import { getFriendlyMusicError } from '../../utils/musicErrors';
import { useAudio } from '../../hooks/useAudio';
import { useAuth } from '../../hooks/useAuth';
import DiscoverTrackCard from '../discover/DiscoverTrackCard';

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

  const totals = overview?.totals;
  const retryTrending = () => {
    if (retryInFlightRef.current || isLoadingTrending) return;
    retryInFlightRef.current = true;
    setTrendingError('');
    setIsLoadingTrending(true);
    setTrendingRetry((value) => value + 1);
  };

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
            <div className="row row-cols-2 row-cols-lg-3 row-cols-xl-5 g-3">
              {trending.map((track) => (
                <div className="col" key={track.spotifyId}>
                  <DiscoverTrackCard
                    track={track}
                    tracks={trending}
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
