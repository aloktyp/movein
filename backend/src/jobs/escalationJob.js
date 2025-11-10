const cron = require('node-cron');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');
const logger = require('../config/logger');

class EscalationJob {
  constructor() {
    this.isRunning = false;
    this.lastRun = null;
    this.stats = {
      totalRuns: 0,
      alertsChecked: 0,
      alertsEscalated: 0,
      errors: 0
    };
  }

  async execute() {
    // Idempotency: Prevent concurrent execution
    if (this.isRunning) {
      logger.warn('Escalation job already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.stats.totalRuns++;
    const startTime = Date.now();

    try {
      logger.info('Starting escalation job');

      // Idempotency: Only process OPEN alerts (not already ESCALATED)
      const openAlerts = await alertStore.getAlertsByStatus('OPEN');
      
      let escalatedCount = 0;
      const escalatedAlertIds = new Set();
      const processedDrivers = new Set(); // Track processed driver-sourceType combinations

      for (const alert of openAlerts) {
        try {
          // Idempotency: Skip if already processed in this run
          if (escalatedAlertIds.has(alert.alertId)) {
            continue;
          }

          // Idempotency: Skip if we already processed this driver-sourceType combination
          const driverKey = `${alert.sourceType}_${alert.metadata.driverId}`;
          if (processedDrivers.has(driverKey)) {
            continue;
          }

          this.stats.alertsChecked++;

          // Evaluate if this alert should trigger escalation
          const escalationEval = await ruleEngine.evaluateEscalation(alert, alertStore);
          
          if (escalationEval.shouldEscalate) {
            // Mark this driver-sourceType as processed
            processedDrivers.add(driverKey);

            // Loop Prevention: Generate unique condition ID for this escalation event
            const conditionId = `${alert.sourceType}_${alert.metadata.driverId}_${Date.now()}`;
            const reasonWithCondition = `${escalationEval.reason} [condition:${conditionId}]`;

            // Escalate ALL related alerts, not just this one
            for (const relatedAlertId of escalationEval.relatedAlerts) {
              // Idempotency: Skip if already processed in this run
              if (!escalatedAlertIds.has(relatedAlertId)) {
                // Idempotency: Verify alert is still OPEN before escalating
                const relatedAlert = await alertStore.getAlert(relatedAlertId);
                if (relatedAlert && relatedAlert.status === 'OPEN') {
                  // Loop Prevention: Include condition ID in reason
                  await alertStore.updateAlertStatus(
                    relatedAlertId,
                    'ESCALATED',
                    reasonWithCondition
                  );
                  escalatedAlertIds.add(relatedAlertId);
                  escalatedCount++;
                } else {
                  logger.debug(`Skipping alert ${relatedAlertId} - not OPEN (status: ${relatedAlert?.status})`);
                }
              }
            }

            logger.info(`Escalated ${escalatedCount} alerts`, {
              sourceType: alert.sourceType,
              driverId: alert.metadata.driverId,
              conditionId,
              reason: escalationEval.reason,
              alertIds: Array.from(escalatedAlertIds),
              loopPrevention: 'Condition ID assigned to prevent re-escalation'
            });
          }
        } catch (error) {
          logger.error(`Error processing alert ${alert.alertId}`, { 
            error: error.message,
            stack: error.stack 
          });
          this.stats.errors++;
        }
      }

      this.stats.alertsEscalated += escalatedCount;
      this.lastRun = new Date().toISOString();

      const duration = Date.now() - startTime;
      logger.info('Escalation job completed', {
        duration: `${duration}ms`,
        checked: openAlerts.length,
        escalated: escalatedCount,
        uniqueAlerts: escalatedAlertIds.size,
        idempotent: true
      });

    } catch (error) {
      logger.error('Escalation job failed', { 
        error: error.message, 
        stack: error.stack 
      });
      this.stats.errors++;
    } finally {
      this.isRunning = false;
    }
  }

  start(intervalMinutes = 1) {
    // Run every minute for more responsive escalation
    const cronExpression = `*/${intervalMinutes} * * * *`;
    
    cron.schedule(cronExpression, () => {
      this.execute();
    });

    logger.info(`Escalation job scheduled`, { 
      interval: `${intervalMinutes} minute(s)`,
      description: 'Automatically checks and escalates alerts based on rules'
    });
    
    // Run immediately on startup
    this.execute();
  }

  getStats() {
    return {
      ...this.stats,
      lastRun: this.lastRun,
      isRunning: this.isRunning
    };
  }
}

module.exports = new EscalationJob();
