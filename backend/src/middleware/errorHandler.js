function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = error.status || (error.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(error);

  const message = status === 400 && error.type === 'entity.parse.failed'
    ? 'Request body must be valid JSON.'
    : status >= 500
      ? 'Something went wrong while handling the request.'
      : error.message;

  const body = { error: message };
  if (status < 500 && error.details) body.details = error.details;
  res.status(status).json(body);
}

module.exports = { errorHandler };
