import { FolderHeart, Play, Trash2 } from 'lucide-react';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';

export default function PlaylistContent({ playlist, onPlayTrack, onDeleteTrack }) {
  return (
    <Card as="section" className="playlist-content-view">
      {playlist && playlist._id ? (
        <div className="active-playlist-wrapper">
          <h2 className="active-playlist-heading">
            <FolderHeart size={36} color="var(--sonix-accent)" /> {playlist.name}
          </h2>

          {playlist.tracks && playlist.tracks.length === 0 ? (
            <EmptyState
              icon={<FolderHeart size={22} />}
              title="This playlist is empty"
              description={<>Head to <strong>Discover</strong> to find some tracks to add.</>}
            />
          ) : (
            <div className="playlist-track-rows-container">
              {playlist.tracks.map((track, index) => (
                <div key={track._id} className="playlist-track-row">
                  <div className="playlist-track-details">
                    <span className="playlist-track-index">{index + 1}</span>
                    <img
                      className="playlist-track-artwork"
                      src={track.artwork || '/music-artwork-placeholder.svg'}
                      alt={`${track.title} artwork`}
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = '/music-artwork-placeholder.svg';
                      }}
                    />
                    <div className="playlist-track-info">
                      <div className="playlist-track-title">{track.title}</div>
                      <div className="playlist-track-artist">{track.artist}</div>
                    </div>
                  </div>

                  <div className="playlist-track-actions">
                    <Button
                      type="button"
                      aria-label={`Play ${track.title}`}
                      onClick={() => onPlayTrack(track, playlist.tracks)}
                      className="playlist-row-play-btn"
                    >
                      <Play className="player-play-icon" size={16} />
                    </Button>
                    <Button
                      variant="outline-light"
                      type="button"
                      aria-label={`Remove ${track.title}`}
                      onClick={() => onDeleteTrack(track._id)}
                      className="playlist-row-delete-btn"
                    >
                      <Trash2 size={18} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          className="playlist-empty-selection"
          icon={<FolderHeart size={22} />}
          title="Choose a playlist"
          description="Select a playlist from your library to view its saved tracks."
        />
      )}
    </Card>
  );
}
