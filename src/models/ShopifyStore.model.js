'use strict';

const { DataTypes } = require('sequelize');
const { encrypt, decrypt } = require('@nyife/shared-utils');

module.exports = (sequelize) => {
  const ShopifyStore = sequelize.define(
    'ShopifyStore',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      organization_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      shop_domain: {
        // e.g. mystore.myshopify.com
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      access_token_encrypted: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      webhook_secret_encrypted: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      // Nyife sender phone used for outbound WhatsApp sends (from_phone for /api/v1/developer/send*)
      from_phone: {
        type: DataTypes.STRING(20),
        allowNull: true,
      },
      developer_api_token_encrypted: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'error'),
        allowNull: false,
        defaultValue: 'active',
      },
      last_error: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      // Per-event toggle: { "orders/create": true, "fulfillments/create": true, ... }
      enabled_events: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      // { enabled: bool, delay_minutes: int, discount_code: string, discount_percent: number }
      cart_recovery_config: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: { enabled: false, delay_minutes: 60, discount_code: null, discount_percent: null },
      },
    },
    {
      tableName: 'shopify_stores',
      timestamps: true,
      underscored: true,
      paranoid: true,
      defaultScope: {
        attributes: {
          exclude: ['access_token_encrypted', 'webhook_secret_encrypted', 'developer_api_token_encrypted'],
        },
      },
      scopes: {
        withSecrets: {
          attributes: { include: ['access_token_encrypted', 'webhook_secret_encrypted', 'developer_api_token_encrypted'] },
        },
      },
    }
  );

  ShopifyStore.prototype.setAccessToken = function (plainToken) {
    this.access_token_encrypted = encrypt(plainToken);
  };

  ShopifyStore.prototype.getAccessToken = function () {
    return this.access_token_encrypted ? decrypt(this.access_token_encrypted) : null;
  };

  ShopifyStore.prototype.setWebhookSecret = function (plainSecret) {
    this.webhook_secret_encrypted = plainSecret ? encrypt(plainSecret) : null;
  };

  ShopifyStore.prototype.getWebhookSecret = function () {
    return this.webhook_secret_encrypted ? decrypt(this.webhook_secret_encrypted) : null;
  };

  ShopifyStore.prototype.setDeveloperApiToken = function (plainToken) {
    this.developer_api_token_encrypted = encrypt(plainToken);
  };

  ShopifyStore.prototype.getDeveloperApiToken = function () {
    return this.developer_api_token_encrypted ? decrypt(this.developer_api_token_encrypted) : null;
  };

  ShopifyStore.prototype.toSafeJSON = function () {
    return {
      id: this.id,
      organization_id: this.organization_id,
      shop_domain: this.shop_domain,
      from_phone: this.from_phone,
      status: this.status,
      last_error: this.last_error,
      enabled_events: this.enabled_events || {},
      cart_recovery_config: this.cart_recovery_config || {},
      created_at: this.created_at,
      updated_at: this.updated_at,
    };
  };

  ShopifyStore.associate = (models) => {
    ShopifyStore.hasMany(models.ShopifyNotificationTemplate, {
      foreignKey: 'store_id',
      as: 'templates',
    });
    ShopifyStore.hasMany(models.ShopifyWebhookEvent, {
      foreignKey: 'store_id',
      as: 'webhookEvents',
    });
    ShopifyStore.hasMany(models.ShopifyAbandonedCart, {
      foreignKey: 'store_id',
      as: 'abandonedCarts',
    });
  };

  return ShopifyStore;
};
