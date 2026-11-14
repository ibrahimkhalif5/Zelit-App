const AppError = require('../utils/AppError');

exports.getYouTubeReason = (error) => error.response?.data?.error?.errors?.[0]?.reason || null;

exports.mapAppleFailure = (error, provider, codes) => {
  const status = error.response?.status;
  const createProviderError = (message, statusCode, code, transient) => {
    const mapped = new AppError(message, statusCode, code);
    mapped.isTransientProviderFailure = transient;
    if (Number.isInteger(status)) mapped.upstreamStatus = status;
    return mapped;
  };
  if (status === 429) {
    return createProviderError(`${provider} is rate limiting requests. Please retry shortly.`, 503, codes.rateLimited, true);
  }
  if (status === 408 || ['ECONNABORTED', 'ETIMEDOUT'].includes(error.code)) {
    return createProviderError(`${provider} request timed out. Please retry shortly.`, 504, codes.timeout, true);
  }
  if (!status || (status >= 500 && status !== 501)) {
    return createProviderError(`${provider} is temporarily unavailable. Please retry shortly.`, 503, codes.unavailable, true);
  }
  return createProviderError(`${provider} request failed (HTTP ${status}).`, 502, codes.failed, false);
};

exports.mapYouTubeFailure = (error) => {
  const reason = exports.getYouTubeReason(error);
  if (['quotaExceeded', 'dailyLimitExceeded'].includes(reason)) {
    return new AppError('YouTube playback lookup quota is exhausted. Try again later or use an Apple preview.', 503, 'YOUTUBE_QUOTA_EXCEEDED');
  }
  if (['keyInvalid', 'accessNotConfigured', 'forbidden'].includes(reason) || error.response?.status === 401) {
    return new AppError('YouTube API credentials or API access are not configured correctly.', 503, 'YOUTUBE_API_KEY_INVALID');
  }
  if (['ECONNABORTED', 'ETIMEDOUT'].includes(error.code)) {
    return new AppError('YouTube is taking too long to respond. Try an available Apple preview.', 504, 'YOUTUBE_TIMEOUT');
  }
  if (error.response?.status === 429) {
    return new AppError('YouTube is temporarily rate limiting playback lookups.', 503, 'YOUTUBE_RATE_LIMITED');
  }
  return new AppError('YouTube could not resolve a playable video. Try an available Apple preview.', 503, 'YOUTUBE_UNAVAILABLE');
};
