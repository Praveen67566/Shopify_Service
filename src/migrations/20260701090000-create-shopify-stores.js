'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('shopify_stores', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('(UUID())'),
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      shop_domain: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      access_token_encrypted: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      webhook_secret_encrypted: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      from_phone: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      developer_api_token_encrypted: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'error'),
        allowNull: false,
        defaultValue: 'active',
      },
      last_error: {
        type: Sequelize.STRING(500),
        allowNull: true,
      },
      enabled_events: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      cart_recovery_config: {
        type: Sequelize.JSON,
        allowNull: false,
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
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('shopify_stores', ['organization_id'], {
      name: 'idx_shopify_stores_organization_id',
    });
    await queryInterface.addIndex('shopify_stores', ['shop_domain'], {
      name: 'uniq_shopify_stores_shop_domain',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('shopify_stores');
  },
};
