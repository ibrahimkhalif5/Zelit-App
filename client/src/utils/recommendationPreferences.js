const STORAGE_KEY = 'zelit-personalized-recommendations';

export const getPersonalizedRecommendationsEnabled = () => (
  window.localStorage.getItem(STORAGE_KEY) !== 'false'
);

export const setPersonalizedRecommendationsEnabled = (enabled) => {
  window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
};
