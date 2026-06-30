'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ShopifyWebhookEvent = sequelize.define(
    'ShopifyWebhookEvent',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      store_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      topic: {
        // e.g. orders/create, fulfillments/update, checkouts/create
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      shopify_webhook_id: {
        // X-Shopify-Webhook-Id header, used for dedupe
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      payload: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('pending', 'processing', 'sent', 'skipped', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      error_message: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      processed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'shopify_webhook_events',
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: 'uniq_shopify_webhook_dedupe',
          unique: true,
          fields: ['store_id', 'shopify_webhook_id'],
        },
        { name: 'idx_shopify_webhook_status', fields: ['status'] },
        { name: 'idx_shopify_webhook_topic', fields: ['topic'] },
      ],
    }
  );

  ShopifyWebhookEvent.associate = (models) => {
    ShopifyWebhookEvent.belongsTo(models.ShopifyStore, {
      foreignKey: 'store_id',
      as: 'store',
    });
  };

  return ShopifyWebhookEvent;
};
