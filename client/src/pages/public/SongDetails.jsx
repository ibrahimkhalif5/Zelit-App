import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Music2, Play } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import MusicLoadingState from '../../components/common/MusicLoadingState';
import MusicDataNotice from '../../components/common/MusicDataNotice';
import PageHeader from '../../components/common/PageHeader';
import { useAudio } from '../../hooks/useAudio';
import { getMusicDataMetadata, getTrackDetails } from '../../services/musicService';
import { getFriendlyMusicError } from '../../utils/musicErrors';

const formatDuration = (durationMs) => {
  if (!Number.isFinite(durationMs)) return null;
  const totalSeconds = Math.floor(durationMs / 1000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
};

export default function SongDetails() {
  const { playTrack } = useAudio();
  const { trackId } = useParams();
  const [track, setTrack] = useState(null);
  const [loadedTrackId, setLoadedTrackId] = useState(null);
  const [error, setError] = useState('');
  const [dataSource, setDataSource] = useState('provider');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const forceRefreshRef = useRef(false);
  const isLoading = loadedTrackId !== trackId;

  useEffect(() => {
    let isCurrent = true;

    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;
    getTrackDetails(trackId, { forceRefresh })
      .then((result) => {
        if (isCurrent) {
          setTrack(result);
          setError('');
          setDataSource(getMusicDataMetadata(result).source);
          setLoadedTrackId(trackId);
          setIsRefreshing(false);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(getFriendlyMusicError(requestError));
          setLoadedTrackId(trackId);
          setIsRefreshing(false);
        }
      });

    return () => { isCurrent = false; };
  }, [trackId, retryCount]);

  if (isLoading) {
    return (
      <main className="public-page container-xxl" role="status">
        <MusicLoadingState message="Fetching track details…" cards={0} />
      </main>
    );
  }

  const hasCurrentTrack = String(track?.trackId) === String(trackId);

  if (!hasCurrentTrack && error) {
    return (
      <main className="public-page container-xxl">
        <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isRefreshing} onClick={() => { forceRefreshRef.current = true; setIsRefreshing(true); setError(''); setRetryCount((count) => count + 1); }}>Retry</Button>}>{error}</ErrorMessage>
        <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
      </main>
    );
  }

  if (!hasCurrentTrack) return <main className="public-page container-xxl"><EmptyState icon={<Music2 size={22} />} title="Track not found" description="This track is not available in the current catalog." /></main>;

  return (
    <main className="public-page container-xxl">
      <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
      <PageHeader title="Track details" subtitle="Catalog information supplied by iTunes Lookup." />
      {isRefreshing ? <MusicDataNotice refreshing /> : <MusicDataNotice source={dataSource} />}
      {error && <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isRefreshing} onClick={() => { forceRefreshRef.current = true; setIsRefreshing(true); setError(''); setRetryCount((count) => count + 1); }}>Retry</Button>}>{error} Showing the previously loaded track details.</ErrorMessage>}
      <section className="song-detail-layout">
        <img
          className="song-detail-artwork"
          src={track.artwork || '/music-artwork-placeholder.svg'}
          alt={`${track.title} artwork`}
          onError={(event) => { event.currentTarget.src = '/music-artwork-placeholder.svg'; }}
        />
        <div className="song-detail-copy">
          {track.genre && <span className="detail-eyebrow">{track.genre}</span>}
          <h2>{track.title}</h2>
          {track.artistId
            ? <Link className="detail-artist-link" to={`/artists/${track.artistId}`}>{track.artist}</Link>
            : <p className="detail-artist-link">{track.artist}</p>}

          <dl className="song-metadata-list">
            {track.album && <div><dt>Album</dt><dd>{track.collectionId ? <Link to={`/albums/${track.collectionId}`}>{track.album}</Link> : track.album}</dd></div>}
            {track.releaseDate && <div><dt>Release date</dt><dd>{track.releaseDate}</dd></div>}
            {formatDuration(track.durationMs) && <div><dt>Duration</dt><dd>{formatDuration(track.durationMs)}</dd></div>}
            {track.contentAdvisory && <div><dt>Advisory</dt><dd>{track.contentAdvisory}</dd></div>}
          </dl>

          {(track.trackId || track.trackViewUrl) && (
            <div className="song-detail-actions">
              {track.trackId && (
                <Button onClick={() => playTrack(track, [track])}>
                  <Play size={16} /> Find full playback
                </Button>
              )}
              {track.trackViewUrl && (
                <a className="btn btn-outline-light sonix-btn provider-link" href={track.trackViewUrl} target="_blank" rel="noreferrer">
                  View on Apple Music <ExternalLink size={16} />
                </a>
              )}
            </div>
          )}
          <p className="provider-note">Track information and artwork are supplied by Apple. Availability varies by region.</p>
        </div>
      </section>
    </main>
  );
}
