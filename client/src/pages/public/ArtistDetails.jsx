import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Music2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAudio } from '../../hooks/useAudio';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Button from '../../components/common/Button';
import MusicLoadingState from '../../components/common/MusicLoadingState';
import MusicDataNotice from '../../components/common/MusicDataNotice';
import PageHeader from '../../components/common/PageHeader';
import DiscoverTrackCard from '../discover/DiscoverTrackCard';
import { getArtistDetails, getMusicDataMetadata } from '../../services/musicService';
import { getFriendlyMusicError } from '../../utils/musicErrors';

export default function ArtistDetails() {
  const { artistId } = useParams();
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const [artist, setArtist] = useState(null);
  const [loadedArtistId, setLoadedArtistId] = useState(null);
  const [error, setError] = useState('');
  const [dataSource, setDataSource] = useState('provider');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const forceRefreshRef = useRef(false);
  const [retryCount, setRetryCount] = useState(0);
  const isLoading = loadedArtistId !== artistId;

  useEffect(() => {
    let isCurrent = true;

    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;
    getArtistDetails(artistId, { forceRefresh })
      .then((result) => {
        if (isCurrent) {
          setArtist(result);
          setError('');
          setDataSource(getMusicDataMetadata(result).source);
          setLoadedArtistId(artistId);
          setIsRefreshing(false);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(getFriendlyMusicError(requestError));
          setLoadedArtistId(artistId);
          setIsRefreshing(false);
        }
      });

    return () => { isCurrent = false; };
  }, [artistId, retryCount]);

  if (isLoading) {
    return (
      <main className="public-page container-xxl" role="status">
        <MusicLoadingState message="Fetching artist details…" cards={0} />
      </main>
    );
  }

  const hasCurrentArtist = String(artist?.id) === String(artistId);

  if (!hasCurrentArtist) {
    return (
      <main className="public-page container-xxl">
        {error ? (
          <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isRefreshing} onClick={() => { forceRefreshRef.current = true; setIsRefreshing(true); setError(''); setRetryCount((count) => count + 1); }}>Retry</Button>}>{error}</ErrorMessage>
        ) : (
          <EmptyState icon={<Music2 size={22} />} title="Artist not found" description="This artist is not available in the current catalog." />
        )}
        <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
      </main>
    );
  }

  return (
    <main className="public-page container-xxl">
      <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
      <PageHeader title={artist.name} subtitle={artist.genre ? `${artist.genre} · Artist details from Apple’s catalog` : 'Artist details from Apple’s catalog'} />
      {isRefreshing ? <MusicDataNotice refreshing /> : <MusicDataNotice source={dataSource} />}
      {error && <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isRefreshing} onClick={() => { forceRefreshRef.current = true; setIsRefreshing(true); setError(''); setRetryCount((count) => count + 1); }}>Retry</Button>}>{error} Showing previously loaded artist details.</ErrorMessage>}
      {artist.artistViewUrl && (
        <a className="provider-text-link" href={artist.artistViewUrl} target="_blank" rel="noreferrer">
          View artist on Apple Music <ExternalLink size={14} />
        </a>
      )}

      <section className="artist-tracks-section">
        <h2 className="public-section-title">Tracks in the iTunes catalog</h2>
        {artist.tracks.length ? (
          <div className="row row-cols-2 row-cols-sm-3 row-cols-lg-4 row-cols-xxl-5 g-3 g-xl-4">
            {artist.tracks.map((track) => (
              <div className="col" key={track.spotifyId}>
                <DiscoverTrackCard
                  track={track}
                  tracks={artist.tracks}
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
        ) : (
          <EmptyState icon={<Music2 size={22} />} title="No tracks listed" description="The provider did not return catalog tracks for this artist." />
        )}
      </section>
    </main>
  );
}
