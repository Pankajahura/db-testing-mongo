// MongoDB surfaces a duplicate-key violation as error code 11000.
const mongoErrorMap = {
  11000: {
    status: 409,
    message: 'Duplicate entry. The value you provided already exists.'
  }
};

const errorHandler = (err, req, res, next) => {
  console.error('Unhandled error:', err.message);

  const mongoMeta = typeof err.code === 'number' ? mongoErrorMap[err.code] : undefined;
  const status = (err.status || mongoMeta?.status || 500);
  const payload = {
    message: mongoMeta?.message || err.message || 'Something went wrong.'
  };

  if (process.env.NODE_ENV !== 'production' && err.stack) {
    payload.stack = err.stack;
  }

  res.status(status).json(payload);
};

module.exports = errorHandler;
