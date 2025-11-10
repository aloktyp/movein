import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { alertAPI } from '../services/api';
import './CreateAlert.css';

function CreateAlert() {
  const [formData, setFormData] = useState({
    sourceType: 'overspeed',
    severity: 'INFO',
    driverId: '',
    driverName: '',
    vehicleId: '',
    description: '',
    document_valid: false
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const alertData = {
        sourceType: formData.sourceType,
        severity: formData.severity,
        metadata: {
          driverId: formData.driverId,
          driverName: formData.driverName,
          vehicleId: formData.vehicleId,
          description: formData.description,
          document_valid: formData.document_valid
        }
      };

      const response = await alertAPI.createAlert(alertData);
      
      if (response.data.escalation.shouldEscalate) {
        toast.warning(`Alert created and escalated! ${response.data.escalation.reason}`);
      } else {
        toast.success('Alert created successfully!');
      }
      
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create alert');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <nav className="navbar">
        <div className="navbar-content">
          <h1>Create New Alert</h1>
          <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </button>
        </div>
      </nav>

      <div className="container">
        <div className="card create-alert-card">
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Source Type *</label>
                <select
                  name="sourceType"
                  value={formData.sourceType}
                  onChange={handleChange}
                  required
                >
                  <option value="overspeed">Overspeeding</option>
                  <option value="compliance">Compliance</option>
                  <option value="feedback_negative">Negative Feedback</option>
                  <option value="safety">Safety</option>
                </select>
              </div>

              <div className="form-group">
                <label>Severity *</label>
                <select
                  name="severity"
                  value={formData.severity}
                  onChange={handleChange}
                  required
                >
                  <option value="INFO">Info</option>
                  <option value="WARNING">Warning</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Driver ID *</label>
                <input
                  type="text"
                  name="driverId"
                  value={formData.driverId}
                  onChange={handleChange}
                  required
                  placeholder="e.g., DRV001"
                />
              </div>

              <div className="form-group">
                <label>Driver Name *</label>
                <input
                  type="text"
                  name="driverName"
                  value={formData.driverName}
                  onChange={handleChange}
                  required
                  placeholder="e.g., John Doe"
                />
              </div>
            </div>

            <div className="form-group">
              <label>Vehicle ID</label>
              <input
                type="text"
                name="vehicleId"
                value={formData.vehicleId}
                onChange={handleChange}
                placeholder="e.g., VEH001"
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows="4"
                placeholder="Provide additional details about the alert..."
              />
            </div>

            {formData.sourceType === 'compliance' && (
              <div className="form-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    name="document_valid"
                    checked={formData.document_valid}
                    onChange={handleChange}
                  />
                  Document Valid (for auto-close)
                </label>
              </div>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating...' : 'Create Alert'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigate('/dashboard')}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>

        <div className="card info-card">
          <h3>Alert Rules Information</h3>
          <ul>
            <li><strong>Overspeeding:</strong> Escalates to Critical after 3 occurrences within 60 minutes</li>
            <li><strong>Negative Feedback:</strong> Escalates after 2 occurrences within 24 hours</li>
            <li><strong>Compliance:</strong> Auto-closes if document is renewed</li>
            <li><strong>Safety:</strong> Escalates after 2 occurrences within 120 minutes</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default CreateAlert;
