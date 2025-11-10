const mongoose = require('mongoose');

const stateHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ['OPEN', 'ESCALATED', 'AUTO-CLOSED', 'RESOLVED'],
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  reason: {
    type: String,
    default: ''
  }
}, { _id: false });

const alertSchema = new mongoose.Schema({
  alertId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  sourceType: {
    type: String,
    required: true,
    enum: ['overspeed', 'compliance', 'feedback_negative', 'safety'],
    index: true
  },
  severity: {
    type: String,
    required: true,
    enum: ['INFO', 'WARNING', 'CRITICAL'],
    default: 'INFO',
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  status: {
    type: String,
    required: true,
    enum: ['OPEN', 'ESCALATED', 'AUTO-CLOSED', 'RESOLVED'],
    default: 'OPEN',
    index: true
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  stateHistory: [stateHistorySchema],
  escalatedAt: {
    type: Date,
    default: null
  },
  escalationConditionId: {
    type: String,
    default: null,
    index: true
  },
  closedAt: {
    type: Date,
    default: null
  },
  resolvedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  collection: 'alerts'
});

// Indexes for performance
alertSchema.index({ 'metadata.driverId': 1 });
alertSchema.index({ sourceType: 1, status: 1 });
alertSchema.index({ timestamp: -1 });
alertSchema.index({ status: 1, timestamp: -1 });

// Methods
alertSchema.methods.updateStatus = function(newStatus, reason = '') {
  // Idempotency: If already in the target status, don't update
  if (this.status === newStatus) {
    // Already in this status - idempotent operation
    return Promise.resolve(this);
  }

  // Idempotency: Prevent invalid state transitions
  const validTransitions = {
    'OPEN': ['ESCALATED', 'AUTO-CLOSED', 'RESOLVED'],
    'ESCALATED': ['AUTO-CLOSED', 'RESOLVED'],
    'AUTO-CLOSED': [], // Terminal state
    'RESOLVED': []     // Terminal state
  };

  const allowedTransitions = validTransitions[this.status] || [];
  if (!allowedTransitions.includes(newStatus)) {
    throw new Error(`Invalid state transition: ${this.status} -> ${newStatus}`);
  }

  // Update status
  this.status = newStatus;
  this.stateHistory.push({
    status: newStatus,
    timestamp: new Date(),
    reason
  });

  // Set status-specific timestamps (idempotent - only set if not already set)
  if (newStatus === 'ESCALATED') {
    if (!this.escalatedAt) {
      this.escalatedAt = new Date();
    }
    this.severity = 'CRITICAL';
    
    // Loop Prevention: Set escalation condition ID if provided in reason
    // This helps track which escalation event this alert belongs to
    if (!this.escalationConditionId && reason) {
      // Extract or generate condition ID from reason
      const conditionMatch = reason.match(/\[condition:([^\]]+)\]/);
      if (conditionMatch) {
        this.escalationConditionId = conditionMatch[1];
      }
    }
  } else if (newStatus === 'AUTO-CLOSED') {
    if (!this.closedAt) {
      this.closedAt = new Date();
    }
  } else if (newStatus === 'RESOLVED') {
    if (!this.resolvedAt) {
      this.resolvedAt = new Date();
    }
  }

  return this.save();
};

const AlertModel = mongoose.model('Alert', alertSchema);

module.exports = AlertModel;
