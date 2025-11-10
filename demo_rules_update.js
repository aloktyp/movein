/**
 * Demo Script: Rules Hot-Reload Demonstration
 * 
 * This script demonstrates how rules.json changes automatically reflect on the dashboard
 * Run this while the backend server is running to see hot-reload in action
 */

const fs = require('fs');
const path = require('path');

const rulesPath = path.join(__dirname, 'backend', 'src', 'config', 'rules.json');

console.log('='.repeat(60));
console.log('RULES HOT-RELOAD DEMONSTRATION');
console.log('='.repeat(60));
console.log('\nThis script will modify rules.json to demonstrate hot-reload');
console.log('Watch the backend console for reload messages');
console.log('Then refresh your dashboard to see the changes!\n');

// Read current rules
const currentRules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
console.log('Current Rules:');
console.log(JSON.stringify(currentRules, null, 2));

// Create backup
const backup = { ...currentRules };

console.log('\n' + '-'.repeat(60));
console.log('STEP 1: Modifying overspeed rule...');
console.log('-'.repeat(60));

// Modify overspeed rule
const modifiedRules = {
  ...currentRules,
  overspeed: {
    ...currentRules.overspeed,
    escalate_if_count: 5,  // Changed from 3 to 5
    window_mins: 120       // Changed from 60 to 120
  }
};

// Write modified rules
fs.writeFileSync(rulesPath, JSON.stringify(modifiedRules, null, 2));
console.log('✅ Rules updated!');
console.log('Modified overspeed rule:');
console.log('  - escalate_if_count: 3 → 5');
console.log('  - window_mins: 60 → 120');

console.log('\n📋 Check backend console - you should see:');
console.log('   "Rules file changed, reloading..."');
console.log('   "Rules reloaded successfully after file change"');

console.log('\n🌐 Now refresh your dashboard (F5) to see the changes!');
console.log('   Look at the "Configuration Overview" section');
console.log('   The overspeed rule should show the new values');

// Wait 5 seconds then restore
setTimeout(() => {
  console.log('\n' + '-'.repeat(60));
  console.log('STEP 2: Restoring original rules...');
  console.log('-'.repeat(60));
  
  fs.writeFileSync(rulesPath, JSON.stringify(backup, null, 2));
  console.log('✅ Original rules restored!');
  console.log('\n🌐 Refresh dashboard again to see original values');
  
  console.log('\n' + '='.repeat(60));
  console.log('DEMONSTRATION COMPLETE');
  console.log('='.repeat(60));
  console.log('\nKey Takeaways:');
  console.log('✅ Rules reload automatically when rules.json changes');
  console.log('✅ No server restart required');
  console.log('✅ Dashboard shows updated rules after simple refresh');
  console.log('✅ Statistics update based on actual alert data');
  console.log('\n');
}, 5000);
