import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { alertAPI } from '../services/api';
import DocumentUpload from '../components/DocumentUpload';
import './AlertDetails.css';

function AlertDetails() {
  const { alertId } = useParams();
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(false);
  const [resolveReason, setResolveReason] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchAlertDetails();
  }, [alertId]);

  const fetchAlertDetails = async () => {
    try {
      const response = await alertAPI.getAlert(alertId);
      setAlert(response.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch alert details');
      setLoading(false);
    }
  };

  const handleResolve = async () => {
    if (!resolveReason.trim()) {
      toast.error('Please provide a reason for resolution');
      return;
    }

    setResolving(true);
    try {
      await alertAPI.resolveAlert(alertId, resolveReason);
      toast.success('Alert resolved successfully');
      fetchAlertDetails();
      setResolveReason('');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to resolve alert');
    } finally {
      setResolving(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading alert details...</div>;
  }

  if (!alert) {
    return <div className="error">Alert not found</div>;
  }

  return (
    <div>
      <nav className="navbar">
        <div className="navbar-content">
          <h1>Alert Details</h1>
          <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </button>
        </div>
      </nav>

      <div className="container">
        <div className="alert-details-grid">
          <div className="card">
            <h2>Alert Information</h2>
            <div className="detail-row">
              <span className="detail-label">Alert ID:</span>
              <span className="detail-value">{alert.alertId}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Source Type:</span>
              <span className="detail-value">{alert.sourceType}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Severity:</span>
              <span className={`badge badge-${alert.severity.toLowerCase()}`}>
                {alert.severity}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Status:</span>
              <span className={`badge badge-${alert.status.toLowerCase().replace('_', '-')}`}>
                {alert.status}
              </span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Created:</span>
              <span className="detail-value">{new Date(alert.timestamp).toLocaleString()}</span>
            </div>
            {alert.escalatedAt && (
              <div className="detail-row">
                <span className="detail-label">Escalated:</span>
                <span className="detail-value">{new Date(alert.escalatedAt).toLocaleString()}</span>
              </div>
            )}
            {alert.closedAt && (
              <div className="detail-row">
                <span className="detail-label">Closed:</span>
                <span className="detail-value">{new Date(alert.closedAt).toLocaleString()}</span>
              </div>
            )}
            {alert.resolvedAt && (
              <div className="detail-row">
                <span className="detail-label">Resolved:</span>
                <span className="detail-value">{new Date(alert.resolvedAt).toLocaleString()}</span>
              </div>
            )}
          </div>

          <div className="card">
            <h2>Associated Metadata</h2>
            <div className="metadata-grid">
              {Object.entries(alert.metadata).map(([key, value]) => (
                <div key={key} className="metadata-item">
                  <div className="metadata-label">{key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</div>
                  <div className="metadata-value">
                    {typeof value === 'boolean' ? (value ? '✓ Yes' : '✗ No') : String(value)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <h2>State Transition History</h2>
          <p className="card-subtitle">Complete audit trail of all status changes</p>
          <div className="timeline">
            {alert.stateHistory.map((state, index) => (
              <div key={index} className="timeline-item">
                <div className={`timeline-marker ${state.status.toLowerCase().replace('_', '-')}`}></div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <span className={`badge badge-${state.status.toLowerCase().replace('_', '-')}`}>
                      {state.status}
                    </span>
                    <span className="timeline-time">
                      {new Date(state.timestamp).toLocaleString()}
                    </span>
                  </div>
                  {state.reason && (
                    <div className="timeline-reason">
                      <strong>Reason:</strong> {state.reason}
                    </div>
                  )}
                  {index < alert.stateHistory.length - 1 && (
                    <div className="timeline-arrow">↓</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {alert.escalationConditionId && (
          <div className="card info-card">
            <h2>🔍 Escalation Details</h2>
            <div className="detail-row">
              <span className="detail-label">Condition ID:</span>
              <span className="detail-value"><code>{alert.escalationConditionId}</code></span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Rule Triggered:</span>
              <span className="detail-value">
                {alert.stateHistory.find(s => s.status === 'ESCALATED')?.reason || 'N/A'}
              </span>
            </div>
            <p className="info-note">
              This alert was escalated as part of a group of related alerts that met the escalation threshold.
              All alerts with the same condition ID were escalated together to prevent loops.
            </p>
          </div>
        )}

        {alert.sourceType === 'compliance' && alert.status !== 'RESOLVED' && alert.status !== 'AUTO-CLOSED' && !alert.metadata.document_valid && (
          <div className="card">
            <h2>📄 Upload Compliance Document</h2>
            <p className="upload-info">
              Upload the renewed document to automatically resolve this compliance alert.
              Accepted formats: PDF, DOC, DOCX, JPG, PNG (Max 5MB)
            </p>
            <DocumentUpload alertId={alertId} onUploadSuccess={fetchAlertDetails} />
          </div>
        )}

        {alert.status !== 'RESOLVED' && alert.status !== 'AUTO-CLOSED' && (
          <div className="card">
            <h2>Manual Resolution</h2>
            <div className="resolve-form">
              <textarea
                value={resolveReason}
                onChange={(e) => setResolveReason(e.target.value)}
                placeholder="Enter reason for resolution..."
                rows="4"
              />
              <button
                className="btn btn-primary"
                onClick={handleResolve}
                disabled={resolving}
              >
                {resolving ? 'Resolving...' : 'Resolve Alert'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AlertDetails;
