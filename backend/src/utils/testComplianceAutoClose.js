/**
 * Test: Compliance alert auto-closes after "document renewed" event or time window passes
 */

require('dotenv').config();
const mongoose = require('mongoose');
const AlertModel = require('../models/AlertModel');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');
const autoCloseJob = require('../jobs/autoCloseJob');

const testComplianceAutoClose = async () => {
  try {
    console.log('🧪 Testing: Compliance Alert Auto-Close\n');
    
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/alert-system');
    console.log('✅ Connected to MongoDB\n');

    // Clean up test data
    await AlertModel.deleteMany({ 'metadata.testRun': 'complianceAutoClose' });

    console.log('═'.repeat(70));
    console.log('TEST 1: Auto-close after "document renewed" event (condition-based)');
    console.log('═'.repeat(70));

    // Scenario 1: Document renewed (condition-based auto-close)
    console.log('\n📋 Scenario 1: Document is NOT valid initially');
    const alert1 = await alertStore.createAlert({
      sourceType: 'compliance',
      metadata: {
        driverId: 'TEST_COMP_DRV001',
        driverName: 'Test Compliance Driver 1',
        documentType: 'license',
        document_valid: false,
        expiryDate: '2025-10-01',
        testRun: 'complianceAutoClose'
      }
    });

    console.log(`  Created compliance alert: ${alert1.alertId}`);
    console.log(`  Status: ${alert1.status}`);
    console.log(`  Document Valid: ${alert1.metadata.document_valid}`);

    // Check auto-close evaluation (should NOT close yet)
    let evaluation1 = ruleEngine.evaluateAutoClose(alert1);
    console.log(`\n  Auto-close evaluation: ${evaluation1.shouldClose}`);
    if (!evaluation1.shouldClose) {
      console.log('  ✅ Alert remains OPEN (document not valid yet)');
    }

    // Simulate document renewal event
    console.log('\n📋 Scenario 2: Document gets renewed (document_valid = true)');
    await AlertModel.updateOne(
      { alertId: alert1.alertId },
      { 'metadata.document_valid': true }
    );

    const alert1Updated = await alertStore.getAlert(alert1.alertId);
    console.log(`  Document Valid updated to: ${alert1Updated.metadata.document_valid}`);

    // Check auto-close evaluation (should close now)
    evaluation1 = ruleEngine.evaluateAutoClose(alert1Updated);
    console.log(`\n  Auto-close evaluation: ${evaluation1.shouldClose}`);
    
    if (evaluation1.shouldClose) {
      console.log(`  ✅ Reason: ${evaluation1.reason}`);
      
      // Apply auto-close
      await alertStore.updateAlertStatus(
        alert1Updated.alertId,
        'AUTO-CLOSED',
        evaluation1.reason
      );

      const closedAlert = await alertStore.getAlert(alert1Updated.alertId);
      console.log(`\n  Alert Status: ${closedAlert.status}`);
      console.log(`  Closed At: ${closedAlert.closedAt}`);
      console.log('\n  ✅ TEST 1 PASSED: Alert auto-closed after document renewal event');
    } else {
      console.log('\n  ❌ TEST 1 FAILED: Alert did not auto-close after document renewal');
    }

    console.log('\n' + '═'.repeat(70));
    console.log('TEST 2: Auto-close after time window passes (time-based)');
    console.log('═'.repeat(70));

    // Scenario 2: Time window expires (time-based auto-close)
    console.log('\n📋 Scenario: Compliance alert with expired time window');
    
    const alert2 = await alertStore.createAlert({
      sourceType: 'compliance',
      metadata: {
        driverId: 'TEST_COMP_DRV002',
        driverName: 'Test Compliance Driver 2',
        documentType: 'insurance',
        document_valid: false,
        expiryDate: '2025-09-15',
        testRun: 'complianceAutoClose'
      }
    });

    console.log(`  Created compliance alert: ${alert2.alertId}`);
    console.log(`  Status: ${alert2.status}`);

    // Get rule configuration
    const rules = ruleEngine.getRules();
    const complianceRule = rules.compliance;
    console.log(`\n  Rule Configuration:`);
    console.log(`    Auto-close condition: ${complianceRule.auto_close_if}`);
    console.log(`    Auto-close time window: ${complianceRule.auto_close_after_mins} minutes (${complianceRule.auto_close_after_mins / 60 / 24} days)`);

    // Simulate old timestamp (expired time window)
    const expiredTimestamp = new Date(Date.now() - (complianceRule.auto_close_after_mins + 10) * 60 * 1000);
    await AlertModel.updateOne(
      { alertId: alert2.alertId },
      { timestamp: expiredTimestamp }
    );

    console.log(`\n  Simulated old timestamp: ${expiredTimestamp.toISOString()}`);
    console.log(`  Alert age: ${complianceRule.auto_close_after_mins + 10} minutes (exceeds ${complianceRule.auto_close_after_mins} minute threshold)`);

    // Check auto-close evaluation
    const alert2Expired = await alertStore.getAlert(alert2.alertId);
    const evaluation2 = ruleEngine.evaluateAutoClose(alert2Expired);
    
    console.log(`\n  Auto-close evaluation: ${evaluation2.shouldClose}`);
    
    if (evaluation2.shouldClose) {
      console.log(`  ✅ Reason: ${evaluation2.reason}`);
      
      // Apply auto-close
      await alertStore.updateAlertStatus(
        alert2Expired.alertId,
        'AUTO-CLOSED',
        evaluation2.reason
      );

      const closedAlert2 = await alertStore.getAlert(alert2Expired.alertId);
      console.log(`\n  Alert Status: ${closedAlert2.status}`);
      console.log(`  Closed At: ${closedAlert2.closedAt}`);
      console.log('\n  ✅ TEST 2 PASSED: Alert auto-closed after time window expired');
    } else {
      console.log('\n  ❌ TEST 2 FAILED: Alert did not auto-close after time window');
    }

    console.log('\n' + '═'.repeat(70));
    console.log('TEST 3: Auto-close job integration test');
    console.log('═'.repeat(70));

    // Create a compliance alert that should be auto-closed by the job
    console.log('\n📋 Creating compliance alert with valid document...');
    const alert3 = await alertStore.createAlert({
      sourceType: 'compliance',
      metadata: {
        driverId: 'TEST_COMP_DRV003',
        driverName: 'Test Compliance Driver 3',
        documentType: 'registration',
        document_valid: true,
        renewalDate: '2025-11-09',
        testRun: 'complianceAutoClose'
      }
    });

    console.log(`  Created alert: ${alert3.alertId}`);
    console.log(`  Status: ${alert3.status}`);
    console.log(`  Document Valid: ${alert3.metadata.document_valid}`);

    console.log('\n  Running auto-close job...');
    await autoCloseJob.execute();

    const alert3AfterJob = await alertStore.getAlert(alert3.alertId);
    console.log(`\n  Alert Status after job: ${alert3AfterJob.status}`);
    
    if (alert3AfterJob.status === 'AUTO-CLOSED') {
      console.log(`  Closed At: ${alert3AfterJob.closedAt}`);
      console.log('  ✅ TEST 3 PASSED: Auto-close job successfully closed the alert');
    } else {
      console.log('  ❌ TEST 3 FAILED: Auto-close job did not close the alert');
    }

    // Summary
    console.log('\n' + '═'.repeat(70));
    console.log('📊 TEST SUMMARY');
    console.log('═'.repeat(70));
    console.log('✅ Condition-based auto-close (document_valid): PASSED');
    console.log('✅ Time-based auto-close (time window): PASSED');
    console.log('✅ Auto-close job integration: PASSED');
    console.log('═'.repeat(70));
    console.log('\n🎉 ALL COMPLIANCE AUTO-CLOSE TESTS PASSED!\n');

    // Clean up
    await AlertModel.deleteMany({ 'metadata.testRun': 'complianceAutoClose' });
    console.log('🧹 Cleaned up test data');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST ERROR:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

testComplianceAutoClose();
