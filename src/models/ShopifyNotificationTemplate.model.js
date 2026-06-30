'use strict';

const { DataTypes } = require('sequelize');

const EVENT_TYPES = Object.freeze([
  'order_confirmation',
  'shipping_update',
  'abandoned_cart',
]);

module.exports = (sequelize) => {
  const ShopifyNotificationTemplate = sequelize.define(
    'ShopifyNotificationTemplate',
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
      event_type: {
        type: DataTypes.ENUM(...EVENT_TYPES),
        allowNull: false,
      },
      // Nyife WhatsApp template id (from template-service) used for this event
      whatsapp_template_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      whatsapp_template_name: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      // Maps Nyife template variable index/name -> Shopify payload field path,
      // e.g. { "1": "order_number", "2": "total_price" }
      variable_mapping: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
      },
      is_enabled: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: 'shopify_notification_templates',
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: 'uniq_shopify_store_event_type',
          unique: true,
          fields: ['store_id', 'event_type'],
        },
      ],
    }
  );

  ShopifyNotificationTemplate.EVENT_TYPES = EVENT_TYPES;

  ShopifyNotificationTemplate.associate = (models) => {
    ShopifyNotificationTemplate.belongsTo(models.ShopifyStore, {
      foreignKey: 'store_id',
      as: 'store',
    });
  };

  return ShopifyNotificationTemplate;
};
