module.exports = (error, req, res, next) => {
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;

  if (statusCode >= 500) {
    console.error('Request failed:', error);
  }

  const message = statusCode >= 500 && !error.isOperational
    ? 'Internal server error'
    : error.message;

  const response = { error: message || 'Internal server error' };
  if (error.code) response.code = error.code;
  if (error.provider) response.provider = error.provider;
  res.status(statusCode).json(response);
};
