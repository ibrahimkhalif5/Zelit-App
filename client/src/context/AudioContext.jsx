import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioContext } from './contextInstance';
import { resolveTrack } from '../services/musicService';
import { recordListening } from '../services/userLibraryService';
import { useAuth } from '../hooks/useAuth';
import { useAudioQueue } from './audio/useAudioQueue';
import { useYouTubePlayer } from './audio/useYouTubePlayer';

const youtubeErrorMessage = (code) => {
  if (code === 'PLAYER_API_LOAD_FAILED' || code === 'PLAYER_INITIALIZATION_FAILED' || code === 'PLAYER_LOAD_FAILED') {
    return 'The YouTube player could not load. Try again.';
  }
  if (code === 2) return 'The YouTube video ID is invalid.';
  if (code === 5) return 'The YouTube player could not decode this video.';
  if (code === 100) return 'This YouTube video is unavailable or has been removed.';
  if (code === 101 || code === 150) return 'The owner does not allow this video to play in the embedded player.';
  if (code === 153) return 'YouTube could not verify the player origin. Check the application domain configuration.';
  return 'YouTube could not play this video.';
};

export const AudioProvider = ({ children }) => {
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSource, setActiveSource] = useState(null);
  const [youtubeVideoId, setYoutubeVideoId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [volume, setVolumeState] = useState(0.75);
  const { isAuthenticated } = useAuth();
  const currentTrackRef = useRef(null);
  const lastRecordedTrackRef = useRef(null);
  const playRequestIdRef = useRef(0);
  const startTrackRef = useRef(() => {});

  const {
    isShuffling,
    toggleShuffle,
    isRepeating,
    toggleRepeat,
    playTrack,
    nextTrack,
    previousTrack,
    clearQueue,
    nextTrackRef,
  } = useAudioQueue(startTrackRef, currentTrackRef);

  const recordCurrentTrack = useCallback(() => {
    const track = currentTrackRef.current;
    if (!isAuthenticated || !track?.spotifyId || lastRecordedTrackRef.current === track.spotifyId) return;

    lastRecordedTrackRef.current = track.spotifyId;
    recordListening(track).catch((error) => {
      console.error('Unable to record listening history:', error.response?.data?.error || error.message);
    });
  }, [isAuthenticated]);

  const handlePlaybackStarted = useCallback(() => {
    if (!currentTrackRef.current) return;
    setIsPlaying(true);
    setIsLoading(false);
    setPlaybackError('');
    recordCurrentTrack();
  }, [recordCurrentTrack]);

  const handleYouTubeError = useCallback((code) => {
    setIsPlaying(false);
    setIsLoading(false);
    setActiveSource(null);
    setYoutubeVideoId(null);
    setPlaybackError(youtubeErrorMessage(code));
  }, []);

  const {
    player,
    playerRef,
    loadVideoById,
    stopAndClear: stopAndClearYouTube,
    currentTime: youtubeCurrentTime,
    duration: youtubeDuration,
    seekTo: seekYoutube,
  } = useYouTubePlayer(nextTrackRef, setIsPlaying, handlePlaybackStarted, handleYouTubeError);

  useEffect(() => {
    if (activeSource !== 'youtube' || !player || !youtubeVideoId) return;
    loadVideoById(youtubeVideoId);
  }, [activeSource, handleYouTubeError, loadVideoById, player, youtubeVideoId]);

  const startTrack = async (track) => {
    const requestId = playRequestIdRef.current + 1;
    playRequestIdRef.current = requestId;
    currentTrackRef.current = track;
    lastRecordedTrackRef.current = null;
    setCurrentTrack(track);
    setActiveSource(null);
    setYoutubeVideoId(null);
    setIsPlaying(false);
    setIsLoading(true);
    setPlaybackError('');
    stopAndClearYouTube();

    try {
      const cachedVideo = track.playback?.source === 'youtube' && track.playback.youtubeId
        ? track.playback
        : await resolveTrack(track);
      if (requestId !== playRequestIdRef.current) return;

      if (cachedVideo?.source === 'youtube' && typeof cachedVideo.youtubeId === 'string' && cachedVideo.youtubeId.trim()) {
        setActiveSource('youtube');
        setYoutubeVideoId(cachedVideo.youtubeId);
        return;
      }

      setIsPlaying(false);
      setIsLoading(false);
      setPlaybackError('No video playback is available for this track.');
    } catch (error) {
      if (requestId !== playRequestIdRef.current) return;

      setIsPlaying(false);
      setIsLoading(false);
      setPlaybackError(error.response?.data?.error || error.message || 'Full-length playback is unavailable.');
    }
  };

  useEffect(() => {
    startTrackRef.current = startTrack;
  });

  useEffect(() => {
    const activePlayer = playerRef.current || player;
    if (activePlayer && typeof activePlayer.setVolume === 'function') {
      activePlayer.setVolume(Math.round(volume * 100));
    }
  }, [player, playerRef, volume]);

  const seekTo = (time) => seekYoutube(time);

  const setVolume = (nextVolume) => {
    const value = Number(nextVolume);
    if (!Number.isFinite(value)) return;
    const normalizedVolume = Math.max(0, Math.min(1, value));
    setVolumeState(normalizedVolume);
  };

  const retryCurrentTrack = () => {
    if (currentTrackRef.current) startTrackRef.current(currentTrackRef.current);
  };

  const closePlayer = () => {
    playRequestIdRef.current += 1;
    currentTrackRef.current = null;
    lastRecordedTrackRef.current = null;
    clearQueue();
    stopAndClearYouTube();
    setCurrentTrack(null);
    setIsPlaying(false);
    setActiveSource(null);
    setYoutubeVideoId(null);
    setIsLoading(false);
    setPlaybackError('');
  };

  const togglePlay = () => {
    if (!activeSource) {
      retryCurrentTrack();
      return;
    }

    const activePlayer = playerRef.current || player;
    if (!activePlayer) return;
    if (isPlaying) {
      activePlayer.pauseVideo?.();
      setIsPlaying(false);
    } else {
      activePlayer.playVideo?.();
    }
  };

  return (
    <AudioContext.Provider
      value={{
        currentTrack,
        isPlaying,
        isLoading,
        playbackError,
        activeSource,
        currentTime: youtubeCurrentTime,
        duration: youtubeDuration,
        volume,
        setVolume,
         retryCurrentTrack,
         closePlayer,
        seekTo,
        playTrack,
        togglePlay,
        nextTrack,
        previousTrack,
        isShuffling,
        toggleShuffle,
        isRepeating,
        toggleRepeat,
      }}
    >
      {children}
      <div
        className={`youtube-player-panel${activeSource === 'youtube' ? ' is-visible' : ''}`}
        role="group"
        aria-label="YouTube video player"
      >
        <div id="youtube-player-frame"></div>
      </div>
    </AudioContext.Provider>
  );
};
