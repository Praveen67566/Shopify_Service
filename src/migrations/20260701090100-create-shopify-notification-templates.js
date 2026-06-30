'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('shopify_notification_templates', {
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
      event_type: {
        type: Sequelize.ENUM('order_confirmation', 'shipping_update', 'abandoned_cart'),
        allowNull: false,
      },
      whatsapp_template_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      whatsapp_template_name: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      variable_mapping: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      is_enabled: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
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

    await queryInterface.addIndex('shopify_notification_templates', ['store_id', 'event_type'], {
      name: 'uniq_shopify_store_event_type',
      unique: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('shopify_notification_templates');
  },
};
