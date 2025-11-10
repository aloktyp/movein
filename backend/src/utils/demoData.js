const alertStore = require('../services/AlertStore');
const logger = require('../config/logger');

const demoDrivers = [
  { id: 'DRV001', name: 'John Doe' },
  { id: 'DRV002', name: 'Jane Smith' },
  { id: 'DRV003', name: 'Mike Johnson' },
  { id: 'DRV004', name: 'Sarah Williams' },
  { id: 'DRV005', name: 'Tom Brown' }
];

const sourceTypes = ['overspeed', 'compliance', 'feedback_negative', 'safety'];

function generateDemoAlerts(count = 20) {
  logger.info(`Generating ${count} demo alerts...`);
  
  for (let i = 0; i < count; i++) {
    const driver = demoDrivers[Math.floor(Math.random() * demoDrivers.length)];
    const sourceType = sourceTypes[Math.floor(Math.random() * sourceTypes.length)];
    const severity = ['INFO', 'WARNING', 'CRITICAL'][Math.floor(Math.random() * 3)];
    
    const hoursAgo = Math.floor(Math.random() * 48);
    const timestamp = new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
    
    const alertData = {
      sourceType,
      severity,
      timestamp,
      metadata: {
        driverId: driver.id,
        driverName: driver.name,
        vehicleId: `VEH${String(Math.floor(Math.random() * 100)).padStart(3, '0')}`,
        description: getDescription(sourceType),
        document_valid: sourceType === 'compliance' ? Math.random() > 0.5 : undefined
      }
    };
    
    alertStore.createAlert(alertData);
  }
  
  logger.info(`Demo alerts generated successfully`);
}

function getDescription(sourceType) {
  const descriptions = {
    overspeed: 'Vehicle exceeded speed limit',
    compliance: 'Document verification required',
    feedback_negative: 'Negative passenger feedback received',
    safety: 'Safety protocol violation detected'
  };
  return descriptions[sourceType] || 'Alert generated';
}

function generateEscalationScenario() {
  logger.info('Generating escalation scenario...');
  
  const driver = demoDrivers[0];
  
  for (let i = 0; i < 3; i++) {
    const alertData = {
      sourceType: 'overspeed',
      severity: 'WARNING',
      metadata: {
        driverId: driver.id,
        driverName: driver.name,
        vehicleId: 'VEH001',
        description: `Overspeeding incident ${i + 1}`
      }
    };
    
    alertStore.createAlert(alertData);
  }
  
  logger.info('Escalation scenario created for driver:', driver.name);
}

module.exports = {
  generateDemoAlerts,
  generateEscalationScenario
};
