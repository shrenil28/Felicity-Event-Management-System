// Organizer Registrations Page - View and manage registrations for an event
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { eventAPI } from '../utils/api';
import '../styles/OrganizerRegistrations.css';

// OrganizerRegistrations component - displays list of registrations for a specific event with filters and export functionality
const OrganizerRegistrations = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [eventName, setEventName] = useState('');
  const [registrations, setRegistrations] = useState([]);
  const [totalRegistrations, setTotalRegistrations] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [sortBy, setSortBy] = useState('date');

  useEffect(() => {
    fetchRegistrations();
  }, [id, statusFilter, teamFilter, sortBy]);

  const fetchRegistrations = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (teamFilter) params.teamName = teamFilter;
      if (sortBy) params.sortBy = sortBy;

      const response = await eventAPI.getEventRegistrations(id, params);
      setEventName(response.data.event || '');
      setRegistrations(response.data.registrations || []);
      setTotalRegistrations(response.data.totalRegistrations || 0);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load registrations');
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchRegistrations();
  };

  const handleExport = async () => {
    try {
      const response = await eventAPI.exportRegistrations(id);
      // Create download link for CSV blob
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${eventName || 'event'}_registrations.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to export registrations');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  if (loading) return <div className="loading">Loading registrations...</div>;

  return (
    <div className="container organizer-registrations-page">
      <button className="btn-back" onClick={() => navigate('/organizer/dashboard')}>← Back to Dashboard</button>

      <div className="reg-header">
        <div>
          <h1>Registrations: {eventName}</h1>
          <p className="total-count">Total: {totalRegistrations} registrations</p>
        </div>
        <button className="btn-primary" onClick={handleExport}>
          Export CSV
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Filters */}
      <div className="filters-bar card">
        <div className="search-group">
          <input
            type="text"
            placeholder="Search by name, email, or ticket..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button className="btn-secondary" onClick={handleSearch}>Search</button>
        </div>

        <div className="filter-controls">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Rejected">Rejected</option>
          </select>

          <input
            type="text"
            placeholder="Filter by team..."
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
          />

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="date">Sort by Date</option>
            <option value="name">Sort by Name</option>
          </select>
        </div>
      </div>

      {/* Registrations Table */}
      {registrations.length === 0 ? (
        <div className="no-registrations card">
          <h3>No registrations found</h3>
          <p>Adjust your filters or check back later.</p>
        </div>
      ) : (
        <div className="registrations-table-wrapper">
          <table className="registrations-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Contact</th>
                <th>Team</th>
                <th>Status</th>
                <th>Attended</th>
                <th>Registered On</th>
              </tr>
            </thead>
            <tbody>
              {registrations.map(reg => (
                <tr key={reg._id}>
                  <td className="ticket-cell">{reg.ticketID}</td>
                  <td>
                    {reg.participantID
                      ? `${reg.participantID.firstName || ''} ${reg.participantID.lastName || ''}`
                      : 'N/A'}
                  </td>
                  <td>{reg.participantID?.email || 'N/A'}</td>
                  <td>{reg.participantID?.contactNumber || 'N/A'}</td>
                  <td>{reg.teamName || '—'}</td>
                  <td>
                    <span className={`status-badge status-${reg.status?.toLowerCase()}`}>
                      {reg.status}
                    </span>
                  </td>
                  <td>{reg.attended ? '✅' : '—'}</td>
                  <td>{formatDate(reg.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default OrganizerRegistrations;
