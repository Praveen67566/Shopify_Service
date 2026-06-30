'use strict';

const { createDatabase } = require('@nyife/shared-config');

const sequelize = createDatabase('shopify-service');

const ShopifyStore = require('./ShopifyStore.model')(sequelize);
const ShopifyNotificationTemplate = require('./ShopifyNotificationTemplate.model')(sequelize);
const ShopifyWebhookEvent = require('./ShopifyWebhookEvent.model')(sequelize);
const ShopifyAbandonedCart = require('./ShopifyAbandonedCart.model')(sequelize);

const models = {
  ShopifyStore,
  ShopifyNotificationTemplate,
  ShopifyWebhookEvent,
  ShopifyAbandonedCart,
};

Object.values(models).forEach((model) => {
  if (model.associate) {
    model.associate(models);
  }
});

module.exports = {
  sequelize,
  ...models,
};
