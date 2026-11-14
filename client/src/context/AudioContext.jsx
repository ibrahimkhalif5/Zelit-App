import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioContext } from './contextInstance';
import { getTrackDetails, isApplePreviewUrl, resolveTrack } from '../services/musicService';
import { isSupportedDirectAudioUrl } from '../utils/audioSources';
import { recordListening } from '../services/userLibraryService';
import { useAuth } from '../hooks/useAuth';
import { useAudioQueue } from './audio/useAudioQueue';
import { usePreviewPlayer } from './audio/usePreviewPlayer';
import { useYouTubePlayer } from './audio/useYouTubePlayer';

const youtubeErrorMessage = (code) => {
  if (code === 'PLAYER_API_LOAD_FAILED' || code === 'PLAYER_INITIALIZATION_FAILED' || code === 'PLAYER_LOAD_FAILED') {
    return 'The YouTube player could not load. Try again or use an Apple preview.';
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
  const [, setDirectAudioUrl] = useState(null);
  const [youtubeVideoId, setYoutubeVideoId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [previewAvailable, setPreviewAvailable] = useState(false);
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

  const handlePreviewEnded = useCallback(() => {
    setIsPlaying(false);
    nextTrackRef.current?.();
  }, [nextTrackRef]);

  const handlePreviewError = useCallback(() => {
    if (!currentTrackRef.current) return;
    setIsPlaying(false);
    setIsLoading(false);
    setPlaybackError(activeSource === 'direct_audio'
      ? 'The direct audio source could not be played. Try another source or retry.'
      : 'The Apple preview could not be played. Try opening the track on Apple Music.');
  }, [activeSource]);

  const {
    audioRef: previewAudioRef,
    currentTime: previewCurrentTime,
    duration: previewDuration,
    play: playPreview,
    playAudio,
    stopAndClear: stopAndClearPreview,
    seek: seekPreview,
    setVolume: setPreviewVolume,
  } = usePreviewPlayer({
    onStarted: handlePlaybackStarted,
    onEnded: handlePreviewEnded,
    onError: handlePreviewError,
  });

  const playDirectAudio = useCallback(async (track, requestId) => {
    if (!isSupportedDirectAudioUrl(track.directAudioUrl, track.directAudioFormat)) return false;
    setActiveSource('direct_audio');
    setDirectAudioUrl(track.directAudioUrl);
    setYoutubeVideoId(null);
    setIsLoading(true);
    setPlaybackError('');
    try {
      await playAudio(track.directAudioUrl, volume, true);
      if (requestId === playRequestIdRef.current) setIsLoading(false);
      return true;
    } catch {
      if (requestId === playRequestIdRef.current) {
        setIsPlaying(false);
        setIsLoading(false);
        setPlaybackError('The direct audio source could not be played. Try another source or retry.');
      }
      return false;
    }
  }, [playAudio, volume]);

  const playApplePreview = useCallback(async (track, requestId) => {
    if (!isApplePreviewUrl(track.previewUrl)) return false;

    setActiveSource('apple_preview');
    setYoutubeVideoId(null);
    setIsLoading(true);
    setPlaybackError('');
    try {
      await playPreview(track.previewUrl, volume, true);
      if (requestId === playRequestIdRef.current) setIsLoading(false);
      return true;
    } catch {
      if (requestId === playRequestIdRef.current) {
        setIsPlaying(false);
        setIsLoading(false);
        setPlaybackError('Your browser could not start the Apple-provided preview. Press play to retry or open the track on Apple Music.');
      }
      return false;
    }
  }, [playPreview, volume]);

  const handleYouTubeError = useCallback(async (code) => {
    const requestId = playRequestIdRef.current;
    const track = currentTrackRef.current;
    let previewTrack = track;

    if (!isApplePreviewUrl(track?.previewUrl) && track?.trackId) {
      try {
        const details = await getTrackDetails(track.trackId);
        previewTrack = { ...track, previewUrl: details.previewUrl };
      } catch (error) {
        console.error('Unable to retrieve an Apple preview fallback:', error.response?.data?.code || error.message);
      }
    }

    if (requestId !== playRequestIdRef.current) return;
    if (previewTrack && isApplePreviewUrl(previewTrack.previewUrl)) {
      currentTrackRef.current = previewTrack;
      setCurrentTrack(previewTrack);
      setPreviewAvailable(true);
    } else {
      setPreviewAvailable(false);
    }

    setIsPlaying(false);
    setIsLoading(false);
    setActiveSource(null);
    setDirectAudioUrl(null);
    setYoutubeVideoId(null);
    setPlaybackError(code === 'PLAYER_API_LOAD_FAILED'
      ? 'The YouTube player could not load. Try again or use an Apple preview.'
      : youtubeErrorMessage(code));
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

    try {
      loadVideoById(youtubeVideoId);
    } catch {
      handleYouTubeError('PLAYER_LOAD_FAILED');
    }
  }, [activeSource, handleYouTubeError, loadVideoById, player, youtubeVideoId]);

  const startTrack = async (track) => {
    const requestId = playRequestIdRef.current + 1;
    playRequestIdRef.current = requestId;
    currentTrackRef.current = track;
    lastRecordedTrackRef.current = null;
    setCurrentTrack(track);
    setActiveSource(null);
    setDirectAudioUrl(null);
    setYoutubeVideoId(null);
    setIsPlaying(false);
    setIsLoading(true);
    setPlaybackError('');
    setPreviewAvailable(isApplePreviewUrl(track.previewUrl));
    stopAndClearPreview();
    stopAndClearYouTube();

    try {
      if (isSupportedDirectAudioUrl(track.directAudioUrl, track.directAudioFormat)) {
        const started = await playDirectAudio(track, requestId);
        if (started || requestId !== playRequestIdRef.current) return;
      }
      const result = track.playback?.source === 'youtube' && track.playback.youtubeId
        ? { source: 'youtube', youtubeId: track.playback.youtubeId }
        : track.playback?.source === 'apple_preview' && isApplePreviewUrl(track.playback.previewUrl)
          ? { source: 'apple_preview', previewUrl: track.playback.previewUrl, fullPlaybackUnavailable: true }
          : await resolveTrack(track);
      if (requestId !== playRequestIdRef.current) return;

      if (result.source === 'direct_audio' && isSupportedDirectAudioUrl(result.audioUrl, result.audioFormat)) {
        const trackWithAudio = {
          ...track,
          directAudioUrl: result.audioUrl,
          directAudioFormat: result.audioFormat,
        };
        currentTrackRef.current = trackWithAudio;
        setCurrentTrack(trackWithAudio);
        const started = await playDirectAudio(trackWithAudio, requestId);
        if (started || requestId !== playRequestIdRef.current) return;
      }

      if (result.source === 'apple_preview' && isApplePreviewUrl(result.previewUrl)) {
        const trackWithPreview = { ...track, previewUrl: result.previewUrl };
        currentTrackRef.current = trackWithPreview;
        setCurrentTrack(trackWithPreview);
        setPreviewAvailable(true);
        setIsLoading(false);
        setPlaybackError('Full-length playback is unavailable. An Apple-provided preview is available below.');
        return;
      }

      if (activeSource === 'direct_audio') {
        const audio = previewAudioRef.current;
        if (!audio) return;
        if (audio.paused) {
          audio.volume = volume;
          audio.play().catch(() => {
            setPlaybackError('The direct audio source could not be resumed.');
          });
        } else {
          audio.pause();
        }
        return;
      }

      if (result.fullPlaybackUnavailable && isApplePreviewUrl(result.previewUrl)) {
        const trackWithPreview = { ...track, previewUrl: result.previewUrl };
        currentTrackRef.current = trackWithPreview;
        setCurrentTrack(trackWithPreview);
        setPreviewAvailable(true);
        setIsLoading(false);
        setPlaybackError(result.fallbackMessage || 'Full-length playback is unavailable. An Apple-provided preview is available below.');
        return;
      }

      if (!result.youtubeId || typeof result.youtubeId !== 'string') {
        setPreviewAvailable(false);
        throw new Error('The provider returned no validated playback source.');
      }

      setPreviewAvailable(isApplePreviewUrl(track.previewUrl));
      setActiveSource('youtube');
      setYoutubeVideoId(result.youtubeId);
    } catch (error) {
      if (requestId !== playRequestIdRef.current) return;

      setPreviewAvailable(isApplePreviewUrl(track.previewUrl));
      setIsPlaying(false);
      setIsLoading(false);
      setPlaybackError(error.response?.data?.error || error.message || 'Full-length playback is unavailable.');
    }
  };

  useEffect(() => {
    startTrackRef.current = startTrack;
  });

  useEffect(() => {
    setPreviewVolume(volume);
    const activePlayer = playerRef.current || player;
    if (activePlayer && typeof activePlayer.setVolume === 'function') {
      activePlayer.setVolume(Math.round(volume * 100));
    }
  }, [player, playerRef, setPreviewVolume, volume]);

  const seekTo = (time) => {
    if (activeSource === 'apple_preview' || activeSource === 'direct_audio') seekPreview(time);
    else seekYoutube(time);
  };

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
    stopAndClearPreview();
    stopAndClearYouTube();
    setCurrentTrack(null);
    setIsPlaying(false);
    setActiveSource(null);
    setYoutubeVideoId(null);
    setIsLoading(false);
    setPlaybackError('');
    setPreviewAvailable(false);
  };

  const playPreviewFallback = async () => {
    let track = currentTrackRef.current;
    const requestId = playRequestIdRef.current;
    if (!track) return;
    if (!isApplePreviewUrl(track?.previewUrl) && track?.trackId) {
      setIsLoading(true);
      try {
        track = { ...track, previewUrl: (await getTrackDetails(track.trackId)).previewUrl };
      } catch (error) {
        if (requestId !== playRequestIdRef.current) return;
        setIsLoading(false);
        setPlaybackError(error.response?.data?.error || 'Could not retrieve an Apple preview for this track.');
        return;
      }
      if (requestId !== playRequestIdRef.current) return;
      setIsLoading(false);
    }
    if (!isApplePreviewUrl(track?.previewUrl)) {
      setPreviewAvailable(false);
      setPlaybackError('No Apple-provided preview is available for this track.');
      return;
    }
    currentTrackRef.current = track;
    setCurrentTrack(track);
    setPreviewAvailable(true);
    await playApplePreview(track, requestId);
  };

  const togglePlay = () => {
    if (activeSource === 'apple_preview') {
      const preview = previewAudioRef.current;
      if (!preview) return;
      if (preview.paused) {
        preview.volume = volume;
        preview.play().catch(handlePreviewError);
      } else {
        preview.pause();
      }
      return;
    }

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

  const currentTime = activeSource === 'apple_preview' || activeSource === 'direct_audio' ? previewCurrentTime : youtubeCurrentTime;
  const duration = activeSource === 'apple_preview' || activeSource === 'direct_audio' ? previewDuration : youtubeDuration;

  return (
    <AudioContext.Provider
      value={{
        currentTrack,
        isPlaying,
        isLoading,
         playbackError,
         previewAvailable,
         playPreviewFallback,
        activeSource,
        currentTime,
        duration,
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
