// The persistent YouTube video player bar
import { useEffect, useRef, useState } from 'react';
import { useAudio } from '../hooks/useAudio';
import { Music, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import Playbar from './Playbar';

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
    activeSource,
    volume,
    setVolume,
    retryCurrentTrack,
    closePlayer,
  } = useAudio();
  const [imgSrc, setImgSrc] = useState(null);
  const [isVolumeOpen, setIsVolumeOpen] = useState(false);
  const volumeControlRef = useRef(null);
  const volumeButtonRef = useRef(null);

  useEffect(() => {
    if (!isVolumeOpen) return undefined;

    const handleOutsidePointerDown = (event) => {
      if (!volumeControlRef.current?.contains(event.target)) setIsVolumeOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setIsVolumeOpen(false);
      volumeButtonRef.current?.focus();
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isVolumeOpen]);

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
          {isLoading && <div className="player-status" role="status">Finding an available video…</div>}
          {playbackError && (
            <div className="player-status player-status-error" role="alert">
              {playbackError}
              <button className="player-retry-button" type="button" onClick={retryCurrentTrack}>Retry</button>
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
          <div className="player-volume-control" ref={volumeControlRef}>
            <button
              ref={volumeButtonRef}
              className="player-volume-button"
              type="button"
              onClick={() => setIsVolumeOpen((isOpen) => !isOpen)}
              aria-label="Adjust volume"
              aria-expanded={isVolumeOpen}
              aria-controls="player-volume-popover"
              title="Adjust volume"
            >
              {volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            {isVolumeOpen && (
              <div className="player-volume-popover" id="player-volume-popover" role="group" aria-label="Volume controls">
                <div className="player-volume-heading">
                  <span>Volume</span>
                  <output>{Math.round(volume * 100)}%</output>
                </div>
                <input
                  className="player-volume-slider"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(event) => setVolume(event.target.value)}
                  aria-label="Volume"
                  aria-valuetext={`${Math.round(volume * 100)} percent`}
                />
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="player-caption">
        <Music size={16} />
        {activeSource === 'youtube' ? 'YouTube video · full video duration' : 'Video playback'}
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
