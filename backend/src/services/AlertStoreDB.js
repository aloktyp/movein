const AlertModel = require('../models/AlertModel');
const { v4: uuidv4 } = require('uuid');
const logger = require('../config/logger');

class AlertStoreDB {
  async createAlert(alertData) {
    try {
      const alert = new AlertModel({
        alertId: uuidv4(),
        sourceType: alertData.sourceType,
        severity: alertData.severity || 'INFO',
        timestamp: alertData.timestamp || new Date(),
        status: 'OPEN',
        metadata: alertData.metadata,
        stateHistory: [{
          status: 'OPEN',
          timestamp: new Date(),
          reason: 'Alert created'
        }]
      });

      await alert.save();
      logger.info(`Alert created: ${alert.alertId}`, { sourceType: alert.sourceType });
      return alert;
    } catch (error) {
      logger.error('Error creating alert', { error: error.message });
      throw error;
    }
  }

  async getAlert(alertId) {
    try {
      return await AlertModel.findOne({ alertId });
    } catch (error) {
      logger.error('Error getting alert', { error: error.message, alertId });
      throw error;
    }
  }

  async getAllAlerts(filters = {}) {
    try {
      const query = {};
      
      if (filters.status) query.status = filters.status;
      if (filters.sourceType) query.sourceType = filters.sourceType;
      if (filters.severity) query.severity = filters.severity;

      return await AlertModel.find(query).sort({ timestamp: -1 }).limit(filters.limit || 1000);
    } catch (error) {
      logger.error('Error getting all alerts', { error: error.message });
      throw error;
    }
  }

  async getAlertsByDriver(driverId) {
    try {
      return await AlertModel.find({ 'metadata.driverId': driverId }).sort({ timestamp: -1 });
    } catch (error) {
      logger.error('Error getting alerts by driver', { error: error.message, driverId });
      throw error;
    }
  }

  async getAlertsBySourceType(sourceType) {
    try {
      return await AlertModel.find({ sourceType }).sort({ timestamp: -1 });
    } catch (error) {
      logger.error('Error getting alerts by source type', { error: error.message, sourceType });
      throw error;
    }
  }

  async getAlertsByStatus(status) {
    try {
      return await AlertModel.find({ status }).sort({ timestamp: -1 });
    } catch (error) {
      logger.error('Error getting alerts by status', { error: error.message, status });
      throw error;
    }
  }

  async updateAlertStatus(alertId, newStatus, reason = '') {
    try {
      const alert = await AlertModel.findOne({ alertId });
      if (!alert) {
        throw new Error(`Alert ${alertId} not found`);
      }
      
      await alert.updateStatus(newStatus, reason);
      logger.info(`Alert ${alertId} status updated to ${newStatus}`, { reason });
      return alert;
    } catch (error) {
      logger.error('Error updating alert status', { error: error.message, alertId });
      throw error;
    }
  }

  async getRecentAlerts(limit = 10) {
    try {
      return await AlertModel.find().sort({ timestamp: -1 }).limit(limit);
    } catch (error) {
      logger.error('Error getting recent alerts', { error: error.message });
      throw error;
    }
  }

  async getAlertStats() {
    try {
      const [total, byStatus, bySeverity, bySourceType] = await Promise.all([
        AlertModel.countDocuments(),
        AlertModel.aggregate([
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ]),
        AlertModel.aggregate([
          { $group: { _id: '$severity', count: { $sum: 1 } } }
        ]),
        AlertModel.aggregate([
          { $group: { _id: '$sourceType', count: { $sum: 1 } } }
        ])
      ]);

      return {
        total,
        byStatus: this._formatAggregation(byStatus, ['OPEN', 'ESCALATED', 'AUTO-CLOSED', 'RESOLVED']),
        bySeverity: this._formatAggregation(bySeverity, ['INFO', 'WARNING', 'CRITICAL']),
        bySourceType: this._formatAggregation(bySourceType)
      };
    } catch (error) {
      logger.error('Error getting alert stats', { error: error.message });
      throw error;
    }
  }

  _formatAggregation(data, keys = null) {
    const result = {};
    
    if (keys) {
      keys.forEach(key => result[key] = 0);
    }
    
    data.forEach(item => {
      result[item._id] = item.count;
    });
    
    return result;
  }

  async getTopOffenders(limit = 5) {
    try {
      const offenders = await AlertModel.aggregate([
        {
          $match: {
            status: { $in: ['OPEN', 'ESCALATED'] }
          }
        },
        {
          $group: {
            _id: '$metadata.driverId',
            driverName: { $first: '$metadata.driverName' },
            openAlertCount: { $sum: 1 },
            criticalCount: {
              $sum: { $cond: [{ $eq: ['$severity', 'CRITICAL'] }, 1, 0] }
            },
            alerts: {
              $push: {
                alertId: '$alertId',
                sourceType: '$sourceType',
                severity: '$severity',
                timestamp: '$timestamp'
              }
            }
          }
        },
        {
          $project: {
            driverId: '$_id',
            driverName: 1,
            openAlertCount: 1,
            criticalCount: 1,
            alerts: { $slice: ['$alerts', 10] }
          }
        },
        { $sort: { openAlertCount: -1 } },
        { $limit: limit }
      ]);

      return offenders.map(o => ({
        driverId: o.driverId,
        driverName: o.driverName || `Driver ${o.driverId}`,
        openAlertCount: o.openAlertCount,
        criticalCount: o.criticalCount,
        alerts: o.alerts
      }));
    } catch (error) {
      logger.error('Error getting top offenders', { error: error.message });
      throw error;
    }
  }
}

module.exports = new AlertStoreDB();
