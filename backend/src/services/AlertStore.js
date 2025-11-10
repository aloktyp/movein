const Alert = require('../models/Alert');
const logger = require('../config/logger');

class AlertStore {
  constructor() {
    this.alerts = new Map();
    this.alertsByDriver = new Map();
    this.alertsBySourceType = new Map();
  }

  createAlert(alertData) {
    try {
      const alert = new Alert(alertData);
      this.alerts.set(alert.alertId, alert);

      // Index by driver
      const driverId = alert.metadata.driverId;
      if (driverId) {
        if (!this.alertsByDriver.has(driverId)) {
          this.alertsByDriver.set(driverId, []);
        }
        this.alertsByDriver.get(driverId).push(alert.alertId);
      }

      // Index by source type
      if (!this.alertsBySourceType.has(alert.sourceType)) {
        this.alertsBySourceType.set(alert.sourceType, []);
      }
      this.alertsBySourceType.get(alert.sourceType).push(alert.alertId);

      logger.info(`Alert created: ${alert.alertId}`, { sourceType: alert.sourceType });
      return alert;
    } catch (error) {
      logger.error('Error creating alert', { error: error.message });
      throw error;
    }
  }

  getAlert(alertId) {
    return this.alerts.get(alertId);
  }

  getAllAlerts() {
    return Array.from(this.alerts.values());
  }

  getAlertsByDriver(driverId) {
    const alertIds = this.alertsByDriver.get(driverId) || [];
    return alertIds.map(id => this.alerts.get(id)).filter(Boolean);
  }

  getAlertsBySourceType(sourceType) {
    const alertIds = this.alertsBySourceType.get(sourceType) || [];
    return alertIds.map(id => this.alerts.get(id)).filter(Boolean);
  }

  getAlertsByStatus(status) {
    return this.getAllAlerts().filter(alert => alert.status === status);
  }

  updateAlertStatus(alertId, newStatus, reason = '') {
    const alert = this.alerts.get(alertId);
    if (!alert) {
      throw new Error(`Alert ${alertId} not found`);
    }
    alert.updateStatus(newStatus, reason);
    logger.info(`Alert ${alertId} status updated to ${newStatus}`, { reason });
    return alert;
  }

  getRecentAlerts(limit = 10) {
    return this.getAllAlerts()
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }

  getAlertStats() {
    const alerts = this.getAllAlerts();
    return {
      total: alerts.length,
      byStatus: {
        OPEN: alerts.filter(a => a.status === 'OPEN').length,
        ESCALATED: alerts.filter(a => a.status === 'ESCALATED').length,
        AUTO_CLOSED: alerts.filter(a => a.status === 'AUTO-CLOSED').length,
        RESOLVED: alerts.filter(a => a.status === 'RESOLVED').length
      },
      bySeverity: {
        INFO: alerts.filter(a => a.severity === 'INFO').length,
        WARNING: alerts.filter(a => a.severity === 'WARNING').length,
        CRITICAL: alerts.filter(a => a.severity === 'CRITICAL').length
      },
      bySourceType: this.getSourceTypeStats()
    };
  }

  getSourceTypeStats() {
    const stats = {};
    for (const [sourceType, alertIds] of this.alertsBySourceType) {
      stats[sourceType] = alertIds.length;
    }
    return stats;
  }

  getTopOffenders(limit = 5) {
    const driverStats = [];
    
    for (const [driverId, alertIds] of this.alertsByDriver) {
      const alerts = alertIds.map(id => this.alerts.get(id)).filter(Boolean);
      const openAlerts = alerts.filter(a => a.status === 'OPEN' || a.status === 'ESCALATED');
      
      if (openAlerts.length > 0) {
        driverStats.push({
          driverId,
          driverName: alerts[0]?.metadata?.driverName || `Driver ${driverId}`,
          openAlertCount: openAlerts.length,
          criticalCount: openAlerts.filter(a => a.severity === 'CRITICAL').length,
          alerts: openAlerts.map(a => ({
            alertId: a.alertId,
            sourceType: a.sourceType,
            severity: a.severity,
            timestamp: a.timestamp
          }))
        });
      }
    }

    return driverStats
      .sort((a, b) => b.openAlertCount - a.openAlertCount)
      .slice(0, limit);
  }
}

module.exports = new AlertStore();
