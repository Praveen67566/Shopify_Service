'use strict';

const { z } = require('zod');

const shopDomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/, 'Must be a valid *.myshopify.com domain');

const connectStoreSchema = z.object({
  shop_domain: shopDomainSchema,
  access_token: z.string().trim().min(10, 'Admin API access token is required'),
  webhook_secret: z.string().trim().min(1).optional().nullable(),
  developer_api_token: z.string().trim().min(10, 'Nyife developer API token is required'),
  from_phone: z.string().trim().min(5).optional().nullable(),
});

const updateStoreSchema = z.object({
  access_token: z.string().trim().min(10).optional(),
  webhook_secret: z.string().trim().min(1).optional().nullable(),
  developer_api_token: z.string().trim().min(10).optional(),
  from_phone: z.string().trim().min(5).optional().nullable(),
  status: z.enum(['active', 'inactive']).optional(),
  enabled_events: z.record(z.boolean()).optional(),
  cart_recovery_config: z
    .object({
      enabled: z.boolean().optional(),
      delay_minutes: z.coerce.number().int().min(5).max(10080).optional(),
      discount_code: z.string().trim().max(64).optional().nullable(),
      discount_percent: z.coerce.number().min(0).max(100).optional().nullable(),
    })
    .optional(),
});

const eventTypeSchema = z.enum(['order_confirmation', 'shipping_update', 'abandoned_cart']);

const upsertTemplateMappingSchema = z.object({
  event_type: eventTypeSchema,
  whatsapp_template_id: z.string().uuid('Valid WhatsApp template id is required'),
  whatsapp_template_name: z.string().trim().max(255).optional().nullable(),
  variable_mapping: z.record(z.string()).optional().default({}),
  is_enabled: z.boolean().optional().default(true),
});

const storeIdParamSchema = z.object({
  storeId: z.string().uuid('Valid store id is required'),
});

const templateIdParamSchema = z.object({
  storeId: z.string().uuid('Valid store id is required'),
  templateId: z.string().uuid('Valid template id is required'),
});

const webhookTopicHeaderSchema = z.string().trim().min(1, 'Missing X-Shopify-Topic header');

module.exports = {
  shopDomainSchema,
  connectStoreSchema,
  updateStoreSchema,
  eventTypeSchema,
  upsertTemplateMappingSchema,
  storeIdParamSchema,
  templateIdParamSchema,
  webhookTopicHeaderSchema,
};
