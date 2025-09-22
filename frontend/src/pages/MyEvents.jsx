// My Events/Registrations Page
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { registrationAPI, chatAPI } from '../utils/api';
import { QRCodeSVG } from 'qrcode.react';
import '../styles/MyEvents.css';

const MyEvents = () => {
  const [registrations, setRegistrations] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [unreadCounts, setUnreadCounts] = useState({});
  const [expandedQR, setExpandedQR] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMyRegistrations();
  }, [activeFilter]);

  // Fetch unread chat counts for all teams
  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await chatAPI.getUnreadCounts();
        setUnreadCounts(res.data.unreadCounts || {});
      } catch {
        // silently ignore
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 15000);
    return () => clearInterval(interval);
  }, []);

  const fetchMyRegistrations = async () => {
    try {
      setLoading(true);
      const response = await registrationAPI.getMyRegistrations(activeFilter || undefined);
      setRegistrations(response.data.registrations || []);
      if (response.data.summary) {
        setSummary(response.data.summary);
      }
      setLoading(false);
    } catch (err) {
      setError('Failed to load your registrations. Please try again.');
      setLoading(false);
    }
  };

  const handleCancelRegistration = async (registrationId) => {
    if (!window.confirm('Are you sure you want to cancel this registration?')) {
      return;
    }

    try {
      await registrationAPI.cancelRegistration(registrationId);
      alert('Registration cancelled successfully');
      fetchMyRegistrations();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel registration');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'TBD';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadgeClass = (status) => {
    const statusMap = {
      'Confirmed': 'success',
      'Pending': 'warning',
      'Cancelled': 'danger',
      'Rejected': 'danger'
    };
    return statusMap[status] || 'default';
  };

  const filters = [
    { label: 'All', value: '' },
    { label: 'Upcoming', value: 'upcoming' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' },
    { label: 'Normal', value: 'normal' },
    { label: 'Merchandise', value: 'merchandise' }
  ];

  if (loading) {
    return <div className="loading">Loading your events...</div>;
  }

  return (
    <div className="container my-events-page">
      <h1 className="page-title">My Registered Events</h1>
      <p className="page-subtitle">View and manage your event registrations</p>

      {summary && !activeFilter && (
        <div className="summary-bar">
          <span className="summary-item">Total: {summary.upcoming + summary.completed + summary.cancelled || registrations.length}</span>
          <span className="summary-item">Upcoming: {summary.upcoming || 0}</span>
          <span className="summary-item">Completed: {summary.completed || 0}</span>
          <span className="summary-item">Cancelled: {summary.cancelled || 0}</span>
        </div>
      )}

      <div className="filter-tabs">
        {filters.map(f => (
          <button
            key={f.value}
            className={`filter-tab ${activeFilter === f.value ? 'active' : ''}`}
            onClick={() => setActiveFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <div className="error-message">{error}</div>}

      {registrations.length === 0 ? (
        <div className="no-registrations card">
          <h3>No registrations found</h3>
          <p>{activeFilter ? 'Try a different filter.' : 'Browse events and register to get started.'}</p>
          <button
            className="btn-primary"
            onClick={() => navigate('/')}
          >
            Browse Events
          </button>
        </div>
      ) : (
        <div className="registrations-list">
          {registrations.map(reg => (
            <div key={reg._id} className="registration-card card">
              <div className="reg-header">
                <div>
                  <h3>{reg.eventID?.name || 'Event'}</h3>
                  <span className={`status-badge status-${getStatusBadgeClass(reg.status)}`}>
                    {reg.status}
                  </span>
                </div>
                <div className="ticket-id">
                  Ticket: <strong>{reg.ticketID}</strong>
                  {reg.status === 'Confirmed' && (
                    <button
                      className="btn-show-qr"
                      onClick={() => setExpandedQR(expandedQR === reg._id ? null : reg._id)}
                      title="Show QR Code"
                    >
                      {expandedQR === reg._id ? '▲ Hide QR' : '▼ Show QR'}
                    </button>
                  )}
                </div>
              </div>

              {/* QR Code Section */}
              {expandedQR === reg._id && reg.status === 'Confirmed' && (
                <div className="ticket-qr-section">
                  <div className="qr-card">
                    <QRCodeSVG
                      value={JSON.stringify({
                        ticketID: reg.ticketID,
                        eventName: reg.eventID?.name,
                        registrationID: reg._id,
                        eventID: reg.eventID?._id
                      })}
                      size={180}
                      level="M"
                      includeMargin={true}
                    />
                    <p className="qr-ticket-label">{reg.ticketID}</p>
                    <p className="qr-hint">Scan this QR at the event venue for check-in</p>
                  </div>
                </div>
              )}

              <div className="reg-details">
                <div className="detail-row">
                  <span className="detail-label">Start Date:</span>
                  <span className="detail-value">{formatDate(reg.eventID?.startDate)}</span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Registered On:</span>
                  <span className="detail-value">{formatDate(reg.createdAt)}</span>
                </div>

                {reg.eventID?.registrationFee > 0 && (
                  <div className="detail-row">
                    <span className="detail-label">Registration Fee:</span>
                    <span className="detail-value price">₹{reg.eventID.registrationFee}</span>
                  </div>
                )}

                {reg.teamName && (
                  <div className="detail-row">
                    <span className="detail-label">Team Name:</span>
                    <span className="detail-value">{reg.teamName}</span>
                  </div>
                )}

                {reg.eventID?.eventType && (
                  <div className="detail-row">
                    <span className="detail-label">Event Type:</span>
                    <span className="detail-value">{reg.eventID.eventType}</span>
                  </div>
                )}
              </div>

              <div className="reg-actions">
                <button
                  className="btn-secondary"
                  onClick={() => navigate(`/event/${reg.eventID?._id}`)}
                >
                  View Event Details
                </button>

                {reg.teamID && (
                  <button
                    className="btn-secondary"
                    onClick={() => navigate(`/team/${reg.teamID}`)}
                  >
                    View Team
                  </button>
                )}

                {reg.teamID && (
                  <button
                    className="btn-chat-action"
                    onClick={() => navigate(`/team/${reg.teamID}/chat`)}
                  >
                    Team Chat
                    {unreadCounts[reg.teamID] > 0 && (
                      <span className="chat-unread-badge">
                        {unreadCounts[reg.teamID] > 99 ? '99+' : unreadCounts[reg.teamID]}
                      </span>
                    )}
                  </button>
                )}

                {(reg.status === 'Confirmed' || reg.status === 'Pending') && (
                  <button
                    className="btn-danger"
                    onClick={() => handleCancelRegistration(reg._id)}
                  >
                    Cancel Registration
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyEvents;
