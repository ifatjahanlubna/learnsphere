'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const http = require('http');
const { Server: SocketIO } = require('socket.io');
const app = require('./src/app');
const { sequelize } = require('./src/models');

const PORT = parseInt(process.env.PORT, 10) || 5000;

const server = http.createServer(app);

// ─── Socket.IO ──────────────────────────────────────────────────────────────
const io = new SocketIO(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

require('./src/sockets/socketHandler')(io);

// Attach io to app so controllers can emit events
app.set('io', io);

// ─── Start ───────────────────────────────────────────────────────────────────
async function startServer() {
  try {
    await sequelize.authenticate();
    console.log(' PostgreSQL connected');

    server.listen(PORT, () => {
      console.log(`\n LearnSphere API server running on http://localhost:${PORT}`);
      console.log(`   Health check: http://localhost:${PORT}/api/v1/health`);
      console.log(`   Environment: ${process.env.NODE_ENV || 'development'}\n`);
    });
  } catch (err) {
    console.error(' Failed to connect to database:', err.message);
    process.exit(1);
  }
}

startServer();
