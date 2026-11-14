import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Headphones, Music2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import DiscoverTrackCard from './discover/DiscoverTrackCard';
import EmptyState from '../components/common/EmptyState';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSkeleton from '../components/common/LoadingSkeleton';
import MusicLoadingState from '../components/common/MusicLoadingState';
import MusicDataNotice from '../components/common/MusicDataNotice';
import { useAudio } from '../hooks/useAudio';
import { getMusicDataMetadata, getTrendingTracks } from '../services/musicService';
import { getFriendlyMusicError } from '../utils/musicErrors';

const GENRES = ['Pop', 'Rock', 'Hip-Hop/Rap', 'Country', 'R&B/Soul', 'Dance'];

export default function Home({ onGetStarted }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const [tracks, setTracks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [dataSource, setDataSource] = useState('provider');
  const [retryCount, setRetryCount] = useState(0);
  const retryInFlightRef = useRef(false);

  useEffect(() => {
    let isCurrent = true;
    getTrendingTracks({ forceRefresh: retryCount > 0 })
      .then((result) => {
        if (isCurrent) {
          setTracks(Array.isArray(result) ? result : []);
          setDataSource(getMusicDataMetadata(result).source);
          setError('');
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(getFriendlyMusicError(requestError));
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
          retryInFlightRef.current = false;
        }
      });

    return () => { isCurrent = false; };
  }, [retryCount]);

  const retryChart = () => {
    if (retryInFlightRef.current || isLoading) return;
    retryInFlightRef.current = true;
    setIsLoading(true);
    setError('');
    setRetryCount((count) => count + 1);
  };

  const renderTracks = (items) => (
    <div className="row row-cols-2 row-cols-sm-3 row-cols-lg-4 row-cols-xxl-5 g-3 g-xl-4">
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

  const spotlight = tracks[0];

  return (
    <main className="home-page">
      <section className="home-hero container-fluid">
        <div className="home-hero-copy">
          <Badge><Headphones size={14} /> A home for your next favorite track</Badge>
          <h1>Find the soundtrack to your next moment.</h1>
          <p>Explore charting music, search a catalog of real releases, and build playlists around what you love.</p>
          <div className="home-hero-actions">
            <Link className="btn btn-primary sonix-btn" to="/explore">
              Explore music <ArrowRight size={18} />
            </Link>
            <Button variant="outline-light" onClick={onGetStarted}>Get started</Button>
          </div>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <div className="hero-art-glow" />
          <img src="/home.png" alt="" />
          <div className="hero-art-caption"><span className="hero-caption-dot" /> Discover something new</div>
        </div>
      </section>

      <div className="home-content container-xxl">
        <section className="home-section">
          <div className="home-section-heading">
            <div>
              <span className="section-eyebrow">Deezer · Worldwide</span>
              <h2>Trending right now</h2>
              <p>Tracks currently ranked in the worldwide Deezer chart.</p>
            </div>
            <Link className="section-link" to="/trending">View chart <ArrowUpRight size={16} /></Link>
          </div>

          {isLoading && tracks.length === 0 ? <MusicLoadingState message="Fetching music for you…" cards={5} /> : (
            <>
              <MusicDataNotice source={dataSource} refreshing={isLoading && tracks.length > 0} />
              {error && <ErrorMessage title="Music is temporarily unavailable" action={<Button variant="outline-light" size="sm" onClick={retryChart} disabled={isLoading}>Retry</Button>}>
                {error}{tracks.length > 0 ? ' Your previously loaded chart is still available.' : ''}
              </ErrorMessage>}
              {tracks.length ? renderTracks(tracks.slice(0, 5))
                : !isLoading && !error && <EmptyState icon={<Music2 size={20} />} title="No chart entries returned" description="Apple’s chart did not return tracks right now." />}
            </>
          )}
        </section>

        {spotlight && (
          <section className="home-section">
            <div className="home-section-heading">
              <div>
                <span className="section-eyebrow">From the worldwide chart</span>
                <h2>Global chart spotlight</h2>
              </div>
            </div>
            <Card className="chart-spotlight-card">
              <img
                className="spotlight-artwork"
                src={spotlight.artwork || '/music-artwork-placeholder.svg'}
                alt={`${spotlight.title} artwork`}
                onError={(event) => { event.currentTarget.src = '/music-artwork-placeholder.svg'; }}
              />
              <div className="spotlight-copy">
                <Badge variant="muted">Chart rank #{spotlight.chartRank}</Badge>
                <h3>{spotlight.title}</h3>
                {spotlight.artistId
                  ? <Link to={`/artists/${spotlight.artistId}`}>{spotlight.artist}</Link>
                  : <p>{spotlight.artist}</p>}
                <div className="spotlight-actions">
                  {spotlight.trackId && (
                    <Link className="btn btn-primary sonix-btn" to={`/tracks/${spotlight.trackId}`}>
                      Track details <ArrowRight size={16} />
                    </Link>
                  )}
                  {spotlight.trackViewUrl && (
                    <a className="provider-text-link" href={spotlight.trackViewUrl} target="_blank" rel="noreferrer">
                      Apple Music <ArrowUpRight size={15} />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          </section>
        )}

        <section className="home-section">
          <div className="home-section-heading">
            <div>
              <span className="section-eyebrow">Keep exploring</span>
              <h2>More worldwide chart picks</h2>
              <p>Additional entries from the same provider-ranked global chart.</p>
            </div>
          </div>
          {isLoading && tracks.length === 0 ? <LoadingSkeleton count={5} />
            : tracks.length > 5 && renderTracks(tracks.slice(5, 10))}
        </section>

        <section className="home-section genre-section">
          <div className="home-section-heading">
            <div>
              <span className="section-eyebrow">Search the catalog</span>
              <h2>Explore by genre</h2>
              <p>Choose a genre to search real iTunes catalog results.</p>
            </div>
          </div>
          <div className="genre-chip-list">
            {GENRES.map((genre) => (
              <Link className="genre-chip" to={`/search?q=${encodeURIComponent(genre)}`} key={genre}>
                {genre} <ArrowUpRight size={15} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
