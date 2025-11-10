const fs = require('fs');
const path = require('path');
const logger = require('../config/logger');

class RuleEngine {
  constructor() {
    this.rules = {};
    this.rulesPath = path.join(__dirname, '../config/rules.json');
    this.loadRules();
    this.escalationCache = new Map();
    this.setupFileWatcher();
  }

  loadRules() {
    try {
      const rulesData = fs.readFileSync(this.rulesPath, 'utf8');
      this.rules = JSON.parse(rulesData);
      logger.info('Rules loaded successfully', { 
        ruleCount: Object.keys(this.rules).length,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Error loading rules', { error: error.message });
      throw error;
    }
  }

  setupFileWatcher() {
    // Watch rules.json for changes
    fs.watch(this.rulesPath, (eventType, filename) => {
      if (eventType === 'change') {
        logger.info('Rules file changed, reloading...', { filename });
        
        // Add small delay to ensure file write is complete
        setTimeout(() => {
          try {
            this.loadRules();
            this.escalationCache.clear();
            logger.info('Rules reloaded successfully after file change', {
              ruleCount: Object.keys(this.rules).length
            });
          } catch (error) {
            logger.error('Error reloading rules after file change', { 
              error: error.message 
            });
          }
        }, 100);
      }
    });

    logger.info('File watcher setup for rules.json', {
      path: this.rulesPath,
      message: 'Rules will auto-reload on file changes'
    });
  }

  reloadRules() {
    this.loadRules();
    this.escalationCache.clear();
  }

  getRules() {
    return this.rules;
  }

  async evaluateEscalation(alert, alertStore) {
    const rule = this.rules[alert.sourceType];
    if (!rule || !rule.escalate_if_count) {
      return { shouldEscalate: false };
    }

    // Loop Prevention: Create unique cache key for this specific condition
    const cacheKey = `${alert.sourceType}_${alert.metadata.driverId}`;
    
    // Loop Prevention: Check if we recently escalated this condition
    if (this.escalationCache.has(cacheKey)) {
      const cached = this.escalationCache.get(cacheKey);
      const timeSinceEscalation = Date.now() - cached.timestamp;
      
      // Prevent re-escalation within the rule's time window
      // This ensures escalation happens only once per condition
      const cooldownPeriod = rule.window_mins * 60 * 1000; // Convert to milliseconds
      
      if (timeSinceEscalation < cooldownPeriod) {
        logger.debug(`Escalation blocked - cooldown active`, {
          cacheKey,
          timeSinceEscalation: `${Math.floor(timeSinceEscalation / 1000)}s`,
          cooldownPeriod: `${rule.window_mins}m`,
          reason: 'Loop prevention - escalation already triggered for this condition'
        });
        return { 
          shouldEscalate: false, 
          reason: `Recently escalated (${Math.floor(timeSinceEscalation / 1000)}s ago)`,
          loopPrevention: true
        };
      }
    }

    const windowStart = new Date(Date.now() - rule.window_mins * 60 * 1000);
    const allDriverAlerts = await alertStore.getAlertsByDriver(alert.metadata.driverId);
    
    // Loop Prevention: Only count OPEN alerts (not already ESCALATED)
    // This prevents counting the same alerts multiple times
    const relatedAlerts = allDriverAlerts.filter(a => 
      a.sourceType === alert.sourceType &&
      new Date(a.timestamp) >= windowStart &&
      a.status === 'OPEN'  // ← Only OPEN alerts count toward threshold
    );

    // Check if threshold is met
    if (relatedAlerts.length >= rule.escalate_if_count) {
      // Loop Prevention: Set cache with timestamp to prevent re-escalation
      this.escalationCache.set(cacheKey, { 
        timestamp: Date.now(),
        alertIds: relatedAlerts.map(a => a.alertId),
        count: relatedAlerts.length
      });
      
      logger.info(`Escalation condition met`, {
        cacheKey,
        alertCount: relatedAlerts.length,
        threshold: rule.escalate_if_count,
        cooldownSet: `${rule.window_mins}m`
      });
      
      return {
        shouldEscalate: true,
        reason: `${relatedAlerts.length} ${alert.sourceType} alerts within ${rule.window_mins} minutes`,
        relatedAlerts: relatedAlerts.map(a => a.alertId),
        loopPrevention: false
      };
    }

    return { shouldEscalate: false };
  }

  evaluateAutoClose(alert) {
    const rule = this.rules[alert.sourceType];
    if (!rule) {
      return { shouldClose: false };
    }

    if (rule.auto_close_if && alert.metadata[rule.auto_close_if]) {
      return {
        shouldClose: true,
        reason: `Condition met: ${rule.auto_close_if}`
      };
    }

    if (rule.auto_close_after_mins) {
      const alertAge = (Date.now() - new Date(alert.timestamp).getTime()) / (1000 * 60);
      if (alertAge >= rule.auto_close_after_mins) {
        return {
          shouldClose: true,
          reason: `Time window expired: ${rule.auto_close_after_mins} minutes`
        };
      }
    }

    return { shouldClose: false };
  }
}

module.exports = new RuleEngine();
