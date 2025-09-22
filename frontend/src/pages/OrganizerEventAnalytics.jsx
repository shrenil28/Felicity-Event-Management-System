// Organizer Event Analytics Page
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { eventAPI } from '../utils/api';
import '../styles/OrganizerDashboard.css';

const OrganizerEventAnalytics = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAnalytics();
  }, [id]);

  const fetchAnalytics = async () => {
    try {
      const response = await eventAPI.getEventAnalytics(id);
      setData(response.data);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load analytics');
      setLoading(false);
    }
  };

  if (loading) return <div className="loading">Loading analytics...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;
  if (!data) return null;

  const { event, analytics } = data;

  return (
    <div className="container organizer-dashboard-page">
      <button className="btn-back" onClick={() => navigate('/organizer/dashboard')}>← Back to Dashboard</button>

      <h1>Analytics: {event.name}</h1>
      <p>Type: {event.type} | Status: {event.status}</p>

      <div className="stats-grid">
        <div className="stat-card card">
          <div className="stat-icon">📝</div>
          <div className="stat-value">{analytics.registrations.total}</div>
          <div className="stat-label">Total Registrations</div>
        </div>
        <div className="stat-card card">
          <div className="stat-icon">✅</div>
          <div className="stat-value">{analytics.registrations.confirmed}</div>
          <div className="stat-label">Confirmed</div>
        </div>
        <div className="stat-card card">
          <div className="stat-icon">❌</div>
          <div className="stat-value">{analytics.registrations.cancelled}</div>
          <div className="stat-label">Cancelled</div>
        </div>
        <div className="stat-card card">
          <div className="stat-icon">📅</div>
          <div className="stat-value">{analytics.registrations.recentWeek}</div>
          <div className="stat-label">Last 7 Days</div>
        </div>
      </div>

      <div className="analytics-section card">
        <h2>Revenue</h2>
        <div className="analytics-grid">
          <div className="analytics-item">
            <span className="analytics-label">Total Revenue</span>
            <span className="analytics-value">₹{analytics.revenue.total}</span>
          </div>
          <div className="analytics-item">
            <span className="analytics-label">Per Registration</span>
            <span className="analytics-value">₹{analytics.revenue.perRegistration}</span>
          </div>
        </div>
      </div>

      <div className="analytics-section card">
        <h2>Attendance</h2>
        <div className="analytics-grid">
          <div className="analytics-item">
            <span className="analytics-label">Attended</span>
            <span className="analytics-value">{analytics.attendance.attended} / {analytics.attendance.total}</span>
          </div>
          <div className="analytics-item">
            <span className="analytics-label">Rate</span>
            <span className="analytics-value">{analytics.attendance.rate}</span>
          </div>
        </div>
      </div>

      {analytics.teams && (
        <div className="analytics-section card">
          <h2>Teams</h2>
          <div className="analytics-grid">
            <div className="analytics-item">
              <span className="analytics-label">Total Teams</span>
              <span className="analytics-value">{analytics.teams.totalTeams}</span>
            </div>
            <div className="analytics-item">
              <span className="analytics-label">Complete Teams</span>
              <span className="analytics-value">{analytics.teams.completeTeams}</span>
            </div>
          </div>
          {analytics.teams.teams?.length > 0 && (
            <table className="teams-table" style={{ marginTop: '1rem', width: '100%' }}>
              <thead><tr><th>Team Name</th><th>Members</th></tr></thead>
              <tbody>
                {analytics.teams.teams.map((t, i) => (
                  <tr key={i}><td>{t.name}</td><td>{t.size}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="form-actions">
        <button className="btn-secondary" onClick={() => navigate(`/organizer/events/${id}/registrations`)}>
          View Registrations
        </button>
        <button className="btn-secondary" onClick={() => navigate(`/organizer/events/${id}/edit`)}>
          Edit Event
        </button>
      </div>
    </div>
  );
};

export default OrganizerEventAnalytics;
