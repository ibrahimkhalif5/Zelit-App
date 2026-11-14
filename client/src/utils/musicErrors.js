export const getFriendlyMusicError = (error) => {
  const status = error?.response?.status;
  const code = error?.response?.data?.code || '';
  if (status === 404) return 'This item is not currently available in the music catalog.';
  if (status === 429 || code.includes('RATE_LIMITED')) return 'Music services are busy right now. Please try again shortly.';
  return 'Music is temporarily unavailable. Please try again.';
};
