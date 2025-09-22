// Events Browse Page - Display all available events
import { useState, useEffect, useMemo } from 'react';
import Fuse from 'fuse.js';
import { eventAPI } from '../utils/api';
import '../styles/Events.css';

const EventsList = () => {
  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [trendingEvents, setTrendingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  useEffect(() => {
    fetchEvents();
    fetchTrendingEvents();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [searchQuery, filterType, filterStatus, events]);

  const fetchEvents = async () => {
    try {
      const response = await eventAPI.getAllEvents();
      setEvents(response.data || []);
      setLoading(false);
    } catch (err) {
      setError('Failed to load events. Please try again.');
      setLoading(false);
    }
  };

  const fetchTrendingEvents = async () => {
    try {
      const response = await eventAPI.getTrendingEvents();
      setTrendingEvents(response.data || []);
    } catch {
      // silently ignore
    }
  };

  // Fuse.js instance for fuzzy search
  const fuse = useMemo(() => new Fuse(events, {
    keys: [
      { name: 'name', weight: 0.5 },
      { name: 'description', weight: 0.3 },
      { name: 'tags', weight: 0.2 }
    ],
    threshold: 0.4,
    ignoreLocation: true,
    minMatchCharLength: 2
  }), [events]);

  const applyFilters = () => {
    let filtered;

    // Fuzzy search via fuse.js
    if (searchQuery.trim()) {
      filtered = fuse.search(searchQuery).map(result => result.item);
    } else {
      filtered = [...events];
    }

    // Type filter
    if (filterType !== 'All') {
      filtered = filtered.filter(event => event.eventType === filterType);
    }

    // Status filter
    if (filterStatus !== 'All') {
      filtered = filtered.filter(event => event.status === filterStatus);
    }

    setFilteredEvents(filtered);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return <div className="loading">Loading events...</div>;
  }

  return (
    <div className="container events-page">
      <h1 className="page-title">Browse Events</h1>
      <p className="page-subtitle">Discover and register for exciting events at Felicity!</p>

      {/* Trending Events Section */}
      {trendingEvents.length > 0 && (
        <div className="trending-section">
          <h2 className="trending-title">Trending (Last 24h)</h2>
          <div className="trending-scroll">
            {trendingEvents.map(event => (
              <div
                key={event._id}
                className="trending-card"
                onClick={() => window.location.href = `/event/${event._id}`}
              >
                <div className="trending-info">
                  <h4>{event.name}</h4>
                  <div className="trending-meta">
                    <span className={`badge badge-${event.status?.toLowerCase()}`}>{event.status}</span>
                    {event.isTeamBased && <span className="badge-team">Team</span>}
                  </div>
                  <p className="trending-date">{formatDate(event.startDate)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters Section */}
      <div className="filters-section card">
        <div className="filter-group">
          <input
            type="text"
            className="search-input"
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-row">
          <div className="filter-group">
            <label>Event Type:</label>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="All">All Types</option>
              <option value="Normal">Normal</option>
              <option value="Merchandise">Merchandise</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Status:</label>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="All">All Status</option>
              <option value="Published">Published</option>
              <option value="Ongoing">Ongoing</option>
            </select>
          </div>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Events Grid */}
      <div className="events-grid">
        {filteredEvents.length === 0 ? (
          <div className="no-events">
            <h3>No events found</h3>
            <p>Try adjusting your filters or check back later for new events!</p>
          </div>
        ) : (
          filteredEvents.map(event => (
            <div key={event._id} className="event-card">
              <div className="event-header">
                <h3>{event.name}</h3>
                <span className={`badge badge-${event.status?.toLowerCase()}`}>
                  {event.status}
                </span>
              </div>

              <div className="event-meta">
                <span className="event-type">
                  {event.eventType}
                </span>
                {event.isTeamBased && (
                  <span className="badge-team">Team Event</span>
                )}
                {event.eventType === 'Merchandise' && (
                  <span className="event-price">₹{event.price}</span>
                )}
              </div>

              <p className="event-description">
                {event.description?.substring(0, 120)}
                {event.description?.length > 120 && '...'}
              </p>

              <div className="event-details">
                <div className="detail-item">
                  <strong>Date:</strong> {event.startDate ? formatDate(event.startDate) : 'Invalid Date'}
                </div>
                {event.registrationDeadline && (
                  <div className="detail-item">
                    <strong>Deadline:</strong> {formatDate(event.registrationDeadline)}
                  </div>
                )}
                <div className="detail-item">
                  <strong>Limit:</strong> {event.registrationLimit || 'Unlimited'}
                </div>
              </div>

              <div className="event-actions">
                <button
                  className="btn-primary"
                  onClick={() => window.location.href = `/event/${event._id}`}
                >
                  View Details & Register
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default EventsList;
