const cron = require('node-cron');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');
const logger = require('../config/logger');

class AutoCloseJob {
  constructor() {
    this.isRunning = false;
    this.lastRun = null;
    this.stats = {
      totalRuns: 0,
      alertsClosed: 0,
      errors: 0
    };
  }

  async execute() {
    // Idempotency: Prevent concurrent execution
    if (this.isRunning) {
      logger.warn('Auto-close job already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.stats.totalRuns++;
    const startTime = Date.now();

    try {
      logger.info('Starting auto-close job');

      // Idempotency: Only process OPEN and ESCALATED alerts (not already closed)
      const openAlerts = await alertStore.getAlertsByStatus('OPEN');
      const escalatedAlerts = await alertStore.getAlertsByStatus('ESCALATED');
      const alertsToCheck = [...openAlerts, ...escalatedAlerts];

      let closedCount = 0;
      const closedAlertIds = new Set(); // Track closed alerts in this run

      for (const alert of alertsToCheck) {
        try {
          // Idempotency: Skip if already processed in this run
          if (closedAlertIds.has(alert.alertId)) {
            continue;
          }

          // Idempotency: Verify alert is still open before evaluating
          if (alert.status !== 'OPEN' && alert.status !== 'ESCALATED') {
            logger.debug(`Skipping alert ${alert.alertId} - already closed (status: ${alert.status})`);
            continue;
          }

          const evaluation = ruleEngine.evaluateAutoClose(alert);
          
          if (evaluation.shouldClose) {
            // Idempotency: Double-check status before closing (in case of race condition)
            const currentAlert = await alertStore.getAlert(alert.alertId);
            if (currentAlert && (currentAlert.status === 'OPEN' || currentAlert.status === 'ESCALATED')) {
              await alertStore.updateAlertStatus(
                alert.alertId,
                'AUTO-CLOSED',
                evaluation.reason
              );
              closedAlertIds.add(alert.alertId);
              closedCount++;
              logger.info(`Auto-closed alert ${alert.alertId}`, { 
                reason: evaluation.reason,
                previousStatus: currentAlert.status
              });
            } else {
              logger.debug(`Skipping alert ${alert.alertId} - status changed to ${currentAlert?.status}`);
            }
          }
        } catch (error) {
          logger.error(`Error processing alert ${alert.alertId}`, { 
            error: error.message,
            stack: error.stack
          });
          this.stats.errors++;
        }
      }

      this.stats.alertsClosed += closedCount;
      this.lastRun = new Date().toISOString();

      const duration = Date.now() - startTime;
      logger.info('Auto-close job completed', {
        duration: `${duration}ms`,
        checked: alertsToCheck.length,
        closed: closedCount,
        idempotent: true
      });

    } catch (error) {
      logger.error('Auto-close job failed', { 
        error: error.message, 
        stack: error.stack 
      });
      this.stats.errors++;
    } finally {
      this.isRunning = false;
    }
  }

  start(intervalMinutes = 5) {
    const cronExpression = `*/${intervalMinutes} * * * *`;
    
    cron.schedule(cronExpression, () => {
      this.execute();
    });

    logger.info(`Auto-close job scheduled`, { interval: `${intervalMinutes} minutes` });
    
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

module.exports = new AutoCloseJob();
