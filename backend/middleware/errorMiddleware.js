// Global Error Handling Middleware

const errorHandler = (err, req, res, next) => {
  console.error('SERVER ERROR CAUGHT BY MIDDLEWARE:');
  console.error(err.stack || err.message || err);

  const status = err.status || 500;
  const message = err.message || 'An unexpected server error occurred.';

  res.status(status).json({
    error: message,
    // Only include stack traces in non-production environments if needed
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
};

module.exports = errorHandler;
