const { v4: uuidv4 } = require('uuid');

class Alert {
  constructor(data) {
    this.alertId = data.alertId || uuidv4();
    this.sourceType = data.sourceType; // overspeed, compliance, feedback_negative, safety
    this.severity = data.severity || 'INFO'; // INFO, WARNING, CRITICAL
    this.timestamp = data.timestamp || new Date().toISOString();
    this.status = data.status || 'OPEN'; // OPEN, ESCALATED, AUTO-CLOSED, RESOLVED
    this.metadata = data.metadata || {};
    this.stateHistory = data.stateHistory || [
      { status: 'OPEN', timestamp: this.timestamp, reason: 'Alert created' }
    ];
    this.escalatedAt = data.escalatedAt || null;
    this.closedAt = data.closedAt || null;
    this.resolvedAt = data.resolvedAt || null;
  }

  updateStatus(newStatus, reason = '') {
    this.status = newStatus;
    this.stateHistory.push({
      status: newStatus,
      timestamp: new Date().toISOString(),
      reason
    });

    if (newStatus === 'ESCALATED') {
      this.escalatedAt = new Date().toISOString();
      this.severity = 'CRITICAL';
    } else if (newStatus === 'AUTO-CLOSED') {
      this.closedAt = new Date().toISOString();
    } else if (newStatus === 'RESOLVED') {
      this.resolvedAt = new Date().toISOString();
    }
  }

  toJSON() {
    return {
      alertId: this.alertId,
      sourceType: this.sourceType,
      severity: this.severity,
      timestamp: this.timestamp,
      status: this.status,
      metadata: this.metadata,
      stateHistory: this.stateHistory,
      escalatedAt: this.escalatedAt,
      closedAt: this.closedAt,
      resolvedAt: this.resolvedAt
    };
  }
}

module.exports = Alert;
