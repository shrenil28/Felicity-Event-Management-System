// Organizer Detail Page - View organizer info and their events
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { organizerAPI, eventAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import '../styles/OrganizerDetail.css';

const OrganizerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [organizer, setOrganizer] = useState(null);
  const [eventsData, setEventsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);

  useEffect(() => {
    fetchOrganizerDetails();
  }, [id]);

  const fetchOrganizerDetails = async () => {
    try {
      const [orgRes, eventsRes] = await Promise.all([
        organizerAPI.getOrganizerById(id),
        eventAPI.getOrganizerPublicEvents(id)
      ]);

      setOrganizer(orgRes.data.organizer);
      setFollowerCount(orgRes.data.followerCount || 0);
      setIsFollowing(orgRes.data.isFollowing || false);
      setEventsData(eventsRes.data);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load organizer');
      setLoading(false);
    }
  };

  const handleFollow = async () => {
    try {
      await organizerAPI.followOrganizer(id);
      setIsFollowing(true);
      setFollowerCount(prev => prev + 1);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to follow');
    }
  };

  const handleUnfollow = async () => {
    try {
      await organizerAPI.unfollowOrganizer(id);
      setIsFollowing(false);
      setFollowerCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to unfollow');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'TBD';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  };

  if (loading) return <div className="loading">Loading organizer...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;
  if (!organizer) return <div className="container">Organizer not found</div>;

  return (
    <div className="container organizer-detail-page">
      <button className="btn-back" onClick={() => navigate(-1)}>← Back</button>

      <div className="organizer-profile card">
        <div className="organizer-profile-header">
          <div className="organizer-avatar">
            {(organizer.organizerName || 'O')[0].toUpperCase()}
          </div>
          <div className="organizer-profile-info">
            <h1>{organizer.organizerName}</h1>
            {organizer.category && <span className="category-badge">{organizer.category}</span>}
            <p className="organizer-description">{organizer.description}</p>
          </div>
        </div>

        <div className="organizer-stats">
          <div className="stat-item">
            <span className="stat-number">{followerCount}</span>
            <span className="stat-label">Followers</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{eventsData?.totalEvents || 0}</span>
            <span className="stat-label">Total Events</span>
          </div>
        </div>

        <div className="organizer-contact">
          {organizer.contactEmail && <p>{organizer.contactEmail}</p>}
          {organizer.contactNumber && <p>{organizer.contactNumber}</p>}
        </div>

        {user && user.role === 'Participant' && (
          <button
            className={`btn-follow ${isFollowing ? 'following' : ''}`}
            onClick={isFollowing ? handleUnfollow : handleFollow}
          >
            {isFollowing ? '✓ Following' : '+ Follow'}
          </button>
        )}
      </div>

      {/* Upcoming Events */}
      <div className="events-section">
        <h2>Upcoming Events ({eventsData?.upcoming?.count || 0})</h2>
        {eventsData?.upcoming?.events?.length > 0 ? (
          <div className="events-grid">
            {eventsData.upcoming.events.map(event => (
              <div key={event._id} className="event-card card" onClick={() => navigate(`/event/${event._id}`)}>
                <h3>{event.name}</h3>
                <span className={`badge badge-${event.eventType?.toLowerCase()}`}>{event.eventType}</span>
                <p>{event.description?.substring(0, 100)}...</p>
                <div className="event-date">{formatDate(event.startDate)}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="no-events-text">No upcoming events</p>
        )}
      </div>

      {/* Past Events */}
      <div className="events-section">
        <h2>Past Events ({eventsData?.past?.count || 0})</h2>
        {eventsData?.past?.events?.length > 0 ? (
          <div className="events-grid">
            {eventsData.past.events.map(event => (
              <div key={event._id} className="event-card card past" onClick={() => navigate(`/event/${event._id}`)}>
                <h3>{event.name}</h3>
                <span className={`badge badge-${event.eventType?.toLowerCase()}`}>{event.eventType}</span>
                <p>{event.description?.substring(0, 100)}...</p>
                <div className="event-date">{formatDate(event.startDate)}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="no-events-text">No past events</p>
        )}
      </div>
    </div>
  );
};

export default OrganizerDetail;
