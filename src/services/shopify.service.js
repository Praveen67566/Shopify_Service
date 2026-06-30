'use strict';

const crypto = require('crypto');
const { AppError } = require('@nyife/shared-utils');
const config = require('../config');
const {
  ShopifyStore,
  ShopifyNotificationTemplate,
  ShopifyWebhookEvent,
  ShopifyAbandonedCart,
} = require('../models');

const WEBHOOK_BASE_PATH = '/api/v1/shopify/webhooks';

// ---------------------------------------------------------------------------
// Store management
// ---------------------------------------------------------------------------

async function connectStore(organizationId, data) {
  const existing = await ShopifyStore.findOne({
    where: { shop_domain: data.shop_domain },
    paranoid: false,
  });

  if (existing && existing.organization_id !== organizationId) {
    throw AppError.conflict('This Shopify store is already connected to another organization.');
  }

  const payload = {
    organization_id: organizationId,
    shop_domain: data.shop_domain,
    from_phone: data.from_phone || null,
    enabled_events: {
      'orders/create': true,
      'fulfillments/create': true,
      'fulfillments/update': true,
      'checkouts/create': Boolean(data.enable_cart_recovery),
    },
    cart_recovery_config: {
      enabled: false,
      delay_minutes: 60,
      discount_code: null,
      discount_percent: null,
    },
    status: 'active',
    last_error: null,
  };

  let store;
  if (existing) {
    store = existing;
    Object.assign(store, payload);
  } else {
    store = ShopifyStore.build(payload);
  }

  store.setAccessToken(data.access_token);
  store.setDeveloperApiToken(data.developer_api_token);
  if (data.webhook_secret) {
    store.setWebhookSecret(data.webhook_secret);
  }

  await store.save();

  return {
    store: store.toSafeJSON(),
    webhook_url: buildWebhookUrl(),
  };
}

function buildWebhookUrl() {
  return `${String(config.apiBaseUrl || '').replace(/\/+$/, '')}${WEBHOOK_BASE_PATH}`;
}

async function getStoreForOrg(organizationId, storeId) {
  const store = await ShopifyStore.findOne({
    where: { id: storeId, organization_id: organizationId },
  });
  if (!store) {
    throw AppError.notFound('Shopify store not found');
  }
  return store;
}

async function listStores(organizationId) {
  const stores = await ShopifyStore.findAll({ where: { organization_id: organizationId } });
  return stores.map((s) => s.toSafeJSON());
}

async function updateStore(organizationId, storeId, data) {
  const store = await ShopifyStore.scope('withSecrets').findOne({
    where: { id: storeId, organization_id: organizationId },
  });
  if (!store) {
    throw AppError.notFound('Shopify store not found');
  }

  if (data.access_token) store.setAccessToken(data.access_token);
  if (data.developer_api_token) store.setDeveloperApiToken(data.developer_api_token);
  if (data.webhook_secret !== undefined) store.setWebhookSecret(data.webhook_secret);
  if (data.from_phone !== undefined) store.from_phone = data.from_phone;
  if (data.status) store.status = data.status;
  if (data.enabled_events) {
    store.enabled_events = { ...(store.enabled_events || {}), ...data.enabled_events };
  }
  if (data.cart_recovery_config) {
    store.cart_recovery_config = { ...(store.cart_recovery_config || {}), ...data.cart_recovery_config };
  }

  await store.save();
  return store.toSafeJSON();
}

async function disconnectStore(organizationId, storeId) {
  const store = await getStoreForOrg(organizationId, storeId);
  await store.destroy();
  return { deleted: true };
}

// ---------------------------------------------------------------------------
// Template mapping
// ---------------------------------------------------------------------------

async function upsertTemplateMapping(organizationId, storeId, data) {
  await getStoreForOrg(organizationId, storeId);

  const [mapping] = await ShopifyNotificationTemplate.findOrCreate({
    where: { store_id: storeId, event_type: data.event_type },
    defaults: { store_id: storeId, ...data },
  });

  if (mapping.whatsapp_template_id !== data.whatsapp_template_id) {
    mapping.whatsapp_template_id = data.whatsapp_template_id;
  }
  mapping.whatsapp_template_name = data.whatsapp_template_name ?? mapping.whatsapp_template_name;
  mapping.variable_mapping = data.variable_mapping ?? mapping.variable_mapping;
  mapping.is_enabled = data.is_enabled ?? mapping.is_enabled;

  await mapping.save();
  return mapping;
}

async function listTemplateMappings(organizationId, storeId) {
  await getStoreForOrg(organizationId, storeId);
  return ShopifyNotificationTemplate.findAll({ where: { store_id: storeId } });
}

async function deleteTemplateMapping(organizationId, storeId, templateId) {
  await getStoreForOrg(organizationId, storeId);
  const mapping = await ShopifyNotificationTemplate.findOne({
    where: { id: templateId, store_id: storeId },
  });
  if (!mapping) {
    throw AppError.notFound('Template mapping not found');
  }
  await mapping.destroy();
  return { deleted: true };
}

// ---------------------------------------------------------------------------
// Field extraction helpers (Shopify payload -> flat dot-path lookup)
// ---------------------------------------------------------------------------

function getByPath(obj, path) {
  if (!path) return undefined;
  return path.split('.').reduce((acc, key) => (acc && typeof acc === 'object' ? acc[key] : undefined), obj);
}

function deriveOrderFields(order) {
  return {
    order_number: order.name || order.order_number || String(order.id || ''),
    total_price: order.total_price ? `${order.total_price} ${order.currency || ''}`.trim() : '',
    customer_phone: order.phone || order.shipping_address?.phone || order.customer?.phone || null,
    customer_first_name: order.customer?.first_name || order.shipping_address?.first_name || '',
  };
}

function deriveFulfillmentFields(fulfillment) {
  const trackingNumber = Array.isArray(fulfillment.tracking_numbers)
    ? fulfillment.tracking_numbers[0]
    : fulfillment.tracking_number;
  const trackingUrl = Array.isArray(fulfillment.tracking_urls)
    ? fulfillment.tracking_urls[0]
    : fulfillment.tracking_url;

  return {
    tracking_number: trackingNumber || '',
    tracking_url: trackingUrl || '',
    order_number: fulfillment.name || fulfillment.order_id ? String(fulfillment.order_id) : '',
    customer_phone: fulfillment.destination?.phone || null,
  };
}

function deriveCheckoutFields(checkout, store) {
  const lineItems = Array.isArray(checkout.line_items) ? checkout.line_items : [];
  const itemsSummary = lineItems
    .slice(0, 5)
    .map((item) => `${item.quantity}x ${item.title}`)
    .join(', ');

  let recoveryUrl = checkout.abandoned_checkout_url || checkout.recovery_url || '';
  const cartConfig = store.cart_recovery_config || {};
  if (recoveryUrl && cartConfig.discount_code) {
    const separator = recoveryUrl.includes('?') ? '&' : '?';
    recoveryUrl = `${recoveryUrl}${separator}discount=${encodeURIComponent(cartConfig.discount_code)}`;
  }

  return {
    items_summary: itemsSummary || 'your cart items',
    recovery_url: recoveryUrl,
    total_price: checkout.total_price ? `${checkout.total_price} ${checkout.currency || ''}`.trim() : '',
    customer_phone: checkout.phone || checkout.shipping_address?.phone || checkout.customer?.phone || null,
  };
}

// ---------------------------------------------------------------------------
// Webhook ingestion (fast ack) + processing
// ---------------------------------------------------------------------------

const TOPIC_EVENT_MAP = Object.freeze({
  'orders/create': 'order_confirmation',
  'fulfillments/create': 'shipping_update',
  'fulfillments/update': 'shipping_update',
  'checkouts/create': 'abandoned_cart',
});

async function ingestWebhook({ store, topic, webhookId, payload }) {
  if (webhookId) {
    const existing = await ShopifyWebhookEvent.findOne({
      where: { store_id: store.id, shopify_webhook_id: webhookId },
    });
    if (existing) {
      return existing; // idempotent ack
    }
  }

  const event = await ShopifyWebhookEvent.create({
    store_id: store.id,
    topic,
    shopify_webhook_id: webhookId,
    payload,
    status: 'pending',
  });

  // Process inline; for production scale this should hand off to a queue,
  // but the event row already guarantees we never lose the payload.
  setImmediate(() => {
    processWebhookEvent(event.id).catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[shopify-service] webhook processing failed:', err.message);
    });
  });

  return event;
}

async function processWebhookEvent(eventId) {
  const event = await ShopifyWebhookEvent.findByPk(eventId);
  if (!event || event.status !== 'pending') {
    return;
  }

  event.status = 'processing';
  event.attempts += 1;
  await event.save();

  try {
    const store = await ShopifyStore.scope('withSecrets').findByPk(event.store_id);
    if (!store) {
      throw new Error('Store no longer exists');
    }

    if (store.enabled_events?.[event.topic] === false) {
      event.status = 'skipped';
      event.processed_at = new Date();
      await event.save();
      return;
    }

    if (event.topic === 'checkouts/create') {
      await handleAbandonedCheckout(store, event.payload);
      event.status = 'sent';
    } else {
      const eventType = TOPIC_EVENT_MAP[event.topic];
      const mapping = eventType
        ? await ShopifyNotificationTemplate.findOne({
            where: { store_id: store.id, event_type: eventType, is_enabled: true },
          })
        : null;

      if (!mapping) {
        event.status = 'skipped';
      } else {
        const fields =
          event.topic === 'orders/create'
            ? deriveOrderFields(event.payload)
            : deriveFulfillmentFields(event.payload);

        await sendWhatsAppForMapping(store, mapping, fields);
        event.status = 'sent';
      }
    }

    event.processed_at = new Date();
    await event.save();
  } catch (error) {
    event.status = 'failed';
    event.error_message = String(error.message || error).slice(0, 500);
    event.processed_at = new Date();
    await event.save();
    throw error;
  }
}

async function handleAbandonedCheckout(store, checkout) {
  const cartConfig = store.cart_recovery_config || {};
  if (!cartConfig.enabled) {
    return;
  }

  const checkoutId = String(checkout.id || checkout.token || '');
  if (!checkoutId) {
    return;
  }

  const fields = deriveCheckoutFields(checkout, store);
  const delayMinutes = Number(cartConfig.delay_minutes) || 60;
  const sendAfter = new Date(Date.now() + delayMinutes * 60 * 1000);

  await ShopifyAbandonedCart.findOrCreate({
    where: { store_id: store.id, shopify_checkout_id: checkoutId },
    defaults: {
      store_id: store.id,
      shopify_checkout_id: checkoutId,
      customer_phone: fields.customer_phone,
      checkout_url: fields.recovery_url,
      items_summary: fields.items_summary,
      total_price: checkout.total_price || null,
      currency: checkout.currency || null,
      raw_payload: checkout,
      status: 'pending',
      send_after: sendAfter,
    },
  });
}

/**
 * Cart recovery worker entry point: sends WhatsApp messages for abandoned
 * carts whose send_after has elapsed and that have not been recovered.
 */
async function processDueAbandonedCarts(limit = config.cartRecoveryBatchSize) {
  const due = await ShopifyAbandonedCart.findAll({
    where: {
      status: 'pending',
      send_after: { [require('sequelize').Op.lte]: new Date() },
    },
    limit,
  });

  let sent = 0;
  for (const cart of due) {
    try {
      const store = await ShopifyStore.scope('withSecrets').findByPk(cart.store_id);
      if (!store || store.status !== 'active' || !store.cart_recovery_config?.enabled) {
        cart.status = 'skipped';
        await cart.save();
        continue;
      }

      const mapping = await ShopifyNotificationTemplate.findOne({
        where: { store_id: store.id, event_type: 'abandoned_cart', is_enabled: true },
      });

      if (!mapping || !cart.customer_phone) {
        cart.status = 'skipped';
        await cart.save();
        continue;
      }

      await sendWhatsAppForMapping(store, mapping, {
        items_summary: cart.items_summary,
        recovery_url: cart.checkout_url,
        total_price: cart.total_price ? `${cart.total_price} ${cart.currency || ''}`.trim() : '',
        customer_phone: cart.customer_phone,
      });

      cart.status = 'sent';
      cart.sent_at = new Date();
      await cart.save();
      sent += 1;
    } catch (error) {
      cart.status = 'failed';
      await cart.save();
      // eslint-disable-next-line no-console
      console.error('[shopify-service] cart recovery send failed:', error.message);
    }
  }

  return { processed: due.length, sent };
}

// ---------------------------------------------------------------------------
// WhatsApp dispatch via Nyife developer API
// ---------------------------------------------------------------------------

async function sendWhatsAppForMapping(store, mapping, fields) {
  const phone = normalizePhone(fields.customer_phone);
  if (!phone) {
    throw new Error('No customer phone number available for WhatsApp send');
  }

  const variableMapping = mapping.variable_mapping || {};
  const components = buildTemplateComponents(variableMapping, fields);

  const url = `${String(config.apiBaseUrl || '').replace(/\/+$/, '')}/api/v1/developer/send/template`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.developerApiTimeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${store.getDeveloperApiToken()}`,
      },
      body: JSON.stringify({
        to: phone,
        from_phone: store.from_phone || undefined,
        template_id: mapping.whatsapp_template_id,
        template_name: mapping.whatsapp_template_name || undefined,
        components,
      }),
      signal: controller.signal,
    });

    const raw = await response.text();
    const json = raw ? JSON.parse(raw) : null;

    if (!response.ok) {
      throw new Error(json?.message || `Nyife developer API send failed (${response.status})`);
    }

    return json;
  } finally {
    clearTimeout(timeout);
  }
}

function buildTemplateComponents(variableMapping, fields) {
  const parameters = Object.keys(variableMapping)
    .sort((a, b) => Number(a) - Number(b))
    .map((index) => {
      const fieldPath = variableMapping[index];
      const value = getByPath(fields, fieldPath) ?? fields[fieldPath] ?? '';
      return { type: 'text', text: String(value) };
    });

  if (parameters.length === 0) {
    return [];
  }

  return [
    {
      type: 'body',
      parameters,
    },
  ];
}

function normalizePhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/[^\d+]/g, '');
  return digits || null;
}

function verifyWebhookSecretFormat(secret) {
  return typeof secret === 'string' && secret.length >= 8;
}

module.exports = {
  connectStore,
  getStoreForOrg,
  listStores,
  updateStore,
  disconnectStore,
  buildWebhookUrl,
  upsertTemplateMapping,
  listTemplateMappings,
  deleteTemplateMapping,
  ingestWebhook,
  processWebhookEvent,
  processDueAbandonedCarts,
  verifyWebhookSecretFormat,
  // exported for tests
  deriveOrderFields,
  deriveFulfillmentFields,
  deriveCheckoutFields,
};
