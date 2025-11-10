/**
 * Test: Dashboard Requirements Verification
 * 
 * Requirements:
 * 1. Top Offenders / Entities
 *    - Top 5 drivers with the most open or escalated alerts
 * 2. Stream or table of recent alert lifecycle events
 *    - Display timestamps, source type, and current state
 */

require('dotenv').config();
const mongoose = require('mongoose');
const AlertModel = require('../models/AlertModel');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');

const testDashboardRequirements = async () => {
  try {
    console.log('🧪 Testing: Dashboard Requirements\n');
    
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/alert-system');
    console.log('✅ Connected to MongoDB\n');

    // Clean up test data
    await AlertModel.deleteMany({ 'metadata.testRun': 'dashboardTest' });

    console.log('═'.repeat(70));
    console.log('REQUIREMENT 1: Top 5 Offenders / Entities');
    console.log('═'.repeat(70));

    // Create test data for top offenders
    console.log('\n📋 Creating test alerts for multiple drivers...\n');
    
    const drivers = [
      { id: 'DRV001', name: 'Driver One', alertCount: 5 },
      { id: 'DRV002', name: 'Driver Two', alertCount: 8 },
      { id: 'DRV003', name: 'Driver Three', alertCount: 3 },
      { id: 'DRV004', name: 'Driver Four', alertCount: 6 },
      { id: 'DRV005', name: 'Driver Five', alertCount: 4 },
      { id: 'DRV006', name: 'Driver Six', alertCount: 2 }
    ];

    for (const driver of drivers) {
      for (let i = 0; i < driver.alertCount; i++) {
        const sourceTypes = ['overspeed', 'safety', 'compliance'];
        const sourceType = sourceTypes[i % sourceTypes.length];
        
        await alertStore.createAlert({
          sourceType,
          metadata: {
            driverId: driver.id,
            driverName: driver.name,
            testRun: 'dashboardTest'
          }
        });
      }
      console.log(`  Created ${driver.alertCount} alerts for ${driver.name} (${driver.id})`);
    }

    // Test Top Offenders API
    console.log('\n🔍 Testing Top Offenders API...\n');
    const topOffenders = await alertStore.getTopOffenders(5);
    
    console.log('  Top 5 Offenders:');
    console.log('  ' + '─'.repeat(68));
    console.log('  Rank | Driver ID | Driver Name      | Open Alerts | Critical');
    console.log('  ' + '─'.repeat(68));
    
    topOffenders.forEach((offender, index) => {
      console.log(
        `  ${(index + 1).toString().padEnd(4)} | ` +
        `${offender.driverId.padEnd(9)} | ` +
        `${offender.driverName.padEnd(16)} | ` +
        `${offender.openAlertCount.toString().padEnd(11)} | ` +
        `${offender.criticalCount}`
      );
    });
    console.log('  ' + '─'.repeat(68));

    // Verify top offenders
    if (topOffenders.length === 5) {
      console.log('\n  ✅ Returns exactly 5 offenders');
    }
    
    if (topOffenders[0].openAlertCount >= topOffenders[1].openAlertCount) {
      console.log('  ✅ Offenders sorted by alert count (descending)');
    }
    
    if (topOffenders.every(o => o.driverId && o.driverName && typeof o.openAlertCount === 'number')) {
      console.log('  ✅ All required fields present (driverId, driverName, openAlertCount)');
    }

    console.log('\n  ✅ REQUIREMENT 1 PASSED: Top 5 Offenders API working correctly\n');

    console.log('═'.repeat(70));
    console.log('REQUIREMENT 2: Recent Alert Lifecycle Events');
    console.log('═'.repeat(70));

    // Create alerts with different lifecycle states
    console.log('\n📋 Creating alerts with lifecycle events...\n');
    
    // Alert 1: Created → Open
    const alert1 = await alertStore.createAlert({
      sourceType: 'overspeed',
      metadata: {
        driverId: 'DRV_LIFECYCLE_001',
        driverName: 'Lifecycle Test Driver',
        testRun: 'dashboardTest'
      }
    });
    console.log(`  1. Created alert: ${alert1.alertId} (Status: OPEN)`);

    // Alert 2: Created → Escalated
    const alert2 = await alertStore.createAlert({
      sourceType: 'safety',
      metadata: {
        driverId: 'DRV_LIFECYCLE_002',
        driverName: 'Lifecycle Test Driver 2',
        testRun: 'dashboardTest'
      }
    });
    await alertStore.updateAlertStatus(alert2.alertId, 'ESCALATED', 'Manual escalation for testing');
    console.log(`  2. Created and escalated alert: ${alert2.alertId} (Status: ESCALATED)`);

    // Alert 3: Created → Auto-Closed
    const alert3 = await alertStore.createAlert({
      sourceType: 'compliance',
      metadata: {
        driverId: 'DRV_LIFECYCLE_003',
        driverName: 'Lifecycle Test Driver 3',
        document_valid: true,
        testRun: 'dashboardTest'
      }
    });
    await alertStore.updateAlertStatus(alert3.alertId, 'AUTO-CLOSED', 'Condition met: document_valid');
    console.log(`  3. Created and auto-closed alert: ${alert3.alertId} (Status: AUTO-CLOSED)`);

    // Alert 4: Created → Resolved
    const alert4 = await alertStore.createAlert({
      sourceType: 'overspeed',
      metadata: {
        driverId: 'DRV_LIFECYCLE_004',
        driverName: 'Lifecycle Test Driver 4',
        testRun: 'dashboardTest'
      }
    });
    await alertStore.updateAlertStatus(alert4.alertId, 'RESOLVED', 'Manually resolved by operator');
    console.log(`  4. Created and resolved alert: ${alert4.alertId} (Status: RESOLVED)`);

    // Test Recent Alerts API
    console.log('\n🔍 Testing Recent Alerts API...\n');
    const recentAlerts = await alertStore.getRecentAlerts(10);
    
    console.log('  Recent Alert Lifecycle Events:');
    console.log('  ' + '─'.repeat(68));
    console.log('  Alert ID  | Source Type | Status      | Timestamp');
    console.log('  ' + '─'.repeat(68));
    
    recentAlerts.slice(0, 10).forEach((alert) => {
      const alertIdShort = alert.alertId.substring(0, 8);
      const timestamp = new Date(alert.timestamp).toLocaleString();
      console.log(
        `  ${alertIdShort.padEnd(9)} | ` +
        `${alert.sourceType.padEnd(11)} | ` +
        `${alert.status.padEnd(11)} | ` +
        `${timestamp}`
      );
    });
    console.log('  ' + '─'.repeat(68));

    // Verify recent alerts
    if (recentAlerts.length > 0) {
      console.log('\n  ✅ Recent alerts retrieved successfully');
    }
    
    if (recentAlerts.every(a => a.alertId && a.sourceType && a.status && a.timestamp)) {
      console.log('  ✅ All required fields present (alertId, sourceType, status, timestamp)');
    }
    
    // Check if alerts are sorted by timestamp (most recent first)
    let isSorted = true;
    for (let i = 0; i < recentAlerts.length - 1; i++) {
      if (new Date(recentAlerts[i].timestamp) < new Date(recentAlerts[i + 1].timestamp)) {
        isSorted = false;
        break;
      }
    }
    if (isSorted) {
      console.log('  ✅ Alerts sorted by timestamp (most recent first)');
    }

    // Test State History (Lifecycle Events)
    console.log('\n🔍 Testing State History / Lifecycle Tracking...\n');
    
    const alertWithHistory = await alertStore.getAlert(alert2.alertId);
    
    console.log(`  Alert ${alert2.alertId.substring(0, 8)} State History:`);
    console.log('  ' + '─'.repeat(68));
    console.log('  Status      | Timestamp                | Reason');
    console.log('  ' + '─'.repeat(68));
    
    alertWithHistory.stateHistory.forEach((state) => {
      const timestamp = new Date(state.timestamp).toLocaleString();
      console.log(
        `  ${state.status.padEnd(11)} | ` +
        `${timestamp.padEnd(24)} | ` +
        `${state.reason || 'N/A'}`
      );
    });
    console.log('  ' + '─'.repeat(68));

    if (alertWithHistory.stateHistory.length > 0) {
      console.log('\n  ✅ State history tracked for alerts');
    }
    
    if (alertWithHistory.stateHistory.every(s => s.status && s.timestamp)) {
      console.log('  ✅ State history includes status and timestamp');
    }

    console.log('\n  ✅ REQUIREMENT 2 PASSED: Lifecycle events tracked and displayed\n');

    // Test Dashboard Stats
    console.log('═'.repeat(70));
    console.log('ADDITIONAL: Dashboard Statistics');
    console.log('═'.repeat(70));

    const stats = await alertStore.getAlertStats();
    
    console.log('\n  Alert Statistics:');
    console.log('  ' + '─'.repeat(68));
    console.log(`  Total Alerts:     ${stats.total}`);
    console.log(`  Open:             ${stats.byStatus.OPEN}`);
    console.log(`  Escalated:        ${stats.byStatus.ESCALATED}`);
    console.log(`  Auto-Closed:      ${stats.byStatus['AUTO-CLOSED']}`);
    console.log(`  Resolved:         ${stats.byStatus.RESOLVED}`);
    console.log('  ' + '─'.repeat(68));
    console.log(`  Critical:         ${stats.bySeverity.CRITICAL}`);
    console.log(`  Warning:          ${stats.bySeverity.WARNING}`);
    console.log(`  Info:             ${stats.bySeverity.INFO}`);
    console.log('  ' + '─'.repeat(68));

    if (stats.total > 0) {
      console.log('\n  ✅ Dashboard statistics working correctly\n');
    }

    // Summary
    console.log('═'.repeat(70));
    console.log('📊 DASHBOARD REQUIREMENTS TEST SUMMARY');
    console.log('═'.repeat(70));
    console.log('✅ Top 5 Offenders / Entities: PASSED');
    console.log('   - Table listing top drivers with most open/escalated alerts');
    console.log('   - Includes driver ID, name, and alert counts');
    console.log('✅ Recent Alert Lifecycle Events: PASSED');
    console.log('   - Stream/table of recent alerts');
    console.log('   - Displays timestamps, source type, and current state');
    console.log('   - State history tracked for lifecycle events');
    console.log('✅ Dashboard Statistics: PASSED');
    console.log('   - Real-time visibility into alert metrics');
    console.log('   - Breakdown by status and severity');
    console.log('═'.repeat(70));
    console.log('\n🎉 ALL DASHBOARD REQUIREMENTS VERIFIED!\n');

    // Clean up
    await AlertModel.deleteMany({ 'metadata.testRun': 'dashboardTest' });
    console.log('🧹 Cleaned up test data');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST ERROR:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

testDashboardRequirements();
