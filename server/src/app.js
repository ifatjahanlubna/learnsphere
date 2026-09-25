'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');

const app = express();
app.disable('x-powered-by');

// ─── Core Middleware ─────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Request Logger (dev only) ────────────────────────────────────────────────
if (process.env.NODE_ENV === 'development') {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    next();
  });
}

// ─── Rate Limiter ────────────────────────────────────────────────────────────
const generalLimit = require('./middleware/rateLimitMiddleware')({
  windowMs: 60000,
  max: 100,
  message: 'Too many API requests. Please slow down.'
});

// ─── Routes ──────────────────────────────────────────────────────────────────
// Health check — publicly accessible
app.get('/api/v1/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    res.json({
      status: 'ok',
      service: 'LearnSphere API',
      version: '1.0.0',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      error: err.message,
    });
  }
});

// Mount modular routers
app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/dashboard', generalLimit, require('./routes/dashboardRoutes'));
app.use('/api/v1/catalog', generalLimit, require('./routes/catalogRoutes'));
app.use('/api/v1/assessments', generalLimit, require('./routes/assessmentRoutes'));
app.use('/api/v1/courses', generalLimit, require('./routes/courseRoutes'));
app.use('/api/v1/progress', generalLimit, require('./routes/progressRoutes'));   
app.use('/api/v1/admin', generalLimit, require('./routes/adminRoutes'));
app.use('/api/v1/study-buddies', generalLimit, require('./routes/studyBuddyRoutes'));
app.use('/api/v1/notifications', generalLimit, require('./routes/notificationRoutes'));
app.use('/api/v1/study-sessions', generalLimit, require('./routes/studySessionRoutes'));
app.use('/api/v1/attention', generalLimit, require('./routes/attentionRoutes'));

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

// ─── Global Error Handler ────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('[ERROR]', err.message);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

module.exports = app;
