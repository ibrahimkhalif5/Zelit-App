const mostFrequentValue = (tracks, property) => {
  const counts = new Map();
  tracks.forEach((track) => {
    const value = typeof track?.[property] === 'string' ? track[property].trim() : '';
    if (!value) return;
    const key = value.toLocaleLowerCase();
    const current = counts.get(key);
    counts.set(key, { value: current?.value || value, count: (current?.count || 0) + 1 });
  });
  return [...counts.values()].sort((left, right) => right.count - left.count)[0]?.value || '';
};

export const getRecommendationQuery = (favourites = [], history = []) => {
  const taste = [...favourites, ...history];
  const genre = mostFrequentValue(taste, 'genre');
  if (genre) return { query: genre, basedOn: 'genre' };

  const artist = mostFrequentValue(taste, 'artist');
  return artist ? { query: artist, basedOn: 'artist' } : null;
};

export const filterRecommendationTracks = (candidates = [], taste = []) => {
  const knownIds = new Set(taste.map((track) => track?.spotifyId).filter(Boolean));
  const seenIds = new Set();
  return candidates.filter((track) => {
    const id = track?.spotifyId;
    if (!id || knownIds.has(id) || seenIds.has(id)) return false;
    seenIds.add(id);
    return true;
  });
};
