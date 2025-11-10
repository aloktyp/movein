import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { dashboardAPI } from '../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import './Dashboard.css';

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [topOffenders, setTopOffenders] = useState([]);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [autoClosedAlerts, setAutoClosedAlerts] = useState([]);
  const [trends, setTrends] = useState([]);
  const [rules, setRules] = useState({});
  const [ruleStats, setRuleStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [autoClosedFilter, setAutoClosedFilter] = useState(24); // 24 hours or 168 hours (7 days)
  const [trendPeriod, setTrendPeriod] = useState(7); // 7 or 30 days
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, [autoClosedFilter, trendPeriod]);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, offendersRes, alertsRes, autoClosedRes, trendsRes, rulesRes, ruleStatsRes] = await Promise.all([
        dashboardAPI.getStats(),
        dashboardAPI.getTopOffenders(5),
        dashboardAPI.getRecentAlerts(10),
        dashboardAPI.getAutoClosedAlerts(autoClosedFilter),
        dashboardAPI.getTrends(trendPeriod),
        dashboardAPI.getRules(),
        dashboardAPI.getRuleStats()
      ]);

      setStats(statsRes.data.stats);
      setTopOffenders(offendersRes.data.offenders);
      setRecentAlerts(alertsRes.data.alerts);
      setAutoClosedAlerts(autoClosedRes.data.alerts);
      setTrends(trendsRes.data.trends);
      setRules(rulesRes.data.rules);
      setRuleStats(ruleStatsRes.data.ruleStats);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch dashboard data');
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  if (loading) {
    return <div className="loading">Loading dashboard...</div>;
  }

  return (
    <div>
      <nav className="navbar">
        <div className="navbar-content">
          <h1>Alert Management Dashboard</h1>
          <div className="navbar-actions">
            <button className="btn btn-info" onClick={() => navigate('/admin/config')}>
              ⚙️ Admin Config
            </button>
            <button className="btn btn-primary" onClick={() => navigate('/create-alert')}>
              Create Alert
            </button>
            <button className="btn btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="container">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total Alerts</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-card">
            <div className="stat-value severity-critical">{stats.bySeverity.CRITICAL}</div>
            <div className="stat-label">Critical</div>
          </div>
          <div className="stat-card">
            <div className="stat-value severity-warning">{stats.bySeverity.WARNING}</div>
            <div className="stat-label">Warning</div>
          </div>
          <div className="stat-card">
            <div className="stat-value severity-info">{stats.bySeverity.INFO}</div>
            <div className="stat-label">Info</div>
          </div>
          <div className="stat-card">
            <div className="stat-value status-open">{stats.byStatus.OPEN}</div>
            <div className="stat-label">Open</div>
          </div>
          <div className="stat-card">
            <div className="stat-value status-escalated">{stats.byStatus.ESCALATED}</div>
            <div className="stat-label">Escalated</div>
          </div>
        </div>

        <div className="card">
          <div className="card-header-with-filter">
            <div>
              <h2>Alert Trends Over Time</h2>
              <p className="card-subtitle">Visualize impact of rule tuning and operational changes</p>
            </div>
            <div className="filter-buttons">
              <button
                className={`filter-btn ${trendPeriod === 7 ? 'active' : ''}`}
                onClick={() => setTrendPeriod(7)}
              >
                Last 7 Days
              </button>
              <button
                className={`filter-btn ${trendPeriod === 14 ? 'active' : ''}`}
                onClick={() => setTrendPeriod(14)}
              >
                Last 14 Days
              </button>
              <button
                className={`filter-btn ${trendPeriod === 30 ? 'active' : ''}`}
                onClick={() => setTrendPeriod(30)}
              >
                Last 30 Days
              </button>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={trends} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 12 }}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#fff', 
                  border: '1px solid #ccc',
                  borderRadius: '4px',
                  padding: '10px'
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: '20px' }}
                iconType="line"
              />
              <Line 
                type="monotone" 
                dataKey="total" 
                stroke="#3498db" 
                strokeWidth={2}
                name="Total Alerts" 
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="escalated" 
                stroke="#e74c3c" 
                strokeWidth={2}
                name="Escalated" 
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="autoClosed" 
                stroke="#95a5a6" 
                strokeWidth={2}
                name="Auto-Closed" 
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="resolved" 
                stroke="#27ae60" 
                strokeWidth={2}
                name="Manually Resolved" 
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
          
          <div className="trend-summary">
            <h3>Trend Insights</h3>
            <div className="insight-grid">
              <div className="insight-item">
                <div className="insight-label">Total Alerts ({trendPeriod} days)</div>
                <div className="insight-value">{trends.reduce((sum, t) => sum + t.total, 0)}</div>
              </div>
              <div className="insight-item">
                <div className="insight-label">Total Escalations</div>
                <div className="insight-value">{trends.reduce((sum, t) => sum + t.escalated, 0)}</div>
              </div>
              <div className="insight-item">
                <div className="insight-label">Total Auto-Closed</div>
                <div className="insight-value">{trends.reduce((sum, t) => sum + t.autoClosed, 0)}</div>
              </div>
              <div className="insight-item">
                <div className="insight-label">Escalation Rate</div>
                <div className="insight-value">
                  {trends.reduce((sum, t) => sum + t.total, 0) > 0 
                    ? ((trends.reduce((sum, t) => sum + t.escalated, 0) / trends.reduce((sum, t) => sum + t.total, 0)) * 100).toFixed(1)
                    : 0}%
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Top 5 Offenders</h2>
          {topOffenders.length === 0 ? (
            <p>No offenders found</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Open Alerts</th>
                  <th>Critical</th>
                  <th>Recent Alerts</th>
                </tr>
              </thead>
              <tbody>
                {topOffenders.map((offender) => (
                  <tr key={offender.driverId}>
                    <td>
                      <strong>{offender.driverName}</strong>
                      <br />
                      <small>ID: {offender.driverId}</small>
                    </td>
                    <td>{offender.openAlertCount}</td>
                    <td>
                      <span className="badge badge-critical">{offender.criticalCount}</span>
                    </td>
                    <td>
                      {offender.alerts.slice(0, 3).map((alert) => (
                        <span
                          key={alert.alertId}
                          className="badge badge-info"
                          style={{ marginRight: '0.5rem', cursor: 'pointer' }}
                          onClick={() => navigate(`/alert/${alert.alertId}`)}
                        >
                          {alert.sourceType}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2>Recent Alerts</h2>
          {recentAlerts.length === 0 ? (
            <p>No recent alerts</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Alert ID</th>
                  <th>Source Type</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentAlerts.map((alert) => (
                  <tr key={alert.alertId}>
                    <td><small>{alert.alertId.substring(0, 8)}</small></td>
                    <td>{alert.sourceType}</td>
                    <td>
                      <span className={`badge badge-${alert.severity.toLowerCase()}`}>
                        {alert.severity}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${alert.status.toLowerCase().replace('_', '-')}`}>
                        {alert.status}
                      </span>
                    </td>
                    <td>{new Date(alert.timestamp).toLocaleString()}</td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={() => navigate(`/alert/${alert.alertId}`)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-header-with-filter">
            <h2>Auto-Closed Alerts Transparency</h2>
            <div className="filter-buttons">
              <button
                className={`filter-btn ${autoClosedFilter === 24 ? 'active' : ''}`}
                onClick={() => setAutoClosedFilter(24)}
              >
                Last 24 Hours
              </button>
              <button
                className={`filter-btn ${autoClosedFilter === 168 ? 'active' : ''}`}
                onClick={() => setAutoClosedFilter(168)}
              >
                Last 7 Days
              </button>
            </div>
          </div>
          {autoClosedAlerts.length === 0 ? (
            <p>No auto-closed alerts in the selected time period</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Alert ID</th>
                  <th>Driver</th>
                  <th>Source Type</th>
                  <th>Closed At</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {autoClosedAlerts.map((alert) => (
                  <tr key={alert.alertId}>
                    <td>
                      <small 
                        style={{ cursor: 'pointer', color: '#3498db' }}
                        onClick={() => navigate(`/alert/${alert.alertId}`)}
                      >
                        {alert.alertId.substring(0, 8)}
                      </small>
                    </td>
                    <td>
                      <strong>{alert.metadata.driverName || 'N/A'}</strong>
                      <br />
                      <small>{alert.metadata.driverId || 'N/A'}</small>
                    </td>
                    <td>
                      <span className={`badge badge-${alert.sourceType}`}>
                        {alert.sourceType}
                      </span>
                    </td>
                    <td>{new Date(alert.closedAt).toLocaleString()}</td>
                    <td>
                      <small className="auto-close-reason">
                        {alert.stateHistory[alert.stateHistory.length - 1]?.reason || 'N/A'}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2>Configuration Overview - Active Rules & Escalation Drivers</h2>
          <p className="card-subtitle">Monitor which rules are triggering escalations and their effectiveness (Auto-refreshes on page reload)</p>
          
          <div className="rules-grid">
            {Object.entries(rules).map(([key, rule]) => {
              const ruleStat = ruleStats[key] || { total: 0, open: 0, escalated: 0, escalationRate: 0 };
              const isActive = ruleStat.escalated > 0;
              
              return (
                <div key={key} className={`rule-card ${isActive ? 'rule-active' : ''}`}>
                  <div className="rule-header">
                    <h3>{key.replace('_', ' ')}</h3>
                    {isActive && <span className="rule-status-badge">🔴 Active</span>}
                  </div>
                  
                  <div className="rule-stats">
                    <h4>Statistics</h4>
                    <div className="stats-row">
                      <div className="stat-item">
                        <div className="stat-number">{ruleStat.total}</div>
                        <div className="stat-label-small">Total Alerts</div>
                      </div>
                      <div className="stat-item">
                        <div className="stat-number">{ruleStat.open}</div>
                        <div className="stat-label-small">Open</div>
                      </div>
                      <div className="stat-item">
                        <div className="stat-number">{ruleStat.escalated}</div>
                        <div className="stat-label-small">Escalated</div>
                      </div>
                      <div className="stat-item">
                        <div className="stat-number">{ruleStat.escalationRate}%</div>
                        <div className="stat-label-small">Escalation Rate</div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="rule-config">
                    <h4>Configuration</h4>
                    <ul>
                      {rule.escalate_if_count && (
                        <li>
                          <strong>Escalation:</strong> {rule.escalate_if_count} occurrences
                        </li>
                      )}
                      {rule.window_mins && (
                        <li>
                          <strong>Time Window:</strong> {rule.window_mins} min ({(rule.window_mins / 60).toFixed(1)}h)
                        </li>
                      )}
                      {rule.auto_close_if && (
                        <li>
                          <strong>Auto-Close If:</strong> {rule.auto_close_if}
                        </li>
                      )}
                      {rule.auto_close_after_mins && (
                        <li>
                          <strong>Auto-Close After:</strong> {rule.auto_close_after_mins} min ({(rule.auto_close_after_mins / 1440).toFixed(1)}d)
                        </li>
                      )}
                    </ul>
                  </div>
                  
                  {rule.escalate_if_count && (
                    <div className="rule-impact">
                      <h4>Impact</h4>
                      <div className="impact-note">
                        Triggers when {rule.escalate_if_count} {key.replace('_', ' ')} alerts occur within {rule.window_mins} minutes
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          
          <div className="config-summary">
            <h3>Configuration Summary</h3>
            <div className="summary-grid">
              <div className="summary-item">
                <div className="summary-value">{Object.keys(rules).length}</div>
                <div className="summary-label">Total Rules</div>
              </div>
              <div className="summary-item">
                <div className="summary-value">{Object.values(rules).filter(r => r.escalate_if_count).length}</div>
                <div className="summary-label">Escalation Rules</div>
              </div>
              <div className="summary-item">
                <div className="summary-value">{Object.values(rules).filter(r => r.auto_close_if || r.auto_close_after_mins).length}</div>
                <div className="summary-label">Auto-Close Rules</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
