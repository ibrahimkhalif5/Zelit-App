// The persistent Youtube iframe player bar
import { useState } from 'react';
import { useAudio } from '../hooks/useAudio';
import { Play, Pause, Music, Shuffle, SkipBack, SkipForward, Repeat, Volume2, VolumeX, X } from 'lucide-react';
import Playbar from './Playbar';

// Calls a default image url anytime a false image refuses to load.
const FALLBACK_ARTWORK = '/music-artwork-placeholder.svg';

export default function Player() {
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    nextTrack,
    previousTrack,
    isShuffling,
    toggleShuffle,
    isRepeating,
    toggleRepeat,
    isLoading,
    playbackError,
    previewAvailable,
    playPreviewFallback,
    activeSource,
    volume,
    setVolume,
    retryCurrentTrack,
    closePlayer,
  } = useAudio();
  const [imgSrc, setImgSrc] = useState(null);

  if (!currentTrack) return null;

  const artworkUrl = imgSrc || currentTrack.artwork || FALLBACK_ARTWORK;

  return (
    <div className="player-bar">
      <div className="player-track">
        <img
          className="player-artwork"
          src={artworkUrl}
          alt={currentTrack.title || 'Track artwork'}
          onError={() => setImgSrc(FALLBACK_ARTWORK)}
        />
        <div className="player-track-info">
          <div className="player-title">{currentTrack.title}</div>
          <div className="player-artist">{currentTrack.artist}</div>
          {isLoading && <div className="player-status" role="status">Finding an available source…</div>}
          {playbackError && (
            <div className="player-status player-status-error" role="alert">
              {playbackError}
              <button className="player-retry-button" type="button" onClick={retryCurrentTrack}>Retry</button>
              {previewAvailable && activeSource !== 'apple_preview' && (
                <button className="player-retry-button player-preview-button" type="button" onClick={playPreviewFallback}>
                  Play Apple preview
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="player-main">
        <Playbar />
        <div className="player-controls">
          <button
            type="button"
            className={`player-control-button player-control-secondary${isShuffling ? ' is-active' : ''}`}
            onClick={toggleShuffle}
            aria-label={isShuffling ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={isShuffling}
          >
            <Shuffle size={20} />
          </button>
          <button
            type="button"
            className="player-control-button"
            onClick={previousTrack}
            aria-label="Previous track"
          >
            <SkipBack size={22} />
          </button>
          <button
            type="button"
            className="player-toggle"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <span className="player-toggle-inner">
              {isPlaying ? <Pause size={25} color="#000" /> : <Play className="player-play-icon" size={25} color="#000" />}
            </span>
          </button>
          <button
            type="button"
            className="player-control-button"
            onClick={nextTrack}
            aria-label="Next track"
          >
            <SkipForward size={22} />
          </button>
          <button
            type="button"
            className={`player-control-button player-control-secondary${isRepeating ? ' is-active' : ''}`}
            onClick={toggleRepeat}
            aria-label={isRepeating ? 'Disable repeat' : 'Enable repeat'}
            aria-pressed={isRepeating}
          >
            <Repeat size={20} />
          </button>
          <label className="player-volume-control" aria-label="Volume">
            {volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            <input
              className="player-volume-slider"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(event) => setVolume(event.target.value)}
              aria-label="Volume"
            />
          </label>
        </div>
      </div>
      <div className="player-caption">
        <Music size={16} />
        {activeSource === 'direct_audio' ? 'Direct audio · full track' : activeSource === 'apple_preview' ? 'Apple Music preview · up to 30 seconds' : activeSource === 'youtube' ? 'YouTube video · full video duration' : previewAvailable ? 'Full playback unavailable · preview available' : 'Provider playback'}
      </div>
      <button
        className="player-close-button"
        type="button"
        onClick={closePlayer}
        aria-label="Close music player"
        title="Close music player"
      >
        <X size={19} aria-hidden="true" />
      </button>
    </div>
  );
}
