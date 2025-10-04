// Organizer Feedback View — aggregated ratings, filter by rating, anonymous comments
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { feedbackAPI } from '../utils/api';
import '../styles/OrganizerFeedback.css';

const OrganizerFeedback = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterRating, setFilterRating] = useState(null); // null = all

  const fetchFeedback = useCallback(async () => {
    try {
      const res = await feedbackAPI.getEventFeedback(eventId, filterRating);
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load feedback');
    } finally {
      setLoading(false);
    }
  }, [eventId, filterRating]);

  useEffect(() => {
    setLoading(true);
    fetchFeedback();
  }, [fetchFeedback]);

  const renderStars = (rating) => {
    return (
      <span className="display-stars">
        {[1, 2, 3, 4, 5].map(s => (
          <span key={s} className={`star ${s <= rating ? 'filled' : ''}`}>★</span>
        ))}
      </span>
    );
  };

  if (loading) return <div className="loading">Loading feedback...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;
  if (!data) return null;

  const { event, stats, feedbacks } = data;

  return (
    <div className="organizer-feedback-page container">
      {/* Header */}
      <div className="feedback-header">
        <div>
          <button className="btn-back" onClick={() => navigate(-1)}>← Back</button>
          <h1>Event Feedback</h1>
          <p className="feedback-event-name">{event.name}</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="feedback-stats-grid">
        <div className="feedback-stat-card stat-avg">
          <div className="feedback-stat-value">
            {stats.averageRating > 0 ? stats.averageRating : '—'}
          </div>
          <div className="feedback-stat-stars">
            {stats.averageRating > 0 && renderStars(Math.round(stats.averageRating))}
          </div>
          <div className="feedback-stat-label">Average Rating</div>
        </div>
        <div className="feedback-stat-card stat-total">
          <div className="feedback-stat-value">{stats.totalFeedbacks}</div>
          <div className="feedback-stat-label">Total Responses</div>
        </div>
        <div className="feedback-stat-card stat-attendees">
          <div className="feedback-stat-value">{stats.totalAttendees}</div>
          <div className="feedback-stat-label">Total Attendees</div>
        </div>
        <div className="feedback-stat-card stat-rate">
          <div className="feedback-stat-value">{stats.responseRate}%</div>
          <div className="feedback-stat-label">Response Rate</div>
        </div>
      </div>

      {/* Rating Distribution */}
      {stats.totalFeedbacks > 0 && (
        <div className="card rating-distribution-section">
          <h3>Rating Distribution</h3>
          <div className="rating-bars">
            {[5, 4, 3, 2, 1].map(r => {
              const count = stats.ratingDistribution[r] || 0;
              const pct = stats.totalFeedbacks > 0 ? Math.round((count / stats.totalFeedbacks) * 100) : 0;
              return (
                <div key={r} className="rating-bar-row">
                  <span className="rating-bar-label">{r} ★</span>
                  <div className="rating-bar-bg">
                    <div
                      className="rating-bar-fill"
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                  <span className="rating-bar-count">{count} ({pct}%)</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter by Rating */}
      <div className="feedback-filter">
        <span className="filter-label">Filter by rating:</span>
        <div className="filter-buttons">
          <button
            className={`filter-btn ${filterRating === null ? 'active' : ''}`}
            onClick={() => setFilterRating(null)}
          >
            All
          </button>
          {[5, 4, 3, 2, 1].map(r => (
            <button
              key={r}
              className={`filter-btn ${filterRating === r ? 'active' : ''}`}
              onClick={() => setFilterRating(r)}
            >
              {r} ★
            </button>
          ))}
        </div>
      </div>

      {/* Feedback List (anonymous) */}
      <div className="feedbacks-list">
        {feedbacks.length === 0 ? (
          <div className="card no-feedback">
            <p>{filterRating ? `No ${filterRating}-star feedback yet.` : 'No feedback received yet.'}</p>
          </div>
        ) : (
          feedbacks.map((fb) => (
            <div key={fb._id} className="card feedback-card">
              <div className="feedback-card-header">
                <div className="feedback-card-stars">{renderStars(fb.rating)}</div>
                <span className="feedback-card-date">
                  {new Date(fb.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                  })}
                </span>
              </div>
              {fb.comment && (
                <p className="feedback-card-comment">{fb.comment}</p>
              )}
              {!fb.comment && (
                <p className="feedback-card-no-comment">No comment provided</p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default OrganizerFeedback;
