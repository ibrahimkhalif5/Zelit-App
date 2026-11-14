const GENRE_CATALOG = [
  { id: 'pop', label: 'Pop', deezerGenreId: 132, aliases: ['pop'] },
  { id: 'hip-hop', label: 'Hip-Hop', deezerGenreId: 116, aliases: ['hip hop', 'hip-hop', 'hip-hop/rap', 'rap'] },
  { id: 'rap', label: 'Rap', deezerGenreId: 116, aliases: ['rap', 'hip-hop/rap', 'hip hop', 'hip-hop'] },
  { id: 'r-and-b', label: 'R&B', deezerGenreId: 165, aliases: ['r&b', 'r and b', 'rnb', 'r&b/soul', 'rhythm and blues'] },
  { id: 'afrobeats', label: 'Afrobeats', aliases: ['afrobeats', 'afro-beats', 'afrobeat'] },
  { id: 'gospel', label: 'Gospel', aliases: ['gospel', 'christian & gospel', 'christian and gospel', 'christian gospel'] },
  { id: 'rock', label: 'Rock', deezerGenreId: 152, aliases: ['rock', 'rock and roll', 'rock & roll'] },
  { id: 'alternative', label: 'Alternative', deezerGenreId: 85, aliases: ['alternative', 'alternative & punk', 'alternative and punk'] },
  { id: 'reggae', label: 'Reggae', deezerGenreId: 144, aliases: ['reggae'] },
  { id: 'dancehall', label: 'Dancehall', aliases: ['dancehall', 'dance hall'] },
  { id: 'jazz', label: 'Jazz', deezerGenreId: 129, aliases: ['jazz'] },
  { id: 'blues', label: 'Blues', deezerGenreId: 153, aliases: ['blues'] },
  { id: 'classical', label: 'Classical', deezerGenreId: 98, aliases: ['classical', 'classical crossover'] },
  { id: 'country', label: 'Country', deezerGenreId: 84, aliases: ['country'] },
  { id: 'electronic', label: 'Electronic', deezerGenreId: 106, aliases: ['electronic', 'electronic/dance', 'dance'] },
  { id: 'edm', label: 'EDM', aliases: ['edm', 'electronic dance music', 'electronic/dance'] },
  { id: 'soul', label: 'Soul', deezerGenreId: 169, requireCatalogGenreMatch: true, aliases: ['soul', 'r&b/soul'] },
  { id: 'folk', label: 'Folk', deezerGenreId: 466, aliases: ['folk', 'folk-rock'] },
  { id: 'metal', label: 'Metal', deezerGenreId: 464, aliases: ['metal', 'heavy metal'] },
  { id: 'latin', label: 'Latin', deezerGenreId: 197, aliases: ['latin', 'latin music', 'latin pop', 'latin urban'] },
  { id: 'afro-pop', label: 'Afro-pop', aliases: ['afro-pop', 'afropop', 'african pop'] },
  { id: 'traditional', label: 'Traditional', aliases: ['traditional', 'traditional music', 'world', 'world music'] },
  { id: 'soundtracks', label: 'Soundtracks', aliases: ['soundtrack', 'soundtracks', 'tv soundtrack', 'film soundtrack'] },
];

const normalize = (value) => String(value || '')
  .toLocaleLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const normalizedCatalog = GENRE_CATALOG.map((genre) => ({
  ...genre,
  normalizedAliases: new Set([genre.label, ...genre.aliases].map(normalize)),
}));

exports.getGenreCatalog = () => GENRE_CATALOG.map(({ id, label, aliases, deezerGenreId }) => ({ id, label, aliases: [...aliases], hasGlobalChart: Boolean(deezerGenreId) }));
exports.isSupportedGenre = (genreId) => Boolean(exports.getGenre(genreId));

exports.getGenreSearchTerms = (genreId) => {
  const genre = exports.getGenre(genreId);
  if (!genre) return [];
  const seen = new Set();
  return [genre.label, ...genre.aliases].filter((term) => {
    const key = normalize(term);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 2);
};

exports.getGenre = (genreId) => GENRE_CATALOG.find((genre) => genre.id === String(genreId || '').toLowerCase()) || null;

exports.getGenreIds = (providerGenres) => {
  const labels = (Array.isArray(providerGenres) ? providerGenres : [providerGenres])
    .map(normalize)
    .filter(Boolean);
  return normalizedCatalog
    .filter((genre) => labels.some((label) => genre.normalizedAliases.has(label)))
    .map((genre) => genre.id);
};

exports.trackMatchesGenre = (track, genreId) => {
  if (!genreId) return true;
  const genre = exports.getGenre(genreId);
  if (!genre) return false;
  if (track?.genreChartCategory === genre.id) return true;
  const trackGenres = [track?.genre, ...(Array.isArray(track?.genres) ? track.genres : [])];
  const ids = new Set(exports.getGenreIds(trackGenres));
  return ids.has(genre.id);
};

exports.normalizeGenreText = normalize;
