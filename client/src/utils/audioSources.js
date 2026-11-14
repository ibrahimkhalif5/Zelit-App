const AUDIO_FORMATS = new Map([
  ['mp3', 'audio/mpeg'],
  ['mpeg', 'audio/mpeg'],
  ['m4a', 'audio/mp4'],
  ['mp4', 'audio/mp4'],
  ['aac', 'audio/aac'],
  ['ogg', 'audio/ogg'],
  ['oga', 'audio/ogg'],
  ['wav', 'audio/wav'],
]);

export const getAudioFormat = (url, declaredFormat = '') => {
  const normalizedDeclaredFormat = String(declaredFormat || '').toLowerCase().replace(/^\./, '');
  if (AUDIO_FORMATS.has(normalizedDeclaredFormat)) return normalizedDeclaredFormat;
  try {
    const extension = new URL(url).pathname.split('.').pop()?.toLowerCase();
    return AUDIO_FORMATS.has(extension) ? extension : null;
  } catch {
    return null;
  }
};

export const getAudioMimeType = (url, declaredFormat = '') => {
  const format = getAudioFormat(url, declaredFormat);
  return format ? AUDIO_FORMATS.get(format) : null;
};

export const isSupportedDirectAudioUrl = (value, declaredFormat = '') => {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(getAudioFormat(value, declaredFormat));
  } catch {
    return false;
  }
};
