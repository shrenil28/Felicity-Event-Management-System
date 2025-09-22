// Organizer Dashboard - Analytics and overview
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventAPI } from '../utils/api';
import '../styles/OrganizerDashboard.css';

const OrganizerDashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await eventAPI.getOrganizerDashboard();
      setDashboard(response.data);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'TBD';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  };

  if (loading) return <div className="loading">Loading dashboard...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;

  const { events, totalEvents, eventsByStatus, analytics } = dashboard || {};

  return (
    <div className="container organizer-dashboard-page">
      <div className="dashboard-header">
        <h1>Organizer Dashboard</h1>
        <button className="btn-primary" onClick={() => navigate('/organizer/create-event')}>
          + Create Event
        </button>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">📋</div>
          <div className="stat-value">{totalEvents || 0}</div>
          <div className="stat-label">Total Events</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">📝</div>
          <div className="stat-value">{eventsByStatus?.draft || 0}</div>
          <div className="stat-label">Drafts</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🟢</div>
          <div className="stat-value">{eventsByStatus?.published || 0}</div>
          <div className="stat-label">Published</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🔴</div>
          <div className="stat-value">{eventsByStatus?.closed || 0}</div>
          <div className="stat-label">Closed</div>
        </div>
      </div>

      {/* Analytics */}
      {analytics && (
        <div className="analytics-section card">
          <h2>Analytics (All Events)</h2>
          <div className="analytics-grid">
            <div className="analytics-item">
              <span className="analytics-label">Total Registrations</span>
              <span className="analytics-value">{analytics.totalRegistrations}</span>
            </div>
            <div className="analytics-item">
              <span className="analytics-label">Avg Registrations/Event</span>
              <span className="analytics-value">{analytics.averageRegistrationsPerEvent}</span>
            </div>
            <div className="analytics-item">
              <span className="analytics-label">Total Revenue</span>
              <span className="analytics-value">₹{analytics.totalRevenue}</span>
            </div>
            <div className="analytics-item">
              <span className="analytics-label">Attendance Rate</span>
              <span className="analytics-value">{analytics.attendanceRate}</span>
            </div>
          </div>
        </div>
      )}

      {/* Recent Events */}
      <div className="recent-events-section">
        <h2>Your Events</h2>
        {events && events.length > 0 ? (
          <div className="events-table">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Start Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map(event => (
                  <tr key={event._id}>
                    <td className="event-name-cell">{event.name}</td>
                    <td><span className="type-badge">{event.eventType}</span></td>
                    <td>
                      <span className={`status-badge status-${event.status?.toLowerCase()}`}>
                        {event.status}
                      </span>
                    </td>
                    <td>{formatDate(event.startDate)}</td>
                    <td className="actions-cell">
                      <button
                        className="btn-sm btn-primary"
                        onClick={() => navigate(`/event/${event._id}`)}
                      >
                        View
                      </button>
                      <button
                        className="btn-sm btn-secondary"
                        onClick={() => navigate(`/organizer/events/${event._id}/edit`)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn-sm btn-secondary"
                        onClick={() => navigate(`/organizer/events/${event._id}/registrations`)}
                      >
                        Registrations
                      </button>
                      <button
                        className="btn-sm btn-secondary"
                        onClick={() => navigate(`/organizer/events/${event._id}/analytics`)}
                      >
                        Analytics
                      </button>
                      {(event.status === 'Published' || event.status === 'Ongoing' || event.status === 'Closed') && (
                        <>
                          <button
                            className="btn-sm btn-primary"
                            onClick={() => navigate(`/organizer/events/${event._id}/scanner`)}
                          >
                            Scan
                          </button>
                          <button
                            className="btn-sm btn-secondary"
                            onClick={() => navigate(`/organizer/events/${event._id}/attendance`)}
                          >
                            Attendance
                          </button>
                          <button
                            className="btn-sm btn-secondary"
                            onClick={() => navigate(`/organizer/events/${event._id}/feedback`)}
                          >
                            Feedback
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="no-events card">
            <p>No events yet. Create your first event!</p>
            <button className="btn-primary" onClick={() => navigate('/organizer/create-event')}>
              Create Event
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrganizerDashboard;
