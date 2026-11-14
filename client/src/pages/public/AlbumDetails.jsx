import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Play } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import MusicLoadingState from '../../components/common/MusicLoadingState';
import MusicDataNotice from '../../components/common/MusicDataNotice';
import { useAudio } from '../../hooks/useAudio';
import { getAlbumDetails, getMusicDataMetadata } from '../../services/musicService';
import { getFriendlyMusicError } from '../../utils/musicErrors';

const formatTrackDuration = (durationMs) => {
  if (!Number.isFinite(durationMs)) return '—';
  const seconds = Math.floor(durationMs / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export default function AlbumDetails() {
  const { albumId } = useParams();
  const { playTrack } = useAudio();
  const [album, setAlbum] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedAlbumId, setLoadedAlbumId] = useState(null);
  const [retry, setRetry] = useState(0);
  const [dataSource, setDataSource] = useState('provider');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const forceRefreshRef = useRef(false);

  useEffect(() => {
    let current = true;
    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;
    getAlbumDetails(albumId, { forceRefresh })
      .then((result) => { if (current) { setAlbum(result); setError(''); setDataSource(getMusicDataMetadata(result).source); setLoading(false); setLoadedAlbumId(albumId); setIsRefreshing(false); } })
      .catch((requestError) => { if (current) { setError(getFriendlyMusicError(requestError)); setLoading(false); setLoadedAlbumId(albumId); setIsRefreshing(false); } });
    return () => { current = false; };
  }, [albumId, retry]);

  if (loading || loadedAlbumId !== albumId) return <main className="public-page container-xxl"><MusicLoadingState message="Fetching album details…" cards={0} /></main>;
  const hasCurrentAlbum = String(album?.id) === String(albumId);
  if (!hasCurrentAlbum) return <main className="public-page container-xxl">{error ? <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isRefreshing} onClick={() => { forceRefreshRef.current = true; setIsRefreshing(true); setError(''); setRetry((value) => value + 1); }}>Retry</Button>}>{error}</ErrorMessage> : <EmptyState title="Album not found" description="The album is not available in the current catalog." />}</main>;

  return (
    <main className="public-page container-xxl album-details-page">
      <Link className="back-link" to="/explore"><ArrowLeft size={16} /> Back to explore</Link>
      <PageHeader title="Album details" subtitle="Album and track metadata supplied by Apple’s catalog." />
      {isRefreshing ? <MusicDataNotice refreshing /> : <MusicDataNotice source={dataSource} />}
      {error && <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" disabled={isRefreshing} onClick={() => { forceRefreshRef.current = true; setIsRefreshing(true); setError(''); setRetry((value) => value + 1); }}>Retry</Button>}>{error} Showing previously loaded album details.</ErrorMessage>}
      <section className="album-hero">
        <img src={album.artwork || '/music-artwork-placeholder.svg'} alt={`${album.title} artwork`} onError={(event) => { event.currentTarget.src = '/music-artwork-placeholder.svg'; }} />
        <div><span className="detail-eyebrow">{album.genre || 'Album'}</span><h2>{album.title}</h2><p>{album.artistId ? <Link to={`/artists/${album.artistId}`}>{album.artist}</Link> : album.artist}</p><dl><div><dt>Release date</dt><dd>{album.releaseDate || '—'}</dd></div><div><dt>Catalog tracks</dt><dd>{album.trackCount || album.tracks.length}</dd></div></dl>{album.albumViewUrl && <a className="btn btn-outline-light sonix-btn" href={album.albumViewUrl} target="_blank" rel="noreferrer">Open in Apple Music <ExternalLink size={15} /></a>}</div>
      </section>
      <section className="admin-panel album-track-panel"><div className="admin-panel-heading"><div><h2>Tracks</h2><p>Full-length playback is attempted through a matched, embeddable YouTube video; Apple previews are opt-in fallbacks.</p></div></div>
        <DataTable className="admin-table" caption={`Tracks on ${album.title}`} rows={album.tracks} columns={[
          { key: 'title', header: 'Track', render: (track) => <span className="admin-track-cell">{track.title}<small>{track.artist}</small></span> },
          { key: 'duration', header: 'Duration', render: (track) => formatTrackDuration(track.durationMs) },
          { key: 'play', header: 'Playback', render: (track) => <Button variant="outline-light" size="sm" onClick={() => playTrack(track, album.tracks)}><Play size={15} /> Play</Button> },
        ]} emptyMessage="No tracks were returned for this album." />
      </section>
      <p className="provider-note">Catalog metadata is provided by Apple. Playback source availability and embedding permissions vary by track.</p>
    </main>
  );
}
