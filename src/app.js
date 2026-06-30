'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const winston = require('winston');

const config = require('./config');
const shopifyRoutes = require('./routes/shopify.routes');
const { errorHandler } = require('@nyife/shared-middleware');

const logger = winston.createLogger({
  level: config.nodeEnv === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    config.nodeEnv === 'production'
      ? winston.format.json()
      : winston.format.combine(winston.format.colorize(), winston.format.simple())
  ),
  defaultMeta: { service: 'shopify-service' },
  transports: [new winston.transports.Console()],
});

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

app.use(
  cors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(','),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Organization-Id'],
  })
);

// NOTE: the raw-body Shopify webhook route registers its own express.raw()
// parser inside shopify.routes.js, before this generic json() parser runs
// for that path. Express applies route-specific middleware first.
app.use(express.json({ limit: config.webhookBodyLimit }));
app.use(express.urlencoded({ extended: true, limit: '256kb' }));

const morganFormat = config.nodeEnv === 'production' ? 'combined' : 'dev';
app.use(morgan(morganFormat, { stream: { write: (message) => logger.info(message.trim()) } }));

app.get('/health', (_req, res) => {
  const payload = config.nodeEnv === 'production'
    ? { status: 'ok' }
    : { status: 'ok', service: 'shopify-service', timestamp: new Date().toISOString(), uptime: process.uptime() };
  res.status(200).json(payload);
});

app.use('/api/v1/shopify', shopifyRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

app.use(errorHandler);

module.exports = app;
