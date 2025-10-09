// Admin Password Resets - View, approve, reject password reset requests
import { useState, useEffect } from 'react';
import { adminAPI } from '../utils/api';
import '../styles/AdminPasswordResets.css';

const AdminPasswordResets = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [statusFilter, setStatusFilter] = useState('');
  const [credentials, setCredentials] = useState(null);
  const [adminNotes, setAdminNotes] = useState({});

  useEffect(() => {
    fetchRequests();
  }, [statusFilter]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const response = await adminAPI.getPasswordResets(statusFilter || undefined);
      setRequests(response.data || []);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load password reset requests');
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    if (!window.confirm('Approve this password reset? A new temporary password will be generated.')) return;
    try {
      const response = await adminAPI.approvePasswordReset(id, adminNotes[id] || '');
      setCredentials(response.data.credentials);
      setMessage({ type: 'success', text: response.data.message });
      fetchRequests();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to approve' });
    }
  };

  const handleReject = async (id) => {
    if (!window.confirm('Reject this password reset request?')) return;
    try {
      const response = await adminAPI.rejectPasswordReset(id, adminNotes[id] || '');
      setMessage({ type: 'success', text: response.data.message });
      setCredentials(null);
      fetchRequests();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to reject' });
    }
  };

  const handleNoteChange = (id, value) => {
    setAdminNotes(prev => ({ ...prev, [id]: value }));
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const getStatusClass = (status) => {
    const map = { Pending: 'warning', Approved: 'success', Rejected: 'danger' };
    return map[status] || 'default';
  };

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div className="container admin-password-resets-page">
      <h1>Password Reset Requests</h1>

      {message.text && <div className={`message ${message.type}`}>{message.text}</div>}

      {/* Show new credentials */}
      {credentials && (
        <div className="credentials-card card">
          <h3>New Credentials Generated</h3>
          <div className="credential-item">
            <label>Email:</label>
            <span className="credential-value">{credentials.email}</span>
          </div>
          <div className="credential-item">
            <label>New Password:</label>
            <span className="credential-value">{credentials.newPassword}</span>
          </div>
          <p className="credential-warning">Share these credentials with the user securely.</p>
          <button className="btn-secondary" onClick={() => setCredentials(null)}>Dismiss</button>
        </div>
      )}

      {/* Filter */}
      <div className="filter-bar">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Requests</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      {error && <div className="error-message">{error}</div>}

      {requests.length === 0 ? (
        <div className="no-data card">
          <p>No password reset requests found.</p>
        </div>
      ) : (
        <div className="requests-list">
          {requests.map(req => (
            <div key={req._id} className="request-card card">
              <div className="request-header">
                <div className="request-user-info">
                  <h3>
                    {req.userID?.organizerName || 
                     (req.userID?.firstName ? `${req.userID.firstName} ${req.userID.lastName || ''}` : 'Unknown User')}
                  </h3>
                  {req.userID?.organizerName && (
                    <span className="club-name-tag">Club: {req.userID.organizerName}</span>
                  )}
                  <span className="user-email">{req.userID?.email || 'N/A'}</span>
                  <span className="role-tag">{req.userID?.role || 'N/A'}</span>
                </div>
                <span className={`status-badge status-${getStatusClass(req.status)}`}>
                  {req.status}
                </span>
              </div>

              <div className="request-body">
                <div className="request-detail">
                  <label>Reason:</label>
                  <p>{req.reason || 'No reason provided'}</p>
                </div>
                <div className="request-detail">
                  <label>Requested:</label>
                  <p>{formatDate(req.createdAt)}</p>
                </div>
                {req.processedAt && (
                  <div className="request-detail">
                    <label>Processed:</label>
                    <p>{formatDate(req.processedAt)}</p>
                  </div>
                )}
                {req.processedBy && (
                  <div className="request-detail">
                    <label>Processed By:</label>
                    <p>{req.processedBy.email}</p>
                  </div>
                )}
                {req.adminNote && (
                  <div className="request-detail">
                    <label>Admin Comment:</label>
                    <p>{req.adminNote}</p>
                  </div>
                )}
              </div>

              {req.status === 'Pending' && (
                <div className="request-actions">
                  <input
                    type="text"
                    placeholder="Admin note (optional)"
                    value={adminNotes[req._id] || ''}
                    onChange={(e) => handleNoteChange(req._id, e.target.value)}
                    className="admin-note-input"
                  />
                  <div className="action-buttons">
                    <button className="btn-primary btn-sm" onClick={() => handleApprove(req._id)}>
                      Approve
                    </button>
                    <button className="btn-danger btn-sm" onClick={() => handleReject(req._id)}>
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminPasswordResets;
