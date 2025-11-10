/**
 * Quick Idempotency Check
 * 
 * This script provides a simple way to check if your background jobs are idempotent.
 * Just run it and follow the prompts!
 */

const axios = require('axios');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('QUICK IDEMPOTENCY CHECK');
  console.log('='.repeat(60));
  
  // Get API details
  const apiUrl = await question('\nAPI URL (default: http://localhost:5000/api): ') || 'http://localhost:5000/api';
  const token = await question('Auth Token: ');
  
  if (!token) {
    console.log('\n❌ Token required. Get it by logging in first.');
    rl.close();
    return;
  }
  
  const api = axios.create({
    baseURL: apiUrl,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  
  console.log('\n' + '-'.repeat(60));
  console.log('METHOD 1: Check Job Statistics');
  console.log('-'.repeat(60));
  
  try {
    // Get job stats
    const response = await api.get('/dashboard/job-stats');
    const stats = response.data;
    
    console.log('\n📊 Current Job Statistics:');
    console.log('\nEscalation Job:');
    console.log(`  Total Runs: ${stats.escalationJob.totalRuns}`);
    console.log(`  Alerts Checked: ${stats.escalationJob.alertsChecked}`);
    console.log(`  Alerts Escalated: ${stats.escalationJob.alertsEscalated}`);
    console.log(`  Last Run: ${stats.escalationJob.lastRun}`);
    console.log(`  Is Running: ${stats.escalationJob.isRunning}`);
    
    console.log('\nAuto-Close Job:');
    console.log(`  Total Runs: ${stats.autoCloseJob.totalRuns}`);
    console.log(`  Alerts Closed: ${stats.autoCloseJob.alertsClosed}`);
    console.log(`  Last Run: ${stats.autoCloseJob.lastRun}`);
    console.log(`  Is Running: ${stats.autoCloseJob.isRunning}`);
    
    const escalatedBefore = stats.escalationJob.alertsEscalated;
    const closedBefore = stats.autoCloseJob.alertsClosed;
    
    console.log('\n' + '-'.repeat(60));
    console.log('Waiting 120 seconds for jobs to run...');
    console.log('(Jobs run every 1 minute)');
    console.log('-'.repeat(60));
    
    // Wait 2 minutes
    for (let i = 120; i > 0; i -= 10) {
      process.stdout.write(`\r⏳ ${i} seconds remaining...`);
      await new Promise(resolve => setTimeout(resolve, 10000));
    }
    console.log('\r✅ Wait complete!                    ');
    
    // Get stats again
    const response2 = await api.get('/dashboard/job-stats');
    const stats2 = response2.data;
    
    console.log('\n📊 Updated Job Statistics:');
    console.log('\nEscalation Job:');
    console.log(`  Total Runs: ${stats2.escalationJob.totalRuns} (was ${stats.escalationJob.totalRuns})`);
    console.log(`  Alerts Escalated: ${stats2.escalationJob.alertsEscalated} (was ${escalatedBefore})`);
    
    console.log('\nAuto-Close Job:');
    console.log(`  Total Runs: ${stats2.autoCloseJob.totalRuns} (was ${stats.autoCloseJob.totalRuns})`);
    console.log(`  Alerts Closed: ${stats2.autoCloseJob.alertsClosed} (was ${closedBefore})`);
    
    // Analysis
    console.log('\n' + '='.repeat(60));
    console.log('IDEMPOTENCY ANALYSIS');
    console.log('='.repeat(60));
    
    const escalatedDiff = stats2.escalationJob.alertsEscalated - escalatedBefore;
    const closedDiff = stats2.autoCloseJob.alertsClosed - closedBefore;
    
    console.log('\nEscalation Job:');
    if (escalatedDiff === 0) {
      console.log('  ✅ IDEMPOTENT: No new escalations');
      console.log('     (Assuming no new alerts were created during test)');
    } else {
      console.log(`  ⚠️  ${escalatedDiff} new escalations`);
      console.log('     This is OK if new alerts were created during test');
      console.log('     Check if you created any alerts in the last 2 minutes');
    }
    
    console.log('\nAuto-Close Job:');
    if (closedDiff === 0) {
      console.log('  ✅ IDEMPOTENT: No new closures');
      console.log('     (Assuming no alerts reached auto-close time)');
    } else {
      console.log(`  ⚠️  ${closedDiff} new closures`);
      console.log('     This is OK if alerts reached auto-close time');
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.response?.data?.error || error.message);
    rl.close();
    return;
  }
  
  // Method 2: Check specific alert
  console.log('\n' + '-'.repeat(60));
  console.log('METHOD 2: Check Specific Alert (Optional)');
  console.log('-'.repeat(60));
  
  const checkAlert = await question('\nDo you want to check a specific alert? (y/n): ');
  
  if (checkAlert.toLowerCase() === 'y') {
    const alertId = await question('Enter Alert ID: ');
    
    try {
      const alertResponse = await api.get(`/alerts/${alertId}`);
      const alert = alertResponse.data;
      
      console.log('\n📋 Alert Details:');
      console.log(`  Alert ID: ${alert.alertId}`);
      console.log(`  Status: ${alert.status}`);
      console.log(`  Source Type: ${alert.sourceType}`);
      console.log(`  Created: ${alert.timestamp}`);
      
      console.log('\n📜 State History:');
      alert.stateHistory.forEach((entry, index) => {
        console.log(`  ${index + 1}. ${entry.status} - ${entry.timestamp}`);
        if (entry.reason) {
          console.log(`     Reason: ${entry.reason}`);
        }
      });
      
      // Check for duplicates
      const statusCounts = {};
      alert.stateHistory.forEach(entry => {
        statusCounts[entry.status] = (statusCounts[entry.status] || 0) + 1;
      });
      
      console.log('\n' + '='.repeat(60));
      console.log('STATE HISTORY ANALYSIS');
      console.log('='.repeat(60));
      
      let hasDuplicates = false;
      Object.entries(statusCounts).forEach(([status, count]) => {
        if (count > 1) {
          console.log(`  ❌ ${status}: appears ${count} times (DUPLICATE!)`);
          hasDuplicates = true;
        } else {
          console.log(`  ✅ ${status}: appears ${count} time`);
        }
      });
      
      if (!hasDuplicates) {
        console.log('\n✅ IDEMPOTENT: No duplicate state transitions');
      } else {
        console.log('\n❌ NOT IDEMPOTENT: Duplicate state transitions found!');
      }
      
    } catch (error) {
      console.error('\n❌ Error fetching alert:', error.response?.data?.error || error.message);
    }
  }
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('SUMMARY');
  console.log('='.repeat(60));
  console.log('\n✅ Idempotent System Indicators:');
  console.log('   - Job stats remain stable when no new alerts created');
  console.log('   - No duplicate state history entries');
  console.log('   - Subsequent job runs show 0 changes');
  console.log('   - Backend logs show "idempotent: true"');
  
  console.log('\n💡 Tips:');
  console.log('   - Watch backend console for "escalated: 0" on subsequent runs');
  console.log('   - Check alert state history for clean transitions');
  console.log('   - Run this check periodically to verify idempotency');
  
  console.log('\n📚 For more details, see:');
  console.log('   - HOW_TO_CHECK_IDEMPOTENCY.md');
  console.log('   - IDEMPOTENCY_IMPLEMENTATION.md');
  console.log('\n');
  
  rl.close();
}

main().catch(error => {
  console.error('Error:', error.message);
  rl.close();
});
