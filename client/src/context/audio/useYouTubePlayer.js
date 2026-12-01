import { useCallback, useEffect, useRef, useState } from 'react';

export const stopAndClearYouTubePlayer = (player) => {
  if (!player) return;
  try { player.stopVideo?.(); } catch { /* The player can already be in a failed/cleared state. */ }
  try { player.clearVideo?.(); } catch { /* Clearing is best-effort after stopVideo. */ }
};

export const destroyYouTubePlayer = (player) => {
  if (!player) return;
  stopAndClearYouTubePlayer(player);
  try { player.destroy?.(); } catch { /* The iframe may already have been removed by the API. */ }
};

export const useYouTubePlayer = (nextTrackRef, setIsPlaying, onPlaybackStarted, onPlaybackError) => {
  const [player, setPlayer] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const playerRef = useRef(null);
  const isMountedRef = useRef(false);
  const ignoreEndRef = useRef(false);
  const currentVideoIdRef = useRef(null);
  const playbackCallbacksRef = useRef({ onPlaybackStarted, onPlaybackError });

  useEffect(() => {
    playbackCallbacksRef.current = { onPlaybackStarted, onPlaybackError };
  }, [onPlaybackStarted, onPlaybackError]);

  useEffect(() => {
    isMountedRef.current = true;
    const previousReadyCallback = window.onYouTubeIframeAPIReady;
    let readyCallback;

    const initYTPlayer = () => {
      if (!isMountedRef.current || !window.YT || !window.YT.Player) return;
      if (playerRef.current) return;

      try {
        const ytPlayer = new window.YT.Player('youtube-player-frame', {
          height: '200',
          width: '300',
          playerVars: {
            autoplay: 0,
            playsinline: 1,
            controls: 1,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (!isMountedRef.current) {
                event.target.destroy?.();
                return;
              }
              playerRef.current = event.target;
              setPlayer(event.target);
            },
            onStateChange: (event) => {
              if (!isMountedRef.current) return;
              const eventVideoId = event.target.getVideoData?.()?.video_id;
              if (!currentVideoIdRef.current || (eventVideoId && eventVideoId !== currentVideoIdRef.current)) return;
              if (event.data === 0) {
                setIsPlaying(false);
                if (ignoreEndRef.current) {
                  ignoreEndRef.current = false;
                  return;
                }
                nextTrackRef.current?.();
              } else if (event.data === 1) {
                ignoreEndRef.current = false;
                setIsPlaying(true);
                playbackCallbacksRef.current.onPlaybackStarted?.();
              } else if (event.data === 2) {
                setIsPlaying(false);
              }
            },
            onError: (error) => {
              if (!isMountedRef.current || !currentVideoIdRef.current) return;
              setIsPlaying(false);
              playbackCallbacksRef.current.onPlaybackError?.(error.data);
            },
          },
        });

        playerRef.current = ytPlayer;
      } catch (error) {
        console.error('Failed to instantiate YouTube player:', error.message);
        playbackCallbacksRef.current.onPlaybackError?.('PLAYER_INITIALIZATION_FAILED');
      }
    };

    if (window.YT && window.YT.Player) {
      initYTPlayer();
    } else {
      readyCallback = () => {
        if (typeof previousReadyCallback === 'function') previousReadyCallback();
        initYTPlayer();
      };
      window.onYouTubeIframeAPIReady = readyCallback;

      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.onerror = () => {
          if (isMountedRef.current) playbackCallbacksRef.current.onPlaybackError?.('PLAYER_API_LOAD_FAILED');
        };
        const firstScriptTag = document.getElementsByTagName('script')[0];
        if (firstScriptTag && firstScriptTag.parentNode) {
          firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
        } else {
          document.head.appendChild(tag);
        }
      }
    }

    return () => {
      isMountedRef.current = false;
      if (readyCallback && window.onYouTubeIframeAPIReady === readyCallback) {
        window.onYouTubeIframeAPIReady = previousReadyCallback || null;
      }
      destroyYouTubePlayer(playerRef.current);
      playerRef.current = null;
    };
  }, [nextTrackRef, setIsPlaying]);

  useEffect(() => {
    if (!player) return undefined;

    const updateProgress = () => {
      if (
        typeof player.getCurrentTime !== 'function'
        || typeof player.getDuration !== 'function'
      ) {
        return;
      }

      const nextCurrentTime = player.getCurrentTime();
      const nextDuration = player.getDuration();
      setCurrentTime(Number.isFinite(nextCurrentTime) ? nextCurrentTime : 0);
      setDuration(Number.isFinite(nextDuration) ? nextDuration : 0);
    };

    updateProgress();
    const intervalId = setInterval(updateProgress, 500);
    return () => clearInterval(intervalId);
  }, [player]);

  const seekTo = (time) => {
    if (!playerRef.current || typeof playerRef.current.seekTo !== 'function') return;
    playerRef.current.seekTo(time, true);
    setCurrentTime(time);
  };

  const loadVideoById = useCallback((videoId) => {
    const activePlayer = playerRef.current;
    if (!activePlayer || typeof activePlayer.loadVideoById !== 'function') return false;
    currentVideoIdRef.current = videoId;
    ignoreEndRef.current = true;
    try {
      activePlayer.loadVideoById(videoId);
      return true;
    } catch {
      currentVideoIdRef.current = null;
      ignoreEndRef.current = false;
      playbackCallbacksRef.current.onPlaybackError?.('PLAYER_LOAD_FAILED');
      return false;
    }
  }, []);

  const stopAndClear = useCallback(() => {
    ignoreEndRef.current = true;
    currentVideoIdRef.current = null;
    stopAndClearYouTubePlayer(playerRef.current);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const resetProgress = () => {
    setCurrentTime(0);
    setDuration(0);
  };

  return {
    player,
    playerRef,
    currentTime,
    duration,
    seekTo,
    loadVideoById,
    stopAndClear,
    resetProgress,
  };
};
