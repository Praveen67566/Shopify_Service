'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('shopify_webhook_events', {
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
      topic: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      shopify_webhook_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      payload: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('pending', 'processing', 'sent', 'skipped', 'failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      attempts: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      error_message: {
        type: Sequelize.STRING(500),
        allowNull: true,
      },
      processed_at: {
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

    await queryInterface.addIndex('shopify_webhook_events', ['store_id', 'shopify_webhook_id'], {
      name: 'uniq_shopify_webhook_dedupe',
      unique: true,
    });
    await queryInterface.addIndex('shopify_webhook_events', ['status'], {
      name: 'idx_shopify_webhook_status',
    });
    await queryInterface.addIndex('shopify_webhook_events', ['topic'], {
      name: 'idx_shopify_webhook_topic',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('shopify_webhook_events');
  },
};
