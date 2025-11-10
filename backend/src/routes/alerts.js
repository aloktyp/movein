const express = require('express');
const { body, validationResult } = require('express-validator');
const alertStore = require('../services/AlertStoreDB');
const ruleEngine = require('../services/RuleEngine');
const { authenticate } = require('../middleware/auth');
const logger = require('../config/logger');

const router = express.Router();

router.use(authenticate);

router.post('/',
  [
    body('sourceType').isIn(['overspeed', 'compliance', 'feedback_negative', 'safety'])
      .withMessage('Invalid source type'),
    body('metadata').isObject().withMessage('Metadata must be an object'),
    body('metadata.driverId').notEmpty().withMessage('Driver ID is required')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const alertData = {
        sourceType: req.body.sourceType,
        severity: req.body.severity || 'INFO',
        metadata: req.body.metadata
      };

      const alert = await alertStore.createAlert(alertData);

      const escalationEval = await ruleEngine.evaluateEscalation(alert, alertStore);
      if (escalationEval.shouldEscalate) {
        // Loop Prevention: Generate unique condition ID for this escalation event
        const conditionId = `${alert.sourceType}_${alert.metadata.driverId}_${Date.now()}`;
        const reasonWithCondition = `${escalationEval.reason} [condition:${conditionId}]`;
        
        // Escalate ALL related alerts to CRITICAL, not just the current one
        const escalatedAlerts = [];
        for (const alertId of escalationEval.relatedAlerts) {
          // Loop Prevention: Only escalate if still OPEN
          const targetAlert = await alertStore.getAlert(alertId);
          if (targetAlert && targetAlert.status === 'OPEN') {
            await alertStore.updateAlertStatus(alertId, 'ESCALATED', reasonWithCondition);
            escalatedAlerts.push(alertId);
          }
        }
        
        logger.info(`Escalated ${escalatedAlerts.length} alerts to CRITICAL`, {
          alertIds: escalatedAlerts,
          conditionId,
          reason: escalationEval.reason,
          loopPrevention: 'Condition ID assigned to prevent re-escalation'
        });
      }

      res.status(201).json({
        message: 'Alert created successfully',
        alert: alert.toJSON(),
        escalation: escalationEval
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/', async (req, res, next) => {
  try {
    const { status, sourceType, severity, limit } = req.query;
    
    const filters = {};
    if (status) filters.status = status;
    if (sourceType) filters.sourceType = sourceType;
    if (severity) filters.severity = severity;
    if (limit) filters.limit = parseInt(limit);

    const alerts = await alertStore.getAllAlerts(filters);

    res.json({
      count: alerts.length,
      alerts: alerts.map(a => a.toJSON())
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:alertId', async (req, res, next) => {
  try {
    const alert = await alertStore.getAlert(req.params.alertId);
    
    if (!alert) {
      return res.status(404).json({ 
        error: 'Alert not found',
        message: `Alert with ID ${req.params.alertId} does not exist` 
      });
    }

    res.json(alert.toJSON());
  } catch (error) {
    next(error);
  }
});

router.patch('/:alertId/resolve',
  [
    body('reason').optional().isString()
  ],
  async (req, res, next) => {
    try {
      const alert = await alertStore.getAlert(req.params.alertId);
      
      if (!alert) {
        return res.status(404).json({ 
          error: 'Alert not found' 
        });
      }

      if (alert.status === 'RESOLVED' || alert.status === 'AUTO-CLOSED') {
        return res.status(400).json({ 
          error: 'Alert already closed',
          message: `Alert is already ${alert.status}` 
        });
      }

      const reason = req.body.reason || `Manually resolved by ${req.user.username}`;
      await alertStore.updateAlertStatus(req.params.alertId, 'RESOLVED', reason);

      res.json({
        message: 'Alert resolved successfully',
        alert: alert.toJSON()
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/driver/:driverId', async (req, res, next) => {
  try {
    const alerts = await alertStore.getAlertsByDriver(req.params.driverId);
    
    res.json({
      driverId: req.params.driverId,
      count: alerts.length,
      alerts: alerts.map(a => a.toJSON())
    });
  } catch (error) {
    next(error);
  }
});

// Document upload endpoint for compliance alerts
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/documents');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, req.params.alertId + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images and documents (PDF, DOC, DOCX) are allowed'));
    }
  }
});

router.post('/:alertId/upload-document', upload.single('document'), async (req, res, next) => {
  try {
    const alert = await alertStore.getAlert(req.params.alertId);
    
    if (!alert) {
      return res.status(404).json({ 
        error: 'Alert not found' 
      });
    }

    if (alert.sourceType !== 'compliance') {
      return res.status(400).json({ 
        error: 'Document upload only allowed for compliance alerts' 
      });
    }

    if (alert.status === 'RESOLVED' || alert.status === 'AUTO-CLOSED') {
      return res.status(400).json({ 
        error: 'Cannot upload document for closed alerts' 
      });
    }

    if (!req.file) {
      return res.status(400).json({ 
        error: 'No document file provided' 
      });
    }

    // Update alert metadata with document information
    const AlertModel = require('../models/AlertModel');
    const updatedAlert = await AlertModel.findOneAndUpdate(
      { alertId: req.params.alertId },
      {
        $set: {
          'metadata.document_valid': true,
          'metadata.document_uploaded': true,
          'metadata.document_filename': req.file.filename,
          'metadata.document_original_name': req.file.originalname,
          'metadata.document_upload_date': new Date().toISOString(),
          'metadata.uploaded_by': req.user.username
        }
      },
      { new: true }
    );

    logger.info(`Document uploaded for alert ${req.params.alertId}`, {
      filename: req.file.filename,
      uploadedBy: req.user.username
    });

    // Check if alert should be auto-closed now
    const ruleEngine = require('../services/RuleEngine');
    const autoCloseEval = ruleEngine.evaluateAutoClose(updatedAlert);
    
    if (autoCloseEval.shouldClose) {
      await alertStore.updateAlertStatus(
        req.params.alertId,
        'AUTO-CLOSED',
        `${autoCloseEval.reason} - Document uploaded: ${req.file.originalname}`
      );
      
      logger.info(`Alert ${req.params.alertId} auto-closed after document upload`);
    }

    res.json({
      message: 'Document uploaded successfully',
      alert: updatedAlert.toJSON(),
      autoClose: autoCloseEval.shouldClose,
      document: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        uploadDate: new Date().toISOString()
      }
    });
  } catch (error) {
    // Clean up uploaded file if there's an error
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) logger.error('Error deleting file', { error: err.message });
      });
    }
    next(error);
  }
});

module.exports = router;
