require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const logger = require('./config/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const autoCloseJob = require('./jobs/autoCloseJob');
const escalationJob = require('./jobs/escalationJob');

const authRoutes = require('./routes/auth');
const alertRoutes = require('./routes/alerts');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  next();
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

// Start background jobs
const autoCloseInterval = parseInt(process.env.AUTO_CLOSE_JOB_INTERVAL) || 5;
const escalationInterval = parseInt(process.env.ESCALATION_JOB_INTERVAL) || 1;

autoCloseJob.start(autoCloseInterval);
escalationJob.start(escalationInterval);

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`, {
    environment: process.env.NODE_ENV || 'development',
    autoCloseInterval: `${autoCloseInterval} minutes`,
    escalationInterval: `${escalationInterval} minute(s)`
  });
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`⚙️  Background Jobs:`);
  console.log(`   - Auto-Close: Every ${autoCloseInterval} minutes`);
  console.log(`   - Escalation: Every ${escalationInterval} minute(s)`);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

module.exports = app;
