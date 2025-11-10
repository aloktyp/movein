import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { dashboardAPI } from '../services/api';
import './AdminConfig.css';

function AdminConfig() {
  const [rules, setRules] = useState({});
  const [ruleStats, setRuleStats] = useState({});
  const [jobStats, setJobStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchConfigData();
    const interval = setInterval(fetchConfigData, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchConfigData = async () => {
    try {
      const [rulesRes, ruleStatsRes, jobStatsRes] = await Promise.all([
        dashboardAPI.getRules(),
        dashboardAPI.getRuleStats(),
        dashboardAPI.getJobStats()
      ]);

      setRules(rulesRes.data.rules);
      setRuleStats(ruleStatsRes.data);
      setJobStats(jobStatsRes.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch configuration data');
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading configuration...</div>;
  }

  const totalRules = Object.keys(rules).length;
  const activeRules = Object.values(ruleStats.ruleStats || {}).filter(s => s.escalated > 0).length;
  const totalAlerts = ruleStats.summary?.totalAlerts || 0;
  const totalEscalations = ruleStats.summary?.totalEscalations || 0;
  const overallEscalationRate = totalAlerts > 0 ? ((totalEscalations / totalAlerts) * 100).toFixed(1) : 0;

  return (
    <div>
      <nav className="navbar">
        <div className="navbar-content">
          <h1>⚙️ Admin Configuration</h1>
          <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </button>
        </div>
      </nav>

      <div className="container">
        {/* System Overview */}
        <div className="admin-header">
          <h2>System Configuration Overview</h2>
          <p className="subtitle">Monitor active rules, thresholds, and escalation drivers</p>
        </div>

        {/* Key Metrics */}
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-icon">📋</div>
            <div className="metric-content">
              <div className="metric-value">{totalRules}</div>
              <div className="metric-label">Total Rules</div>
            </div>
          </div>
          <div className="metric-card active">
            <div className="metric-icon">🔴</div>
            <div className="metric-content">
              <div className="metric-value">{activeRules}</div>
              <div className="metric-label">Active Rules</div>
              <div className="metric-note">Currently driving escalations</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon">📊</div>
            <div className="metric-content">
              <div className="metric-value">{totalAlerts}</div>
              <div className="metric-label">Total Alerts</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon">⚠️</div>
            <div className="metric-content">
              <div className="metric-value">{totalEscalations}</div>
              <div className="metric-label">Total Escalations</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon">📈</div>
            <div className="metric-content">
              <div className="metric-value">{overallEscalationRate}%</div>
              <div className="metric-label">Escalation Rate</div>
            </div>
          </div>
        </div>

        {/* Background Jobs Status */}
        <div className="card">
          <h2>🤖 Background Jobs Status</h2>
          <p className="card-subtitle">Automated processes running continuously</p>
          
          <div className="jobs-grid">
            <div className="job-card">
              <div className="job-header">
                <h3>Escalation Job</h3>
                <span className={`job-status ${jobStats?.escalationJob?.isRunning ? 'running' : 'idle'}`}>
                  {jobStats?.escalationJob?.isRunning ? '🟢 Running' : '⚪ Idle'}
                </span>
              </div>
              <div className="job-stats">
                <div className="job-stat">
                  <span className="job-stat-label">Total Runs:</span>
                  <span className="job-stat-value">{jobStats?.escalationJob?.totalRuns || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Alerts Checked:</span>
                  <span className="job-stat-value">{jobStats?.escalationJob?.alertsChecked || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Alerts Escalated:</span>
                  <span className="job-stat-value">{jobStats?.escalationJob?.alertsEscalated || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Errors:</span>
                  <span className="job-stat-value">{jobStats?.escalationJob?.errors || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Last Run:</span>
                  <span className="job-stat-value">
                    {jobStats?.escalationJob?.lastRun 
                      ? new Date(jobStats.escalationJob.lastRun).toLocaleString()
                      : 'Never'}
                  </span>
                </div>
              </div>
              <div className="job-info">
                <strong>Frequency:</strong> Every 1 minute<br />
                <strong>Purpose:</strong> Automatically escalates alerts based on rule thresholds
              </div>
            </div>

            <div className="job-card">
              <div className="job-header">
                <h3>Auto-Close Job</h3>
                <span className={`job-status ${jobStats?.autoCloseJob?.isRunning ? 'running' : 'idle'}`}>
                  {jobStats?.autoCloseJob?.isRunning ? '🟢 Running' : '⚪ Idle'}
                </span>
              </div>
              <div className="job-stats">
                <div className="job-stat">
                  <span className="job-stat-label">Total Runs:</span>
                  <span className="job-stat-value">{jobStats?.autoCloseJob?.totalRuns || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Alerts Closed:</span>
                  <span className="job-stat-value">{jobStats?.autoCloseJob?.alertsClosed || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Errors:</span>
                  <span className="job-stat-value">{jobStats?.autoCloseJob?.errors || 0}</span>
                </div>
                <div className="job-stat">
                  <span className="job-stat-label">Last Run:</span>
                  <span className="job-stat-value">
                    {jobStats?.autoCloseJob?.lastRun 
                      ? new Date(jobStats.autoCloseJob.lastRun).toLocaleString()
                      : 'Never'}
                  </span>
                </div>
              </div>
              <div className="job-info">
                <strong>Frequency:</strong> Every 5 minutes<br />
                <strong>Purpose:</strong> Automatically closes alerts based on time or conditions
              </div>
            </div>
          </div>
        </div>

        {/* Active Rules Configuration */}
        <div className="card">
          <h2>📜 Active Rules & Thresholds</h2>
          <p className="card-subtitle">Current rule configuration driving escalations and auto-closures</p>
          
          <div className="rules-table-container">
            <table className="rules-table">
              <thead>
                <tr>
                  <th>Rule Type</th>
                  <th>Status</th>
                  <th>Escalation Threshold</th>
                  <th>Time Window</th>
                  <th>Auto-Close</th>
                  <th>Statistics</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(rules).map(([ruleType, ruleConfig]) => {
                  const stats = ruleStats.ruleStats?.[ruleType] || { total: 0, open: 0, escalated: 0, escalationRate: 0 };
                  const isActive = stats.escalated > 0;
                  
                  return (
                    <tr key={ruleType} className={isActive ? 'active-rule' : ''}>
                      <td>
                        <div className="rule-type">
                          <strong>{ruleType.replace('_', ' ').toUpperCase()}</strong>
                          {isActive && <span className="active-badge">🔴 Active</span>}
                        </div>
                      </td>
                      <td>
                        <span className={`status-indicator ${isActive ? 'active' : 'inactive'}`}>
                          {isActive ? 'Driving Escalations' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        {ruleConfig.escalate_if_count ? (
                          <div className="threshold-info">
                            <strong>{ruleConfig.escalate_if_count}</strong> alerts
                          </div>
                        ) : (
                          <span className="not-configured">Not configured</span>
                        )}
                      </td>
                      <td>
                        {ruleConfig.window_mins ? (
                          <div className="window-info">
                            <strong>{ruleConfig.window_mins}</strong> minutes
                            <br />
                            <small>({(ruleConfig.window_mins / 60).toFixed(1)} hours)</small>
                          </div>
                        ) : (
                          <span className="not-configured">N/A</span>
                        )}
                      </td>
                      <td>
                        {ruleConfig.auto_close_if && (
                          <div className="autoclose-info">
                            <strong>Condition:</strong> {ruleConfig.auto_close_if}
                          </div>
                        )}
                        {ruleConfig.auto_close_after_mins && (
                          <div className="autoclose-info">
                            <strong>Time:</strong> {ruleConfig.auto_close_after_mins} min
                            <br />
                            <small>({(ruleConfig.auto_close_after_mins / 1440).toFixed(1)} days)</small>
                          </div>
                        )}
                        {!ruleConfig.auto_close_if && !ruleConfig.auto_close_after_mins && (
                          <span className="not-configured">Not configured</span>
                        )}
                      </td>
                      <td>
                        <div className="stats-mini">
                          <div className="stat-mini">
                            <span className="stat-mini-label">Total:</span>
                            <span className="stat-mini-value">{stats.total}</span>
                          </div>
                          <div className="stat-mini">
                            <span className="stat-mini-label">Open:</span>
                            <span className="stat-mini-value">{stats.open}</span>
                          </div>
                          <div className="stat-mini">
                            <span className="stat-mini-label">Escalated:</span>
                            <span className="stat-mini-value escalated">{stats.escalated}</span>
                          </div>
                          <div className="stat-mini">
                            <span className="stat-mini-label">Rate:</span>
                            <span className="stat-mini-value">{stats.escalationRate}%</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Rule Details Cards */}
        <div className="card">
          <h2>🔍 Detailed Rule Analysis</h2>
          <p className="card-subtitle">In-depth view of each rule's configuration and performance</p>
          
          <div className="rule-details-grid">
            {Object.entries(rules).map(([ruleType, ruleConfig]) => {
              const stats = ruleStats.ruleStats?.[ruleType] || { total: 0, open: 0, escalated: 0, escalationRate: 0 };
              const isActive = stats.escalated > 0;
              
              return (
                <div key={ruleType} className={`rule-detail-card ${isActive ? 'active' : ''}`}>
                  <div className="rule-detail-header">
                    <h3>{ruleType.replace('_', ' ').toUpperCase()}</h3>
                    {isActive && <span className="active-indicator">🔴 Active</span>}
                  </div>
                  
                  <div className="rule-detail-section">
                    <h4>Configuration</h4>
                    <div className="config-items">
                      {ruleConfig.escalate_if_count && (
                        <div className="config-item">
                          <span className="config-label">Escalation Threshold:</span>
                          <span className="config-value">{ruleConfig.escalate_if_count} alerts</span>
                        </div>
                      )}
                      {ruleConfig.window_mins && (
                        <div className="config-item">
                          <span className="config-label">Time Window:</span>
                          <span className="config-value">
                            {ruleConfig.window_mins} min ({(ruleConfig.window_mins / 60).toFixed(1)}h)
                          </span>
                        </div>
                      )}
                      {ruleConfig.auto_close_if && (
                        <div className="config-item">
                          <span className="config-label">Auto-Close Condition:</span>
                          <span className="config-value">{ruleConfig.auto_close_if}</span>
                        </div>
                      )}
                      {ruleConfig.auto_close_after_mins && (
                        <div className="config-item">
                          <span className="config-label">Auto-Close Time:</span>
                          <span className="config-value">
                            {ruleConfig.auto_close_after_mins} min ({(ruleConfig.auto_close_after_mins / 1440).toFixed(1)}d)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="rule-detail-section">
                    <h4>Performance Metrics</h4>
                    <div className="performance-grid">
                      <div className="performance-item">
                        <div className="performance-value">{stats.total}</div>
                        <div className="performance-label">Total Alerts</div>
                      </div>
                      <div className="performance-item">
                        <div className="performance-value">{stats.open}</div>
                        <div className="performance-label">Currently Open</div>
                      </div>
                      <div className="performance-item">
                        <div className="performance-value escalated">{stats.escalated}</div>
                        <div className="performance-label">Escalated</div>
                      </div>
                      <div className="performance-item">
                        <div className="performance-value">{stats.escalationRate}%</div>
                        <div className="performance-label">Escalation Rate</div>
                      </div>
                    </div>
                  </div>
                  
                  {ruleConfig.escalate_if_count && (
                    <div className="rule-detail-section">
                      <h4>Escalation Logic</h4>
                      <div className="logic-explanation">
                        Triggers when <strong>{ruleConfig.escalate_if_count}</strong> {ruleType.replace('_', ' ')} 
                        alerts occur within <strong>{ruleConfig.window_mins}</strong> minutes for the same driver.
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* System Information */}
        <div className="card info-card">
          <h2>ℹ️ System Information</h2>
          <div className="system-info">
            <div className="info-item">
              <strong>Configuration File:</strong> backend/src/config/rules.json
            </div>
            <div className="info-item">
              <strong>Hot-Reload:</strong> ✅ Enabled (changes apply automatically)
            </div>
            <div className="info-item">
              <strong>Idempotency:</strong> ✅ Enabled (safe to re-run jobs)
            </div>
            <div className="info-item">
              <strong>Loop Prevention:</strong> ✅ Enabled (escalation triggers once per condition)
            </div>
            <div className="info-item">
              <strong>Auto-Refresh:</strong> Every 30 seconds
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminConfig;
