# Intelligent Alert Escalation & Resolution System

A comprehensive alert management system built with Node.js backend and React frontend that automatically escalates, de-escalates, and closes alerts based on dynamic rules.

## Features

### Core Functionality
- **Centralized Alert Management**: Unified API for ingesting alerts from multiple sources
- **Lightweight Rule Engine**: Configurable rules for escalation and auto-closure
- **Auto-Close Background Job**: Periodic worker that automatically closes alerts based on conditions
- **Real-time Dashboard**: Comprehensive visualization of alerts, trends, and analytics
- **Authentication**: Secure JWT-based authentication system

### Alert States
- `OPEN` → `ESCALATED` → `AUTO-CLOSED` → `RESOLVED`

### Alert Types
1. **Overspeeding**: Escalates after 3 occurrences within 60 minutes
2. **Compliance**: Auto-closes when document is renewed
3. **Negative Feedback**: Escalates after 2 occurrences within 24 hours
4. **Safety**: Escalates after 2 occurrences within 120 minutes

## Architecture

### Backend (Node.js + Express)
- **Models**: Alert data structure with state management
- **Services**: 
  - AlertStore: In-memory storage with indexing
  - RuleEngine: Dynamic rule evaluation
- **Jobs**: Auto-close background worker with cron scheduling
- **Middleware**: Authentication, error handling, validation
- **Routes**: RESTful API endpoints

### Frontend (React)
- **Dashboard**: Real-time statistics and visualizations
- **Alert Management**: Create, view, and resolve alerts
- **Trend Analysis**: 7-day trend charts using Recharts
- **Top Offenders**: Leaderboard of drivers with most alerts

## Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your configuration
npm start
```

The backend will run on `http://localhost:5000`

### Frontend Setup

```bash
cd frontend
npm install
npm start
```

The frontend will run on `http://localhost:3000`

## Environment Variables

### Backend (.env)
```
PORT=5000
JWT_SECRET=your_jwt_secret_key_change_in_production
NODE_ENV=development
AUTO_CLOSE_JOB_INTERVAL=5
```

### Frontend (.env)
```
REACT_APP_API_URL=http://localhost:5000/api
```

## API Documentation

### Authentication

#### POST /api/auth/login
Login with credentials
```json
{
  "username": "admin",
  "password": "admin123"
}
```

#### POST /api/auth/register
Register new user
```json
{
  "username": "newuser",
  "password": "password123"
}
```

### Alerts

#### POST /api/alerts
Create new alert
```json
{
  "sourceType": "overspeed",
  "severity": "INFO",
  "metadata": {
    "driverId": "DRV001",
    "driverName": "John Doe",
    "vehicleId": "VEH001",
    "description": "Speed exceeded 80 km/h"
  }
}
```

#### GET /api/alerts
Get all alerts with optional filters
- Query params: `status`, `sourceType`, `severity`, `limit`

#### GET /api/alerts/:alertId
Get specific alert details

#### PATCH /api/alerts/:alertId/resolve
Manually resolve an alert
```json
{
  "reason": "Issue resolved by operator"
}
```

#### GET /api/alerts/driver/:driverId
Get all alerts for a specific driver

### Dashboard

#### GET /api/dashboard/stats
Get overall statistics

#### GET /api/dashboard/top-offenders
Get top 5 drivers with most open alerts

#### GET /api/dashboard/recent-alerts
Get recent alerts (default: 10)

#### GET /api/dashboard/auto-closed
Get auto-closed alerts (default: last 24 hours)

#### GET /api/dashboard/trends
Get alert trends (default: last 7 days)

#### GET /api/dashboard/rules
Get current rule configuration

#### GET /api/dashboard/job-stats
Get auto-close job statistics

## Rule Configuration

Rules are stored in `backend/src/config/rules.json`:

```json
{
  "overspeed": {
    "escalate_if_count": 3,
    "window_mins": 60,
    "auto_close_after_mins": 1440
  },
  "feedback_negative": {
    "escalate_if_count": 2,
    "window_mins": 1440,
    "auto_close_after_mins": 2880
  },
  "compliance": {
    "auto_close_if": "document_valid",
    "auto_close_after_mins": 10080
  }
}
```

## System Design Highlights

### 1. Authentication
- JWT-based authentication with token expiration
- Password hashing using bcrypt
- Role-based access control (admin, operator)

### 2. Time & Space Complexity
- **Alert Creation**: O(1) - Direct map insertion
- **Alert Lookup**: O(1) - HashMap-based storage
- **Driver Alerts**: O(1) - Pre-indexed by driver ID
- **Rule Evaluation**: O(n) - Linear scan of related alerts
- **Space**: O(n) - Linear with number of alerts

### 3. Fault Tolerance
- Comprehensive error handling with try-catch blocks
- Graceful degradation on service failures
- Idempotent background jobs (safe to re-run)
- Request validation using express-validator

### 4. OOP Principles
- **Encapsulation**: Alert class with private state management
- **Single Responsibility**: Separate services for storage, rules, and jobs
- **Dependency Injection**: Services injected into routes
- **Modularity**: Clear separation of concerns

### 5. Trade-offs
- **In-memory storage vs Database**: Faster access, but data lost on restart
- **Polling vs WebSockets**: Simpler implementation, slightly higher latency
- **Caching**: Escalation cache prevents duplicate escalations within 1 minute
- **Rule complexity**: Simple DSL for maintainability vs advanced logic

### 6. System Monitoring
- Winston logger with multiple transports (console, file)
- Request logging middleware
- Job execution statistics
- Health check endpoint

### 7. Caching
- Escalation cache to prevent duplicate escalations
- Cache invalidation after 60 seconds
- In-memory rule caching with reload capability

### 8. Error Handling
- Centralized error handler middleware
- Structured error responses
- Detailed logging with stack traces
- User-friendly error messages

## Demo Credentials

- **Admin**: username: `admin`, password: `admin123`
- **Operator**: username: `operator`, password: `operator123`

## Testing the System

### 1. Rule-based Escalation Demo
```bash
# Create 3 overspeed alerts for same driver within 1 hour
curl -X POST http://localhost:5000/api/alerts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sourceType": "overspeed",
    "metadata": {
      "driverId": "DRV001",
      "driverName": "John Doe"
    }
  }'
# Repeat 2 more times - 3rd alert will auto-escalate to CRITICAL
```

### 2. Auto-close Demo
```bash
# Create compliance alert
curl -X POST http://localhost:5000/api/alerts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sourceType": "compliance",
    "metadata": {
      "driverId": "DRV002",
      "driverName": "Jane Smith",
      "document_valid": true
    }
  }'
# Alert will auto-close on next job run (every 5 minutes)
```

## Project Structure

```
alert-system/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── rules.json          # Rule configuration
│   │   │   └── logger.js           # Winston logger setup
│   │   ├── models/
│   │   │   └── Alert.js            # Alert data model
│   │   ├── services/
│   │   │   ├── AlertStore.js       # In-memory alert storage
│   │   │   └── RuleEngine.js       # Rule evaluation engine
│   │   ├── jobs/
│   │   │   └── autoCloseJob.js     # Background worker
│   │   ├── middleware/
│   │   │   ├── auth.js             # Authentication middleware
│   │   │   └── errorHandler.js     # Error handling
│   │   ├── routes/
│   │   │   ├── auth.js             # Auth endpoints
│   │   │   ├── alerts.js           # Alert endpoints
│   │   │   └── dashboard.js        # Dashboard endpoints
│   │   └── server.js               # Express app setup
│   ├── logs/                       # Log files
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── components/             # Reusable components
    │   ├── pages/
    │   │   ├── Login.js            # Login page
    │   │   ├── Dashboard.js        # Main dashboard
    │   │   ├── AlertDetails.js     # Alert detail view
    │   │   └── CreateAlert.js      # Create alert form
    │   ├── services/
    │   │   └── api.js              # API client
    │   ├── App.js                  # Main app component
    │   └── index.js                # Entry point
    └── package.json
```

## Future Enhancements

1. **Database Integration**: PostgreSQL/MongoDB for persistent storage
2. **WebSocket Support**: Real-time alert updates
3. **Email Notifications**: Alert stakeholders on escalations
4. **Advanced Analytics**: ML-based anomaly detection
5. **Multi-tenancy**: Support for multiple organizations
6. **Export Functionality**: CSV/PDF report generation
7. **Mobile App**: React Native mobile client
8. **Audit Logs**: Complete audit trail of all actions

## License

MIT License - feel free to use this project for learning and development.


---

Made with ❤️ by Alok
