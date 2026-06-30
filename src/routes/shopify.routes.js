'use strict';

const express = require('express');
const router = express.Router();

const shopifyController = require('../controllers/shopify.controller');
const { authenticate, organizationResolver, rbac, asyncHandler } = require('@nyife/shared-middleware');
const { shopifyRawBody, verifyShopifyWebhook } = require('../middlewares/shopifyWebhook.middleware');

// ---------------------------------------------------------------------------
// Public Shopify webhook ingress (no JWT/org auth — verified by HMAC instead)
// Mounted with express.raw() so the HMAC can be computed against the exact
// bytes Shopify sent.
// ---------------------------------------------------------------------------
router.post(
  '/webhooks',
  shopifyRawBody(),
  verifyShopifyWebhook,
  asyncHandler(shopifyController.receiveWebhook)
);

// ---------------------------------------------------------------------------
// Org-scoped management routes (Settings -> Integrations -> Shopify)
// ---------------------------------------------------------------------------
router.use(authenticate, organizationResolver);

router.post('/stores', rbac('settings', 'create'), asyncHandler(shopifyController.connectStore));
router.get('/stores', rbac('settings', 'read'), asyncHandler(shopifyController.listStores));
router.get('/stores/:storeId', rbac('settings', 'read'), asyncHandler(shopifyController.getStore));
router.patch('/stores/:storeId', rbac('settings', 'update'), asyncHandler(shopifyController.updateStore));
router.delete('/stores/:storeId', rbac('settings', 'delete'), asyncHandler(shopifyController.disconnectStore));

router.post(
  '/stores/:storeId/templates',
  rbac('settings', 'update'),
  asyncHandler(shopifyController.upsertTemplateMapping)
);
router.get(
  '/stores/:storeId/templates',
  rbac('settings', 'read'),
  asyncHandler(shopifyController.listTemplateMappings)
);
router.delete(
  '/stores/:storeId/templates/:templateId',
  rbac('settings', 'update'),
  asyncHandler(shopifyController.deleteTemplateMapping)
);

module.exports = router;
