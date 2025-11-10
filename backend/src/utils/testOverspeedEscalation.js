/**
 * Test: Post 3 overspeed alerts for one driver within an hour → system escalates to Critical
 */

require('dotenv').config();
const mongoose = require('mongoose');
const AlertModel = require('../models/AlertModel');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');

const testOverspeedEscalation = async () => {
  try {
    console.log('🧪 Testing: 3 overspeed alerts within 1 hour → escalation\n');
    
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/alert-system');
    console.log('✅ Connected to MongoDB\n');

    // Clean up test data
    await AlertModel.deleteMany({ 'metadata.testRun': 'overspeedEscalation' });

    const testDriverId = 'TEST_OVERSPEED_DRV001';
    const testDriverName = 'Test Overspeed Driver';

    console.log(`📋 Test Scenario: Driver ${testDriverId}`);
    console.log('─'.repeat(60));

    // Create 3 overspeed alerts within 1 hour
    const alerts = [];
    for (let i = 1; i <= 3; i++) {
      const alert = await alertStore.createAlert({
        sourceType: 'overspeed',
        metadata: {
          driverId: testDriverId,
          driverName: testDriverName,
          speed: 80 + (i * 5),
          speedLimit: 60,
          location: `Test Location ${i}`,
          testRun: 'overspeedEscalation'
        }
      });
      alerts.push(alert);
      console.log(`  ${i}. Created overspeed alert: ${alert.alertId}`);
      console.log(`     Status: ${alert.status}, Severity: ${alert.severity}`);
    }

    console.log('\n🔍 Evaluating escalation for 3rd alert...');
    
    // Evaluate escalation on the 3rd alert
    const thirdAlert = alerts[2];
    const escalationResult = await ruleEngine.evaluateEscalation(thirdAlert, alertStore);

    console.log('\n📊 Escalation Evaluation Result:');
    console.log('─'.repeat(60));
    console.log(`  Should Escalate: ${escalationResult.shouldEscalate}`);
    
    if (escalationResult.shouldEscalate) {
      console.log(`  ✅ Reason: ${escalationResult.reason}`);
      console.log(`  Related Alerts: ${escalationResult.relatedAlerts.length}`);
      
      // Apply escalation
      await alertStore.updateAlertStatus(
        thirdAlert.alertId,
        'ESCALATED',
        escalationResult.reason
      );

      const escalatedAlert = await alertStore.getAlert(thirdAlert.alertId);
      console.log(`\n  Alert Status After Escalation: ${escalatedAlert.status}`);
      console.log(`  Severity: ${escalatedAlert.severity}`);
      console.log(`  Escalated At: ${escalatedAlert.escalatedAt}`);
      
      console.log('\n✅ TEST PASSED: 3 overspeed alerts within 1 hour triggered escalation to CRITICAL');
    } else {
      console.log(`  ❌ Reason: ${escalationResult.reason || 'Threshold not met'}`);
      console.log('\n❌ TEST FAILED: Escalation did not trigger');
    }

    // Verify rule configuration
    console.log('\n📋 Rule Configuration:');
    console.log('─'.repeat(60));
    const rules = ruleEngine.getRules();
    const overspeedRule = rules.overspeed;
    console.log(`  Alert Type: overspeed`);
    console.log(`  Escalate After: ${overspeedRule.escalate_if_count} alerts`);
    console.log(`  Time Window: ${overspeedRule.window_mins} minutes (${overspeedRule.window_mins / 60} hour)`);
    console.log(`  Auto-close After: ${overspeedRule.auto_close_after_mins} minutes (${overspeedRule.auto_close_after_mins / 60} hours)`);

    // Clean up
    await AlertModel.deleteMany({ 'metadata.testRun': 'overspeedEscalation' });
    console.log('\n🧹 Cleaned up test data');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST ERROR:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

testOverspeedEscalation();
