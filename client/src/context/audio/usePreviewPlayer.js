import { useCallback, useEffect, useRef, useState } from 'react';

export const stopAndClearPreviewAudio = (audio) => {
  if (!audio) return;
  audio.pause();
  try { audio.currentTime = 0; } catch { /* The resource may not have initialized metadata yet. */ }
  audio.removeAttribute('src');
  audio.load();
};

export const usePreviewPlayer = ({ onStarted, onEnded, onError }) => {
  const audioRef = useRef(null);
  const callbacksRef = useRef({ onStarted, onEnded, onError });
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    callbacksRef.current = { onStarted, onEnded, onError };
  }, [onStarted, onEnded, onError]);

  useEffect(() => {
    const audio = new window.Audio();
    audio.preload = 'none';

    const updateTime = () => setCurrentTime(Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
    const updateDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const hasSource = () => Boolean(audio.getAttribute('src'));
    const handlePlay = () => { if (hasSource()) callbacksRef.current.onStarted?.(); };
    const handleEnded = () => { if (hasSource()) callbacksRef.current.onEnded?.(); };
    const handleError = () => { if (hasSource()) callbacksRef.current.onError?.(); };

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('durationchange', updateDuration);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('durationchange', updateDuration);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeAttribute('src');
      audioRef.current = null;
    };
  }, []);

  const play = useCallback(async (url, volume, restart = false) => {
    const audio = audioRef.current;
    if (!audio) throw new Error('The preview player is not ready.');
    if (audio.src !== url) {
      audio.src = url;
    }
    if (restart || audio.currentTime >= audio.duration) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
    audio.volume = volume;
    await audio.play();
  }, []);

  const playAudio = play;

  const pause = useCallback(() => audioRef.current?.pause(), []);

  const stopAndClear = useCallback(() => {
    stopAndClearPreviewAudio(audioRef.current);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const seek = useCallback((time) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, Number.isFinite(audio.duration) ? audio.duration : time));
    setCurrentTime(audio.currentTime);
  }, []);

  const setVolume = useCallback((volume) => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, []);

  return { audioRef, currentTime, duration, play, playAudio, pause, stopAndClear, seek, setVolume };
};
