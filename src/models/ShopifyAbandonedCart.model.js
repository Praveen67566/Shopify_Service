'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ShopifyAbandonedCart = sequelize.define(
    'ShopifyAbandonedCart',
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
      shopify_checkout_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      customer_phone: {
        type: DataTypes.STRING(20),
        allowNull: true,
      },
      checkout_url: {
        type: DataTypes.STRING(1000),
        allowNull: true,
      },
      items_summary: {
        type: DataTypes.STRING(1000),
        allowNull: true,
      },
      total_price: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      currency: {
        type: DataTypes.STRING(10),
        allowNull: true,
      },
      raw_payload: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('pending', 'sent', 'recovered', 'skipped', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      // when the recovery WhatsApp message should be sent (created_at + delay_minutes)
      send_after: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      sent_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'shopify_abandoned_carts',
      timestamps: true,
      underscored: true,
      indexes: [
        {
          name: 'uniq_shopify_abandoned_checkout',
          unique: true,
          fields: ['store_id', 'shopify_checkout_id'],
        },
        { name: 'idx_shopify_abandoned_cart_status_send_after', fields: ['status', 'send_after'] },
      ],
    }
  );

  ShopifyAbandonedCart.associate = (models) => {
    ShopifyAbandonedCart.belongsTo(models.ShopifyStore, {
      foreignKey: 'store_id',
      as: 'store',
    });
  };

  return ShopifyAbandonedCart;
};
