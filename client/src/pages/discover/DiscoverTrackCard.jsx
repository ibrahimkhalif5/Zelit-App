import { FolderHeart, Heart, Pause, Play, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';

export default function DiscoverTrackCard({
  track,
  tracks,
  playlists,
  currentTrack,
  isPlaying,
  activeDropdown,
  isAuthenticated = false,
  showPlaylistAction = true,
  showFavouriteAction = false,
  isFavourite = false,
  onPlayTrack,
  onTogglePlay,
  onToggleDropdown,
  onAddToPlaylist,
  onToggleFavourite,
}) {
  const isCurrentTrack = currentTrack?.spotifyId === track.spotifyId;
  const isThisTrackPlaying = isCurrentTrack && isPlaying;
  const hasResolvedPlayback = ['youtube', 'direct_audio', 'apple_preview'].includes(track.playback?.source);

  return (
    <Card as="article" className="track-card">
      <img
        className="track-artwork"
        src={track.artwork || '/music-artwork-placeholder.svg'}
        alt={`${track.title} artwork`}
        onError={(event) => {
          event.currentTarget.onerror = null;
          event.currentTarget.src = '/music-artwork-placeholder.svg';
        }}
      />
      {track.trackId
        ? <Link className="track-title track-detail-link" to={`/tracks/${track.trackId}`}>{track.title}</Link>
        : <div className="track-title">{track.title}</div>}
      {track.artistId
        ? <Link className="track-artist track-artist-link" to={`/artists/${track.artistId}`}>{track.artist}</Link>
        : <div className="track-artist">{track.artist}</div>}
      {!isCurrentTrack && !hasResolvedPlayback && (
        <small className="track-playback-hint">
          {track.previewUrl ? 'Apple preview fallback available' : 'Playback checked when selected'}
        </small>
      )}
      {track.verifiedOriginArtists?.length > 0 && (
        <div className="track-origin" title={`Verified origin: ${track.verifiedOriginArtists.join(', ')}`}>
          Verified origin: {track.verifiedOriginArtists.join(', ')}
        </div>
      )}

      <div className="track-card-controls">
        <Button
          variant="primary"
          className="track-play-button"
          onClick={() => isCurrentTrack ? onTogglePlay() : onPlayTrack(track, tracks)}
          aria-label={isThisTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          title={isThisTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        >
          {isThisTrackPlaying ? <Pause size={18} /> : <Play className="player-play-icon" size={18} />}
        </Button>

        {showFavouriteAction && (
          <Button
            variant="outline-light"
            className={`track-add-button track-favourite-button${isFavourite ? ' is-favourite' : ''}`}
            onClick={() => onToggleFavourite(track)}
            aria-label={`${isFavourite ? 'Remove from' : 'Add to'} favourites: ${track.title}`}
            aria-pressed={isFavourite}
          >
            <Heart size={17} fill={isFavourite ? 'currentColor' : 'none'} />
          </Button>
        )}

        {showPlaylistAction && (
          <Button
            variant="outline-light"
            className="track-add-button"
            onClick={() => onToggleDropdown(activeDropdown === track.spotifyId ? null : track.spotifyId)}
            aria-label="Add to playlist options"
          >
            <Plus size={18} />
          </Button>
        )}
      </div>

      {showPlaylistAction && activeDropdown === track.spotifyId && (
        <div className="playlist-dropdown-menu">
          <div className="playlist-dropdown-heading">Add to Playlist</div>
          {playlists.length === 0 ? (
            <div className="playlist-dropdown-empty">
              {isAuthenticated
                ? <>No playlists yet. <Link to="/playlists">Create one</Link></>
                : <> <Link to="/register">Create an account</Link> to save tracks to playlists.</>}
            </div>
          ) : (
            playlists.map((playlist) => (
              <button
                className="playlist-dropdown-item"
                key={playlist._id}
                onClick={() => onAddToPlaylist(playlist._id, track)}
              >
                <FolderHeart size={14} color="var(--sonix-accent)" /> {playlist.name}
              </button>
            ))
          )}
        </div>
      )}
    </Card>
  );
}
