'use strict';

/**
 * Custom memory-based IP rate limiter middleware
 * Prevents DDoS, brute-force attacks, and API abuse.
 */
const rateLimiter = (options = {}) => {
  const windowMs = options.windowMs || 60000; // default 1 minute
  const max = options.max || 100; // default 100 requests per window
  const message = options.message || 'Too many requests, please try again later.';

  // In-memory request store: ip -> { count, resetTime }
  const ipStore = new Map();

  // Cleanup store occasionally to prevent memory leaks
  setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of ipStore.entries()) {
      if (now > data.resetTime) {
        ipStore.delete(ip);
      }
    }
  }, windowMs * 2);

  return (req, res, next) => {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const now = Date.now();

    if (!ipStore.has(ip)) {
      ipStore.set(ip, {
        count: 1,
        resetTime: now + windowMs
      });
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', max - 1);
      return next();
    }

    const clientData = ipStore.get(ip);

    if (now > clientData.resetTime) {
      // Window expired, reset
      clientData.count = 1;
      clientData.resetTime = now + windowMs;
      res.setHeader('X-RateLimit-Limit', max);
      res.setHeader('X-RateLimit-Remaining', max - 1);
      return next();
    }

    clientData.count += 1;
    const remaining = Math.max(0, max - clientData.count);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);

    if (clientData.count > max) {
      const retryAfterSeconds = Math.ceil((clientData.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      return res.status(429).json({
        error: message,
        retryAfterSeconds
      });
    }

    next();
  };
};

module.exports = rateLimiter;
