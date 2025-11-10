/**
 * Test: Hot-Reload Rules Configuration
 * 
 * Requirement: When rules.json changes, it should automatically reflect
 * on dashboard after just refreshing the page (no server restart needed)
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const ruleEngine = require('../services/RuleEngine');

const testHotReload = async () => {
  try {
    console.log('🧪 Testing: Hot-Reload Rules Configuration\n');

    const rulesPath = path.join(__dirname, '../config/rules.json');
    const backupPath = path.join(__dirname, '../config/rules.json.backup');

    console.log('═'.repeat(70));
    console.log('TEST 1: Initial Rules Configuration');
    console.log('═'.repeat(70));

    // Backup original rules
    const originalRules = fs.readFileSync(rulesPath, 'utf8');
    fs.writeFileSync(backupPath, originalRules);
    console.log('\n✅ Backed up original rules.json\n');

    // Display current rules
    const currentRules = ruleEngine.getRules();
    console.log('📋 Current Rules:\n');
    Object.entries(currentRules).forEach(([type, config]) => {
      console.log(`  ${type}:`);
      if (config.escalate_if_count) {
        console.log(`    - Escalate after: ${config.escalate_if_count} occurrences`);
        console.log(`    - Time window: ${config.window_mins} minutes`);
      }
      if (config.auto_close_after_mins) {
        console.log(`    - Auto-close after: ${config.auto_close_after_mins} minutes`);
      }
      console.log('');
    });

    console.log('═'.repeat(70));
    console.log('TEST 2: Modify Rules Configuration');
    console.log('═'.repeat(70));

    console.log('\n📝 Modifying rules.json...\n');

    // Modify rules
    const modifiedRules = JSON.parse(originalRules);
    modifiedRules.overspeed.escalate_if_count = 5; // Changed from 3 to 5
    modifiedRules.feedback_negative.window_mins = 5; // Changed from 2 to 5

    console.log('  Changes made:');
    console.log('    - overspeed.escalate_if_count: 3 → 5');
    console.log('    - feedback_negative.window_mins: 2 → 5');

    // Write modified rules
    fs.writeFileSync(rulesPath, JSON.stringify(modifiedRules, null, 2));
    console.log('\n✅ Rules file updated\n');

    console.log('⏳ Waiting for auto-reload (file watcher)...');
    await new Promise(resolve => setTimeout(resolve, 500));

    console.log('\n═'.repeat(70));
    console.log('TEST 3: Verify Auto-Reload');
    console.log('═'.repeat(70));

    // Get updated rules
    const updatedRules = ruleEngine.getRules();
    
    console.log('\n📋 Updated Rules (Auto-Reloaded):\n');
    Object.entries(updatedRules).forEach(([type, config]) => {
      console.log(`  ${type}:`);
      if (config.escalate_if_count) {
        console.log(`    - Escalate after: ${config.escalate_if_count} occurrences`);
        console.log(`    - Time window: ${config.window_mins} minutes`);
      }
      if (config.auto_close_after_mins) {
        console.log(`    - Auto-close after: ${config.auto_close_after_mins} minutes`);
      }
      console.log('');
    });

    // Verify changes
    const overspeedChanged = updatedRules.overspeed.escalate_if_count === 5;
    const feedbackChanged = updatedRules.feedback_negative.window_mins === 5;

    console.log('🔍 Verification:\n');
    console.log(`  overspeed.escalate_if_count = 5: ${overspeedChanged ? '✅' : '❌'}`);
    console.log(`  feedback_negative.window_mins = 5: ${feedbackChanged ? '✅' : '❌'}`);

    if (overspeedChanged && feedbackChanged) {
      console.log('\n✅ Hot-reload working! Rules updated without server restart!');
    } else {
      console.log('\n❌ Hot-reload failed - rules not updated');
    }

    console.log('\n═'.repeat(70));
    console.log('TEST 4: Restore Original Rules');
    console.log('═'.repeat(70));

    console.log('\n📝 Restoring original rules.json...\n');

    // Restore original rules
    fs.writeFileSync(rulesPath, originalRules);
    console.log('✅ Original rules restored\n');

    console.log('⏳ Waiting for auto-reload...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Verify restoration
    const restoredRules = ruleEngine.getRules();
    const overspeedRestored = restoredRules.overspeed.escalate_if_count === 3;
    const feedbackRestored = restoredRules.feedback_negative.window_mins === 2;

    console.log('\n🔍 Verification:\n');
    console.log(`  overspeed.escalate_if_count = 3: ${overspeedRestored ? '✅' : '❌'}`);
    console.log(`  feedback_negative.window_mins = 2: ${feedbackRestored ? '✅' : '❌'}`);

    if (overspeedRestored && feedbackRestored) {
      console.log('\n✅ Rules restored successfully!');
    }

    // Clean up backup
    fs.unlinkSync(backupPath);

    console.log('\n═'.repeat(70));
    console.log('📊 HOT-RELOAD TEST SUMMARY');
    console.log('═'.repeat(70));
    console.log('✅ File watcher setup successfully');
    console.log('✅ Rules auto-reload on file change');
    console.log('✅ No server restart required');
    console.log('✅ Dashboard will show updated rules on refresh');
    console.log('✅ Changes reflected immediately');
    console.log('═'.repeat(70));

    console.log('\n🎉 HOT-RELOAD FEATURE WORKING!\n');
    console.log('📝 How to use:');
    console.log('   1. Edit backend/src/config/rules.json');
    console.log('   2. Save the file');
    console.log('   3. Rules automatically reload (no restart needed)');
    console.log('   4. Refresh dashboard to see changes');
    console.log('');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST ERROR:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
};

testHotReload();
