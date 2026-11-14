import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import PageHeader from '../../components/common/PageHeader';
import DiscoverTrackCard from '../discover/DiscoverTrackCard';
import { useAudio } from '../../hooks/useAudio';
import { getFavourites, removeFavourite } from '../../services/userLibraryService';

export default function Favourites() {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const [favourites, setFavourites] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    getFavourites()
      .then((result) => { if (isCurrent) setFavourites(Array.isArray(result) ? result : []); })
      .catch((requestError) => {
        if (isCurrent) setError(requestError.response?.data?.error || 'Unable to load your favourites.');
      })
      .finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, []);

  const handleToggleFavourite = async (track) => {
    try {
      await removeFavourite(track.spotifyId);
      setFavourites((previous) => previous.filter((item) => item.spotifyId !== track.spotifyId));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to remove this favourite.');
    }
  };

  return (
    <main className="dashboard-page">
      <PageHeader title="Favourites" subtitle="Tracks you have saved from the music catalog." />
      {error && <ErrorMessage title="Favourites unavailable">{error}</ErrorMessage>}
      {isLoading ? <LoadingSkeleton count={5} />
        : favourites.length ? (
          <div className="row row-cols-2 row-cols-lg-3 row-cols-xl-4 g-3">
            {favourites.map((track) => (
              <div className="col" key={track._id}>
                <DiscoverTrackCard
                  track={track}
                  tracks={favourites}
                  playlists={[]}
                  isAuthenticated
                  showPlaylistAction={false}
                  showFavouriteAction
                  isFavourite
                  currentTrack={currentTrack}
                  isPlaying={isPlaying}
                  activeDropdown={null}
                  onPlayTrack={playTrack}
                  onTogglePlay={togglePlay}
                  onToggleDropdown={() => {}}
                  onAddToPlaylist={() => {}}
                  onToggleFavourite={handleToggleFavourite}
                />
              </div>
            ))}
          </div>
        ) : error ? null : (
          <EmptyState icon={<Heart size={20} />} title="No favourites yet" description="Save tracks from Explore to keep them close." />
        )}
    </main>
  );
}
