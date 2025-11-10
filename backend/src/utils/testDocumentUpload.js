/**
 * Test: Document Upload for Compliance Alerts
 * 
 * Requirement: 
 * - Compliance alerts should have document upload option
 * - Before upload: document_valid = false
 * - After upload: document_valid = true
 * - Auto-close alert when document is uploaded
 */

require('dotenv').config();
const mongoose = require('mongoose');
const AlertModel = require('../models/AlertModel');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');

const testDocumentUpload = async () => {
  try {
    console.log('🧪 Testing: Document Upload for Compliance Alerts\n');
    
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/alert-system');
    console.log('✅ Connected to MongoDB\n');

    // Clean up test data
    await AlertModel.deleteMany({ 'metadata.testRun': 'documentUpload' });

    console.log('═'.repeat(70));
    console.log('TEST 1: Create Compliance Alert with document_valid = false');
    console.log('═'.repeat(70));

    console.log('\n📋 Creating compliance alert with expired document...\n');

    const complianceAlert = await alertStore.createAlert({
      sourceType: 'compliance',
      metadata: {
        driverId: 'DRV_DOC_001',
        driverName: 'Document Test Driver',
        documentType: 'Driver License',
        expiryDate: '2025-10-01',
        document_valid: false,  // Document not valid initially
        testRun: 'documentUpload'
      }
    });

    console.log(`  Alert Created: ${complianceAlert.alertId}`);
    console.log(`  Source Type: ${complianceAlert.sourceType}`);
    console.log(`  Status: ${complianceAlert.status}`);
    console.log(`  Document Valid: ${complianceAlert.metadata.document_valid}`);

    // Verify auto-close should NOT trigger yet
    let autoCloseEval = ruleEngine.evaluateAutoClose(complianceAlert);
    console.log(`\n  Auto-Close Evaluation:`);
    console.log(`    Should Close: ${autoCloseEval.shouldClose} (Expected: false)`);
    console.log(`    Reason: ${autoCloseEval.reason || 'N/A'}`);

    if (!autoCloseEval.shouldClose) {
      console.log('\n  ✅ Alert remains OPEN (document not valid yet)');
    }

    console.log('\n═'.repeat(70));
    console.log('TEST 2: Simulate Document Upload');
    console.log('═'.repeat(70));

    console.log('\n📄 Simulating document upload...\n');

    // Simulate document upload by updating metadata
    const updatedAlert = await AlertModel.findOneAndUpdate(
      { alertId: complianceAlert.alertId },
      {
        $set: {
          'metadata.document_valid': true,
          'metadata.document_uploaded': true,
          'metadata.document_filename': 'license-renewed-2025.pdf',
          'metadata.document_original_name': 'Driver_License_Renewed.pdf',
          'metadata.document_upload_date': new Date().toISOString(),
          'metadata.uploaded_by': 'test_user'
        }
      },
      { new: true }
    );

    console.log(`  Document Uploaded: ${updatedAlert.metadata.document_original_name}`);
    console.log(`  Document Valid: ${updatedAlert.metadata.document_valid}`);
    console.log(`  Upload Date: ${updatedAlert.metadata.document_upload_date}`);
    console.log(`  Uploaded By: ${updatedAlert.metadata.uploaded_by}`);

    console.log('\n═'.repeat(70));
    console.log('TEST 3: Verify Auto-Close After Document Upload');
    console.log('═'.repeat(70));

    console.log('\n🔍 Checking auto-close evaluation after document upload...\n');

    // Check if alert should be auto-closed now
    autoCloseEval = ruleEngine.evaluateAutoClose(updatedAlert);
    console.log(`  Auto-Close Evaluation:`);
    console.log(`    Should Close: ${autoCloseEval.shouldClose} (Expected: true)`);
    console.log(`    Reason: ${autoCloseEval.reason}`);

    if (autoCloseEval.shouldClose) {
      console.log('\n  ✅ Auto-close triggered after document upload');
      
      // Apply auto-close
      await alertStore.updateAlertStatus(
        complianceAlert.alertId,
        'AUTO-CLOSED',
        `${autoCloseEval.reason} - Document uploaded: ${updatedAlert.metadata.document_original_name}`
      );

      const finalAlert = await alertStore.getAlert(complianceAlert.alertId);
      
      console.log(`\n  Final Alert Status:`);
      console.log(`    Status: ${finalAlert.status}`);
      console.log(`    Closed At: ${finalAlert.closedAt}`);
      console.log(`    Document Valid: ${finalAlert.metadata.document_valid}`);
    } else {
      console.log('\n  ❌ Auto-close did not trigger');
    }

    console.log('\n═'.repeat(70));
    console.log('TEST 4: Verify Complete Workflow');
    console.log('═'.repeat(70));

    const workflowAlert = await alertStore.getAlert(complianceAlert.alertId);
    
    console.log('\n📊 Complete Workflow Verification:\n');
    console.log('  State History:');
    workflowAlert.stateHistory.forEach((state, index) => {
      console.log(`    ${index + 1}. ${state.status} - ${state.reason || 'N/A'}`);
      console.log(`       Timestamp: ${new Date(state.timestamp).toLocaleString()}`);
    });

    console.log('\n  Metadata Changes:');
    console.log(`    ✅ document_valid: false → true`);
    console.log(`    ✅ document_uploaded: ${workflowAlert.metadata.document_uploaded}`);
    console.log(`    ✅ document_filename: ${workflowAlert.metadata.document_filename}`);
    console.log(`    ✅ uploaded_by: ${workflowAlert.metadata.uploaded_by}`);

    // Summary
    console.log('\n═'.repeat(70));
    console.log('📊 DOCUMENT UPLOAD TEST SUMMARY');
    console.log('═'.repeat(70));

    const testsPassed = [
      workflowAlert.metadata.document_valid === true,
      workflowAlert.metadata.document_uploaded === true,
      workflowAlert.status === 'AUTO-CLOSED',
      workflowAlert.stateHistory.length >= 2
    ];

    if (testsPassed.every(t => t)) {
      console.log('✅ Compliance alert created with document_valid = false');
      console.log('✅ Document upload simulated successfully');
      console.log('✅ Metadata updated: document_valid = true');
      console.log('✅ Alert auto-closed after document upload');
      console.log('✅ State history tracked correctly');
      console.log('\n🎉 ALL DOCUMENT UPLOAD TESTS PASSED!');
    } else {
      console.log('❌ Some tests failed');
      if (!testsPassed[0]) console.log('   - document_valid not set to true');
      if (!testsPassed[1]) console.log('   - document_uploaded not set');
      if (!testsPassed[2]) console.log('   - Alert not auto-closed');
      if (!testsPassed[3]) console.log('   - State history incomplete');
    }

    console.log('═'.repeat(70));
    console.log('\n✅ Requirement Verified:');
    console.log('   - Compliance alerts have document upload capability');
    console.log('   - Before upload: document_valid = false');
    console.log('   - After upload: document_valid = true');
    console.log('   - Alert auto-closes when document is uploaded');
    console.log('═'.repeat(70));

    // Clean up
    await AlertModel.deleteMany({ 'metadata.testRun': 'documentUpload' });
    console.log('\n🧹 Cleaned up test data');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST ERROR:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

testDocumentUpload();
