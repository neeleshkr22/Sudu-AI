function httpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  if (details && details.length) error.details = details;
  return error;
}

module.exports = { httpError };
