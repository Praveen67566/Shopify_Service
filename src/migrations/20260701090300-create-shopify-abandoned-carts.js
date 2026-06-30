'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('shopify_abandoned_carts', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('(UUID())'),
        primaryKey: true,
        allowNull: false,
      },
      store_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'shopify_stores', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      shopify_checkout_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      customer_phone: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      checkout_url: {
        type: Sequelize.STRING(1000),
        allowNull: true,
      },
      items_summary: {
        type: Sequelize.STRING(1000),
        allowNull: true,
      },
      total_price: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
      },
      currency: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },
      raw_payload: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('pending', 'sent', 'recovered', 'skipped', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      send_after: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      sent_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('(UTC_TIMESTAMP())'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('(UTC_TIMESTAMP()) ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('shopify_abandoned_carts', ['store_id', 'shopify_checkout_id'], {
      name: 'uniq_shopify_abandoned_checkout',
      unique: true,
    });
    await queryInterface.addIndex('shopify_abandoned_carts', ['status', 'send_after'], {
      name: 'idx_shopify_abandoned_cart_status_send_after',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('shopify_abandoned_carts');
  },
};
