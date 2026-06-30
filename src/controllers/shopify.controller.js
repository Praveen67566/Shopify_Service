'use strict';

const shopifyService = require('../services/shopify.service');
const { successResponse } = require('@nyife/shared-utils');
const {
  connectStoreSchema,
  updateStoreSchema,
  upsertTemplateMappingSchema,
} = require('../validations/shopify.validation');

async function connectStore(req, res) {
  const data = connectStoreSchema.parse(req.body);
  const result = await shopifyService.connectStore(req.organizationId, data);
  return successResponse(res, result, 'Shopify store connected successfully', 201);
}

async function listStores(req, res) {
  const stores = await shopifyService.listStores(req.organizationId);
  return successResponse(res, { stores }, 'Stores retrieved successfully');
}

async function getStore(req, res) {
  const store = await shopifyService.getStoreForOrg(req.organizationId, req.params.storeId);
  return successResponse(res, { store: store.toSafeJSON(), webhook_url: shopifyService.buildWebhookUrl() }, 'Store retrieved successfully');
}

async function updateStore(req, res) {
  const data = updateStoreSchema.parse(req.body);
  const store = await shopifyService.updateStore(req.organizationId, req.params.storeId, data);
  return successResponse(res, { store }, 'Store updated successfully');
}

async function disconnectStore(req, res) {
  const result = await shopifyService.disconnectStore(req.organizationId, req.params.storeId);
  return successResponse(res, result, 'Store disconnected successfully');
}

async function upsertTemplateMapping(req, res) {
  const data = upsertTemplateMappingSchema.parse(req.body);
  const mapping = await shopifyService.upsertTemplateMapping(req.organizationId, req.params.storeId, data);
  return successResponse(res, { mapping }, 'Template mapping saved successfully', 201);
}

async function listTemplateMappings(req, res) {
  const mappings = await shopifyService.listTemplateMappings(req.organizationId, req.params.storeId);
  return successResponse(res, { mappings }, 'Template mappings retrieved successfully');
}

async function deleteTemplateMapping(req, res) {
  const result = await shopifyService.deleteTemplateMapping(
    req.organizationId,
    req.params.storeId,
    req.params.templateId
  );
  return successResponse(res, result, 'Template mapping removed successfully');
}

/**
 * Public Shopify webhook ingress. Auth is handled by verifyShopifyWebhook
 * middleware (HMAC signature), not gateway JWT/org auth.
 */
async function receiveWebhook(req, res) {
  await shopifyService.ingestWebhook({
    store: req.shopifyStore,
    topic: req.shopifyTopic,
    webhookId: req.shopifyWebhookId,
    payload: req.body,
  });

  // Shopify expects a fast 200 regardless of downstream WhatsApp send outcome.
  return res.status(200).json({ success: true });
}

module.exports = {
  connectStore,
  listStores,
  getStore,
  updateStore,
  disconnectStore,
  upsertTemplateMapping,
  listTemplateMappings,
  deleteTemplateMapping,
  receiveWebhook,
};
