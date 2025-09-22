// Organizers/Clubs Listing Page
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { organizerAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import '../styles/Organizers.css';

const OrganizersList = () => {
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followingIds, setFollowingIds] = useState([]);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    fetchOrganizers();
  }, []);

  const fetchOrganizers = async () => {
    try {
      const response = await organizerAPI.getAllOrganizers();
      setOrganizers(response.data || []);
      
      // Get followed clubs from user profile
      if (user && user.followedClubs) {
        setFollowingIds(user.followedClubs);
      }
      
      setLoading(false);
    } catch (err) {
      setError('Failed to load organizers. Please try again.');
      setLoading(false);
    }
  };

  const handleFollow = async (organizerId) => {
    try {
      await organizerAPI.followOrganizer(organizerId);
      setFollowingIds([...followingIds, organizerId]);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to follow organizer');
    }
  };

  const handleUnfollow = async (organizerId) => {
    try {
      await organizerAPI.unfollowOrganizer(organizerId);
      setFollowingIds(followingIds.filter(id => id !== organizerId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to unfollow organizer');
    }
  };

  const isFollowing = (organizerId) => {
    return followingIds.includes(organizerId);
  };

  if (loading) {
    return <div className="loading">Loading organizers...</div>;
  }

  return (
    <div className="container organizers-page">
      <h1 className="page-title">Clubs & Organizers</h1>
      <p className="page-subtitle">Follow your favorite clubs to stay updated with their events!</p>

      {error && <div className="error-message">{error}</div>}

      <div className="organizers-grid">
        {organizers.length === 0 ? (
          <div className="no-organizers">
            <h3>No organizers found</h3>
            <p>Check back later for new clubs and organizers!</p>
          </div>
        ) : (
          organizers.map(organizer => (
            <div key={organizer._id} className="organizer-card">
              <div className="organizer-header">
                <div className="organizer-icon">
                  {organizer.organizerName?.charAt(0).toUpperCase() || '🎪'}
                </div>
                <div className="organizer-info">
                  <h3>{organizer.organizerName}</h3>
                  {organizer.category && (
                    <span className="organizer-category">{organizer.category}</span>
                  )}
                </div>
              </div>

              <p className="organizer-description">
                {organizer.description || 'No description available'}
              </p>

              {organizer.contactEmail && (
                <div className="organizer-contact">
                  <strong>Contact:</strong> {organizer.contactEmail}
                </div>
              )}

              <div className="organizer-actions">
                <button
                  className="btn-secondary"
                  onClick={() => navigate(`/organizer/${organizer._id}`)}
                >
                  View Events
                </button>

                {isFollowing(organizer._id) ? (
                  <button
                    className="btn-unfollow"
                    onClick={() => handleUnfollow(organizer._id)}
                  >
                    ✓ Following
                  </button>
                ) : (
                  <button
                    className="btn-follow"
                    onClick={() => handleFollow(organizer._id)}
                  >
                    + Follow
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default OrganizersList;
