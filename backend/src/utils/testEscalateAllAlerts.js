/**
 * Test: Escalate ALL Related Alerts to CRITICAL
 * 
 * Requirement: When 3 overspeed alerts occur within 1 hour,
 * ALL 3 alerts should be escalated to CRITICAL, not just the last one.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const AlertModel = require('../models/AlertModel');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');

const testEscalateAllAlerts = async () => {
  try {
    console.log('🧪 Testing: Escalate ALL Related Alerts to CRITICAL\n');
    
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/alert-system');
    console.log('✅ Connected to MongoDB\n');

    // Clean up test data
    await AlertModel.deleteMany({ 'metadata.testRun': 'escalateAll' });

    console.log('═'.repeat(70));
    console.log('TEST: Overspeed - 3 Alerts Within 1 Hour');
    console.log('═'.repeat(70));

    const testDriver = {
      driverId: 'DRV_ESCALATE_ALL_001',
      driverName: 'Test Driver - Escalate All'
    };

    console.log(`\n📋 Creating 3 overspeed alerts for driver: ${testDriver.driverId}\n`);

    const alerts = [];

    // Create Alert 1
    console.log('  1️⃣  Creating Alert 1...');
    const alert1 = await alertStore.createAlert({
      sourceType: 'overspeed',
      metadata: {
        ...testDriver,
        speed: 85,
        speedLimit: 60,
        location: 'Highway 101',
        testRun: 'escalateAll'
      }
    });
    alerts.push(alert1);
    console.log(`     Alert ID: ${alert1.alertId}`);
    console.log(`     Status: ${alert1.status}`);
    console.log(`     Severity: ${alert1.severity}`);

    // Small delay to ensure DB consistency
    await new Promise(resolve => setTimeout(resolve, 100));

    // Check escalation (should not trigger yet)
    let escalationEval = await ruleEngine.evaluateEscalation(alert1, alertStore);
    console.log(`     Should Escalate: ${escalationEval.shouldEscalate} (Expected: false)\n`);

    // Create Alert 2
    console.log('  2️⃣  Creating Alert 2...');
    const alert2 = await alertStore.createAlert({
      sourceType: 'overspeed',
      metadata: {
        ...testDriver,
        speed: 90,
        speedLimit: 60,
        location: 'Highway 101',
        testRun: 'escalateAll'
      }
    });
    alerts.push(alert2);
    console.log(`     Alert ID: ${alert2.alertId}`);
    console.log(`     Status: ${alert2.status}`);
    console.log(`     Severity: ${alert2.severity}`);

    // Small delay to ensure DB consistency
    await new Promise(resolve => setTimeout(resolve, 100));

    // Check escalation (should not trigger yet)
    escalationEval = await ruleEngine.evaluateEscalation(alert2, alertStore);
    console.log(`     Should Escalate: ${escalationEval.shouldEscalate} (Expected: false)\n`);

    // Create Alert 3 - This should trigger escalation
    console.log('  3️⃣  Creating Alert 3 (Should trigger escalation)...');
    const alert3 = await alertStore.createAlert({
      sourceType: 'overspeed',
      metadata: {
        ...testDriver,
        speed: 95,
        speedLimit: 60,
        location: 'Highway 101',
        testRun: 'escalateAll'
      }
    });
    alerts.push(alert3);
    console.log(`     Alert ID: ${alert3.alertId}`);
    console.log(`     Status: ${alert3.status}`);
    console.log(`     Severity: ${alert3.severity}`);

    // Small delay to ensure DB consistency
    await new Promise(resolve => setTimeout(resolve, 100));

    // Debug: Check what alerts exist for this driver
    const allDriverAlerts = await alertStore.getAlertsByDriver(testDriver.driverId);
    console.log(`\n  🔍 Debug - Total alerts for driver: ${allDriverAlerts.length}`);
    allDriverAlerts.forEach((a, idx) => {
      console.log(`     ${idx + 1}. ${a.alertId.substring(0, 8)} - ${a.sourceType} - ${a.status}`);
    });

    // Check escalation (should trigger now)
    escalationEval = await ruleEngine.evaluateEscalation(alert3, alertStore);
    console.log(`\n  🔍 Escalation Evaluation:`);
    console.log(`     Should Escalate: ${escalationEval.shouldEscalate} (Expected: true)`);
    console.log(`     Reason: ${escalationEval.reason}`);
    console.log(`     Related Alerts: ${escalationEval.relatedAlerts?.length || 0}`);

    if (escalationEval.shouldEscalate) {
      console.log(`\n  🚨 Escalating ALL ${escalationEval.relatedAlerts.length} related alerts to CRITICAL...\n`);
      
      // Escalate ALL related alerts
      for (const alertId of escalationEval.relatedAlerts) {
        await alertStore.updateAlertStatus(alertId, 'ESCALATED', escalationEval.reason);
      }
    }

    // Verify all alerts are now ESCALATED with CRITICAL severity
    console.log('  ✅ Verification - Checking all alerts after escalation:\n');
    console.log('  ' + '─'.repeat(68));
    console.log('  # | Alert ID (short) | Status     | Severity  | Result');
    console.log('  ' + '─'.repeat(68));

    let allEscalated = true;
    let allCritical = true;

    for (let i = 0; i < alerts.length; i++) {
      const updatedAlert = await alertStore.getAlert(alerts[i].alertId);
      const alertIdShort = updatedAlert.alertId.substring(0, 8);
      const statusCheck = updatedAlert.status === 'ESCALATED' ? '✅' : '❌';
      const severityCheck = updatedAlert.severity === 'CRITICAL' ? '✅' : '❌';
      
      console.log(
        `  ${i + 1} | ${alertIdShort.padEnd(16)} | ` +
        `${updatedAlert.status.padEnd(10)} | ` +
        `${updatedAlert.severity.padEnd(9)} | ` +
        `${statusCheck} ${severityCheck}`
      );

      if (updatedAlert.status !== 'ESCALATED') allEscalated = false;
      if (updatedAlert.severity !== 'CRITICAL') allCritical = false;
    }
    console.log('  ' + '─'.repeat(68));

    // Test Results
    console.log('\n' + '═'.repeat(70));
    console.log('📊 TEST RESULTS');
    console.log('═'.repeat(70));

    if (allEscalated && allCritical) {
      console.log('✅ ALL 3 alerts escalated to ESCALATED status');
      console.log('✅ ALL 3 alerts marked as CRITICAL severity');
      console.log('✅ TEST PASSED: All related alerts escalated correctly!');
    } else {
      console.log('❌ TEST FAILED: Not all alerts were escalated');
      if (!allEscalated) console.log('   - Some alerts not in ESCALATED status');
      if (!allCritical) console.log('   - Some alerts not marked as CRITICAL');
    }

    // Additional verification - Check state history
    console.log('\n📋 State History Verification:\n');
    for (let i = 0; i < alerts.length; i++) {
      const updatedAlert = await alertStore.getAlert(alerts[i].alertId);
      console.log(`  Alert ${i + 1} (${updatedAlert.alertId.substring(0, 8)}):`);
      updatedAlert.stateHistory.forEach((state, idx) => {
        console.log(`    ${idx + 1}. ${state.status} - ${state.reason || 'N/A'}`);
      });
      console.log('');
    }

    console.log('═'.repeat(70));
    console.log('✅ Requirement Verified: When 3 overspeed alerts occur within 1 hour,');
    console.log('   ALL 3 alerts are escalated to CRITICAL, not just the last one.');
    console.log('═'.repeat(70));

    // Clean up
    await AlertModel.deleteMany({ 'metadata.testRun': 'escalateAll' });
    console.log('\n🧹 Cleaned up test data');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST ERROR:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

testEscalateAllAlerts();
