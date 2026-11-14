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

const getAudioFormat = (url, declaredFormat = '') => {
  const declared = String(declaredFormat || '').toLowerCase().replace(/^\./, '');
  if (AUDIO_FORMATS.has(declared)) return declared;
  try {
    const extension = new URL(url).pathname.split('.').pop()?.toLowerCase();
    return AUDIO_FORMATS.has(extension) ? extension : null;
  } catch {
    return null;
  }
};

const isSupportedDirectAudioUrl = (value, declaredFormat = '') => {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    return new URL(value).protocol === 'https:'
      && Boolean(getAudioFormat(value, declaredFormat));
  } catch {
    return false;
  }
};

module.exports = { getAudioFormat, isSupportedDirectAudioUrl };
