'use strict';

const fs = require('fs');
const path = require('path');
const { sequelize, Sequelize } = require('../config/database');
const logger = require('../utils/logger');

const basename = path.basename(__filename);
const db = {};

// Load all model files
fs.readdirSync(__dirname)
  .filter((file) => {
    return (
      file.indexOf('.') !== 0 &&
      file !== basename &&
      file.slice(-3) === '.js'
    );
  })
  .forEach((file) => {
    try {
      const modelFactory = require(path.join(__dirname, file));

      if (typeof modelFactory === 'function') {
        const model = modelFactory(sequelize, Sequelize.DataTypes);
        db[model.name] = model;
        logger.info(`Loaded model: ${model.name}`);
      }
    } catch (error) {
      logger.error(`Failed to load model ${file}:`, error);
      throw error;
    }
  });

// Setup associations
Object.keys(db).forEach((modelName) => {
  if (typeof db[modelName].associate === 'function') {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;