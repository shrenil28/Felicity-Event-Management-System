// Admin Dashboard - System overview and statistics
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI } from '../utils/api';
import '../styles/AdminDashboard.css';

const AdminDashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await adminAPI.getDashboard();
      setDashboard(response.data);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
      setLoading(false);
    }
  };

  if (loading) return <div className="loading">Loading dashboard...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;

  const { users, events, registrations, passwordResets } = dashboard || {};

  return (
    <div className="container admin-dashboard-page">
      <h1>Admin Dashboard</h1>
      <p className="page-subtitle">System overview and management</p>

      {/* Users Stats */}
      <div className="section-header">
        <h2>Users</h2>
      </div>
      <div className="stats-grid">
        <div className="stat-card card">
          <div className="stat-value">{users?.total || 0}</div>
          <div className="stat-label">Total Users</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{users?.totalParticipants || 0}</div>
          <div className="stat-label">Participants</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{users?.totalOrganizers || 0}</div>
          <div className="stat-label">Organizers</div>
        </div>
        <div className="stat-card card active">
          <div className="stat-value">{users?.activeOrganizers || 0}</div>
          <div className="stat-label">Active Organizers</div>
        </div>
        <div className="stat-card card inactive">
          <div className="stat-value">{users?.inactiveOrganizers || 0}</div>
          <div className="stat-label">Inactive Organizers</div>
        </div>
      </div>

      {/* Events Stats */}
      <div className="section-header">
        <h2>Events</h2>
      </div>
      <div className="stats-grid">
        <div className="stat-card card">
          <div className="stat-value">{events?.total || 0}</div>
          <div className="stat-label">Total Events</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{events?.byStatus?.draft || 0}</div>
          <div className="stat-label">Drafts</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{events?.byStatus?.published || 0}</div>
          <div className="stat-label">Published</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{events?.byStatus?.ongoing || 0}</div>
          <div className="stat-label">Ongoing</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{events?.byStatus?.closed || 0}</div>
          <div className="stat-label">Closed</div>
        </div>
      </div>

      {/* Registrations Stats */}
      <div className="section-header">
        <h2>Registrations</h2>
      </div>
      <div className="stats-grid">
        <div className="stat-card card">
          <div className="stat-value">{registrations?.total || 0}</div>
          <div className="stat-label">Total</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{registrations?.byStatus?.confirmed || 0}</div>
          <div className="stat-label">Confirmed</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{registrations?.byStatus?.pending || 0}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-card card">
          <div className="stat-value">{registrations?.byStatus?.cancelled || 0}</div>
          <div className="stat-label">Cancelled</div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="section-header">
        <h2>Quick Actions</h2>
      </div>
      <div className="quick-actions">
        <button className="action-card card" onClick={() => navigate('/admin/organizers')}>
          <span className="action-icon">🏢</span>
          <span className="action-label">Manage Organizers</span>
          <span className="action-count">{users?.totalOrganizers || 0} organizers</span>
        </button>
        <button className="action-card card" onClick={() => navigate('/admin/password-resets')}>
          <span className="action-icon">🔑</span>
          <span className="action-label">Password Resets</span>
          <span className="action-count pending">{passwordResets?.pending || 0} pending</span>
        </button>
      </div>
    </div>
  );
};

export default AdminDashboard;
