const express = require('express');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');
const autoCloseJob = require('../jobs/autoCloseJob');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/stats', async (req, res, next) => {
  try {
    const stats = await alertStore.getAlertStats();
    
    res.json({
      timestamp: new Date().toISOString(),
      stats
    });
  } catch (error) {
    next(error);
  }
});

router.get('/top-offenders', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 5;
    const topOffenders = await alertStore.getTopOffenders(limit);
    
    res.json({
      count: topOffenders.length,
      offenders: topOffenders
    });
  } catch (error) {
    next(error);
  }
});

router.get('/recent-alerts', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const alerts = await alertStore.getRecentAlerts(limit);
    
    res.json({
      count: alerts.length,
      alerts: alerts.map(a => a.toJSON())
    });
  } catch (error) {
    next(error);
  }
});

router.get('/auto-closed', async (req, res, next) => {
  try {
    const hours = parseInt(req.query.hours) || 24;
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    const AlertModel = require('../models/AlertModel');
    const autoClosedAlerts = await AlertModel.find({
      status: 'AUTO-CLOSED',
      closedAt: { $gte: since }
    }).sort({ closedAt: -1 });
    
    res.json({
      count: autoClosedAlerts.length,
      hours,
      alerts: autoClosedAlerts.map(a => a.toJSON())
    });
  } catch (error) {
    next(error);
  }
});

router.get('/trends', async (req, res, next) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const AlertModel = require('../models/AlertModel');
    
    const trends = [];
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const [total, escalated, autoClosed, resolved] = await Promise.all([
        AlertModel.countDocuments({ timestamp: { $gte: date, $lt: nextDate } }),
        AlertModel.countDocuments({ timestamp: { $gte: date, $lt: nextDate }, status: 'ESCALATED' }),
        AlertModel.countDocuments({ timestamp: { $gte: date, $lt: nextDate }, status: 'AUTO-CLOSED' }),
        AlertModel.countDocuments({ timestamp: { $gte: date, $lt: nextDate }, status: 'RESOLVED' })
      ]);
      
      trends.push({
        date: date.toISOString().split('T')[0],
        total,
        escalated,
        autoClosed,
        resolved
      });
    }
    
    res.json({
      days,
      trends
    });
  } catch (error) {
    next(error);
  }
});

router.get('/rules', async (req, res, next) => {
  try {
    const rules = ruleEngine.getRules();
    
    res.json({
      rules
    });
  } catch (error) {
    next(error);
  }
});

router.get('/job-stats', async (req, res, next) => {
  try {
    const autoCloseStats = autoCloseJob.getStats();
    const escalationJob = require('../jobs/escalationJob');
    const escalationStats = escalationJob.getStats();
    
    res.json({
      autoCloseJob: autoCloseStats,
      escalationJob: escalationStats
    });
  } catch (error) {
    next(error);
  }
});

router.get('/rule-stats', async (req, res, next) => {
  try {
    const rules = ruleEngine.getRules();
    const AlertModel = require('../models/AlertModel');
    
    const ruleStats = {};
    
    for (const ruleType of Object.keys(rules)) {
      const totalAlerts = await AlertModel.countDocuments({
        sourceType: ruleType
      });
      
      const escalatedAlerts = await AlertModel.countDocuments({
        sourceType: ruleType,
        status: 'ESCALATED'
      });
      
      const openAlerts = await AlertModel.countDocuments({
        sourceType: ruleType,
        status: 'OPEN'
      });
      
      const escalationRate = totalAlerts > 0 ? ((escalatedAlerts / totalAlerts) * 100).toFixed(1) : 0;
      
      ruleStats[ruleType] = {
        total: totalAlerts,
        open: openAlerts,
        escalated: escalatedAlerts,
        escalationRate: parseFloat(escalationRate),
        config: rules[ruleType]
      };
    }
    
    res.json({
      ruleStats,
      summary: {
        totalRules: Object.keys(rules).length,
        activeRules: Object.values(ruleStats).filter(s => s.escalated > 0).length,
        totalAlerts: Object.values(ruleStats).reduce((sum, s) => sum + s.total, 0),
        totalEscalations: Object.values(ruleStats).reduce((sum, s) => sum + s.escalated, 0)
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
