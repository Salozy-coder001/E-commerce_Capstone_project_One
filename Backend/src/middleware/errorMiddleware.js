function notFound(_req, res) {
  res.status(404).json({ message: 'API route not found.' });
}

function errorHandler(err, _req, res, _next) {
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ message: err.message });
  }

  const status = err.statusCode || 500;
  const message = err.message || 'Internal server error.';
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({ message });
}

module.exports = { notFound, errorHandler };
