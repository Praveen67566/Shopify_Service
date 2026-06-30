'use strict';

const crypto = require('crypto');
const { AppError } = require('@nyife/shared-utils');
const { ShopifyStore } = require('../models');

/**
 * Express raw-body capturer for the Shopify webhook route only.
 * Must be mounted with express.raw({ type: 'application/json' }) BEFORE
 * the generic express.json() body parser for this specific path.
 */
function shopifyRawBody() {
  const express = require('express');
  return express.raw({ type: 'application/json', limit: '2mb' });
}

/**
 * Verifies the X-Shopify-Hmac-Sha256 header against the store's webhook secret.
 * Resolves the target store from the shop domain header, attaches it to req.shopifyStore,
 * and re-parses the raw body into req.body for downstream handlers.
 */
async function verifyShopifyWebhook(req, res, next) {
  try {
    const shopDomain = String(req.headers['x-shopify-shop-domain'] || '').trim().toLowerCase();
    const hmacHeader = req.headers['x-shopify-hmac-sha256'];
    const topic = req.headers['x-shopify-topic'];

    if (!shopDomain) {
      throw AppError.badRequest('Missing X-Shopify-Shop-Domain header');
    }
    if (!hmacHeader) {
      throw AppError.unauthorized('Missing X-Shopify-Hmac-Sha256 header');
    }
    if (!topic) {
      throw AppError.badRequest('Missing X-Shopify-Topic header');
    }

    const store = await ShopifyStore.scope('withSecrets').findOne({
      where: { shop_domain: shopDomain },
    });

    if (!store || store.status !== 'active') {
      // Do not leak existence; just reject quietly.
      throw AppError.unauthorized('Unknown or inactive Shopify store');
    }

    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    const secret = store.getWebhookSecret();

    if (secret) {
      const computedHmac = crypto.createHmac('sha256', secret).update(rawBody).digest('base64');
      const computedBuffer = Buffer.from(computedHmac);
      const headerBuffer = Buffer.from(String(hmacHeader));

      const isValid =
        computedBuffer.length === headerBuffer.length &&
        crypto.timingSafeEqual(computedBuffer, headerBuffer);

      if (!isValid) {
        throw AppError.unauthorized('Invalid webhook signature');
      }
    }

    let parsedBody;
    try {
      parsedBody = JSON.parse(rawBody.toString('utf8') || '{}');
    } catch {
      throw AppError.badRequest('Invalid JSON payload');
    }

    req.body = parsedBody;
    req.shopifyStore = store;
    req.shopifyTopic = String(topic);
    req.shopifyWebhookId = req.headers['x-shopify-webhook-id']
      ? String(req.headers['x-shopify-webhook-id'])
      : null;

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { shopifyRawBody, verifyShopifyWebhook };
