const WORDS_TO_IGNORE = new Set([
  'audio', 'official', 'video', 'lyrics', 'lyric', 'visualizer', 'hd', '4k', 'vevo', 'topic', 'remastered',
]);

const normalizeTokens = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\b(featuring|feat|ft)\.?\s+.*$/i, '')
  .split(/[^a-z0-9]+/)
  .filter((token) => token && !WORDS_TO_IGNORE.has(token));

const countMatches = (required, actual) => required.reduce(
  (count, token) => count + (actual.has(token) ? 1 : 0),
  0,
);

exports.scoreYouTubeCandidate = (track, candidate) => {
  const titleTokens = [...new Set(normalizeTokens(track.title))];
  const artistTokens = [...new Set(normalizeTokens(track.artist).filter((token) => token.length > 1))];
  const videoTitleTokens = new Set(normalizeTokens(candidate.title));
  const allVideoTokens = new Set([
    ...videoTitleTokens,
    ...normalizeTokens(candidate.channelTitle),
  ]);

  if (!titleTokens.length || !artistTokens.length) return null;

  const matchingTitleTokens = countMatches(titleTokens, videoTitleTokens);
  const minimumTitleMatches = Math.max(1, Math.ceil(titleTokens.length * 0.6));
  const matchingArtistTokens = countMatches(artistTokens, allVideoTokens);
  const minimumArtistMatches = artistTokens.length === 1 ? 1 : Math.min(2, Math.ceil(artistTokens.length * 0.35));

  if (matchingTitleTokens < minimumTitleMatches || matchingArtistTokens < minimumArtistMatches) return null;

  return (matchingTitleTokens / titleTokens.length) * 0.7
    + (matchingArtistTokens / artistTokens.length) * 0.3;
};

exports.isSafeApplePreviewUrl = (value) => {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['audio-ssl.itunes.apple.com', 'audio.itunes.apple.com'].includes(url.hostname)
      && /audiopreview/i.test(url.pathname);
  } catch {
    return false;
  }
};

exports.isPublicEmbeddableVideo = (video, region = 'US') => {
  if (video?.status?.privacyStatus !== 'public' || video.status.embeddable !== true) return false;
  const restrictions = video.contentDetails?.regionRestriction;
  if (restrictions?.blocked?.includes(region)) return false;
  if (Array.isArray(restrictions?.allowed) && !restrictions.allowed.includes(region)) return false;
  return true;
};

exports.parseIsoDurationSeconds = (value) => {
  if (typeof value !== 'string') return null;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);
  if (!match) return null;
  return (Number(match[1] || 0) * 3600) + (Number(match[2] || 0) * 60) + Number(match[3] || 0);
};

exports.getOfficialChannelPreference = (artist, candidate = {}) => {
  const channel = String(candidate.channelTitle || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const artistTokens = String(artist || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const title = String(candidate.title || '').toLowerCase();
  if (channel && artistTokens && channel === artistTokens) return 3;
  if (channel && artistTokens && channel.includes(artistTokens)) return 2;
  if (/\b(vevo|topic|official artist)\b/.test(channel)) return 2;
  if (/\bofficial\b/.test(title)) return 1;
  return 0;
};
