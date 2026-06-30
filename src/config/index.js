'use strict';

require('dotenv').config();

const {
  assertProductionSecret,
  resolveProductionSecret,
} = require('@nyife/shared-utils');

const nodeEnv = process.env.NODE_ENV || 'development';

module.exports = {
  port: parseInt(process.env.SHOPIFY_SERVICE_PORT || '3019', 10),
  nodeEnv,

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
  },

  // Used to encrypt the Shopify Admin API access token at rest.
  encryptionKey: assertProductionSecret('ENCRYPTION_KEY', process.env.ENCRYPTION_KEY, { nodeEnv }),

  // Service-to-service auth (matches the rest of Nyife's internal-service contract).
  internalServiceToken: resolveProductionSecret(
    'SHOPIFY_INTERNAL_SERVICE_TOKEN or INTERNAL_SERVICE_TOKEN',
    [process.env.SHOPIFY_INTERNAL_SERVICE_TOKEN, process.env.INTERNAL_SERVICE_TOKEN],
    { nodeEnv }
  ),

  // Nyife backend used to call the existing developer WhatsApp send APIs.
  apiBaseUrl: process.env.API_BASE_URL || process.env.PUBLIC_API_BASE_URL || 'http://localhost:3000',
  developerApiTimeoutMs: parseInt(process.env.SHOPIFY_DEVELOPER_API_TIMEOUT_MS || '10000', 10),

  // Bounds for webhook payload size and abandoned-cart sequence worker.
  webhookBodyLimit: process.env.SHOPIFY_WEBHOOK_BODY_LIMIT || '2mb',
  cartRecoveryPollIntervalMs: parseInt(process.env.SHOPIFY_CART_RECOVERY_POLL_INTERVAL_MS || '60000', 10),
  cartRecoveryBatchSize: parseInt(process.env.SHOPIFY_CART_RECOVERY_BATCH_SIZE || '50', 10),

  frontendUrl: process.env.PUBLIC_FRONTEND_URL || process.env.FRONTEND_URL || 'http://localhost:5173',
};
