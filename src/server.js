'use strict';

const http = require('http');
const app = require('./app');
const config = require('./config');
const { sequelize } = require('./models');
const { testConnection } = require('@nyife/shared-config');
const { processDueAbandonedCarts } = require('./services/shopify.service');

const server = http.createServer(app);

let cartRecoveryTimer = null;

function startCartRecoveryWorker() {
  const tick = async () => {
    try {
      const result = await processDueAbandonedCarts();
      if (result.processed > 0) {
        console.log(
          `[shopify-service] cart recovery worker processed=${result.processed} sent=${result.sent}`
        );
      }
    } catch (err) {
      console.error('[shopify-service] cart recovery worker error:', err.message);
    } finally {
      cartRecoveryTimer = setTimeout(tick, config.cartRecoveryPollIntervalMs);
    }
  };

  cartRecoveryTimer = setTimeout(tick, config.cartRecoveryPollIntervalMs);
}

async function startServer() {
  const dbConnected = await testConnection(sequelize, 'shopify-service');
  if (!dbConnected) {
    console.error('[shopify-service] Failed to connect to database. Exiting.');
    process.exit(1);
  }

  startCartRecoveryWorker();

  server.listen(config.port, () => {
    console.log(`[shopify-service] Server running on port ${config.port} (${config.nodeEnv})`);
    console.log(`[shopify-service] Health check: http://localhost:${config.port}/health`);
  });
}

startServer();

const gracefulShutdown = (signal) => {
  console.log(`[shopify-service] Received ${signal}. Starting graceful shutdown...`);

  if (cartRecoveryTimer) {
    clearTimeout(cartRecoveryTimer);
  }

  server.close(async () => {
    console.log('[shopify-service] HTTP server closed');
    try {
      await sequelize.close();
      console.log('[shopify-service] Database connection closed');
    } catch (err) {
      console.error('[shopify-service] Error closing database:', err.message);
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('[shopify-service] Could not close connections in time — forcing shutdown');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  console.error('[shopify-service] Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('[shopify-service] Unhandled Rejection:', reason);
  process.exit(1);
});

module.exports = server;
