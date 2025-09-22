// Event Detail Page - View event details, custom form, and register
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { eventAPI, registrationAPI, teamAPI, feedbackAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import '../styles/EventDetail.css';
import '../styles/TeamDashboard.css';

const EventDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isParticipant } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState(false);
  const [regMessage, setRegMessage] = useState({ type: '', text: '' });

  // Form state for registration
  const [formData, setFormData] = useState({});
  const [teamName, setTeamName] = useState('');

  // Team-based registration state
  const [registrationType, setRegistrationType] = useState('individual'); // 'individual', 'create-team', 'join-team'
  const [teamFormData, setTeamFormData] = useState({ teamName: '', teamSize: 2 });
  const [joinInviteCode, setJoinInviteCode] = useState('');

  // Feedback state
  const [feedbackInfo, setFeedbackInfo] = useState({ hasAttended: false, eventStarted: false, feedback: null });
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackHover, setFeedbackHover] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchEvent();
  }, [id]);

  // Fetch participant's feedback status for this event
  useEffect(() => {
    const fetchFeedbackInfo = async () => {
      if (!isParticipant || !id) return;
      try {
        const res = await feedbackAPI.getMyFeedback(id);
        setFeedbackInfo(res.data);
        if (res.data.feedback) {
          setFeedbackRating(res.data.feedback.rating);
          setFeedbackComment(res.data.feedback.comment || '');
        }
      } catch {
        // Silently fail — feedback section just won't show
      }
    };
    fetchFeedbackInfo();
  }, [id, isParticipant]);

  const fetchEvent = async () => {
    try {
      const response = await eventAPI.getEventById(id);
      setEvent(response.data.event);

      // Initialize formData for custom form fields
      if (response.data.event.customForm) {
        const initial = {};
        response.data.event.customForm.forEach(field => {
          initial[field.label] = field.fieldType === 'checkbox' ? false : '';
        });
        setFormData(initial);
      }

      // Initialize formData for merchandise items (quantity per item)
      if (response.data.event.merchandiseDetails?.items) {
        const initial = {};
        response.data.event.merchandiseDetails.items.forEach((item, i) => {
          initial[`item_${i}_qty`] = 0;
        });
        setFormData(prev => ({ ...prev, ...initial }));
      }

      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load event');
      setLoading(false);
    }
  };

  const handleFormChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegistering(true);
    setRegMessage({ type: '', text: '' });

    try {
      const response = await registrationAPI.registerForEvent(id, formData, teamName || undefined);
      setRegMessage({
        type: 'success',
        text: `${response.data.message}! Ticket ID: ${response.data.registration?.ticketID || 'N/A'}`
      });
      // Refresh event to update registration validation
      fetchEvent();
    } catch (err) {
      setRegMessage({
        type: 'error',
        text: err.response?.data?.error || 'Registration failed. Please try again.'
      });
    } finally {
      setRegistering(false);
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setRegistering(true);
    setRegMessage({ type: '', text: '' });

    try {
      const response = await teamAPI.createTeam(
        id,
        teamFormData.teamName,
        teamFormData.teamSize,
        formData
      );
      setRegMessage({
        type: 'success',
        text: `Team "${teamFormData.teamName}" created! Invite code: ${response.data.inviteCode}`
      });
      
      // Redirect to team dashboard after 2 seconds
      setTimeout(() => {
        navigate(`/team/${response.data.team._id}`);
      }, 2000);
    } catch (err) {
      setRegMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to create team'
      });
      setRegistering(false);
    }
  };

  const handleJoinByCode = () => {
    if (joinInviteCode.trim()) {
      navigate(`/team/join/${joinInviteCode.trim().toUpperCase()}`);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'TBD';
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) return <div className="loading">Loading event details...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div><button className="btn-secondary" onClick={() => navigate('/')}>Back to Events</button></div>;
  if (!event) return <div className="container">Event not found</div>;

  const validation = event.registrationValidation || {};
  const isMerchandise = event.eventType === 'Merchandise';

  return (
    <div className="container event-detail-page">
      <button className="btn-back" onClick={() => navigate(-1)}>← Back</button>

      <div className="event-detail-header">
        <div className="event-title-row">
          <h1>{event.name}</h1>
          <span className={`badge badge-${event.status?.toLowerCase()}`}>{event.status}</span>
        </div>
        <div className="event-type-badge">
          {isMerchandise ? 'Merchandise' : 'Normal Event'}
        </div>
      </div>

      <div className="event-detail-layout">
        {/* Left: Event Info */}
        <div className="event-info-section">
          <div className="card">
            <h2>Description</h2>
            <p className="event-full-description">{event.description}</p>
          </div>

          <div className="card event-meta-card">
            <h2>Event Details</h2>
            <div className="meta-grid">
              <div className="meta-item">
                <label>Start Date</label>
                <span>{formatDate(event.startDate)}</span>
              </div>
              <div className="meta-item">
                <label>End Date</label>
                <span>{formatDate(event.endDate)}</span>
              </div>
              <div className="meta-item">
                <label>Registration Deadline</label>
                <span>{formatDate(event.registrationDeadline)}</span>
              </div>
              <div className="meta-item">
                <label>Registration Status</label>
                <span className={`status-text ${event.registrationStatus?.toLowerCase()}`}>
                  {event.registrationStatus || 'Unknown'}
                </span>
              </div>
              {event.daysUntilEvent !== undefined && (
                <div className="meta-item">
                  <label>Days Until Event</label>
                  <span>{event.daysUntilEvent > 0 ? `${event.daysUntilEvent} days` : 'Started/Passed'}</span>
                </div>
              )}
              {event.eligibility && (
                <div className="meta-item">
                  <label>Eligibility</label>
                  <span>{event.eligibility}</span>
                </div>
              )}
              <div className="meta-item">
                <label>Registration Limit</label>
                <span>{event.registrationLimit || 'Unlimited'}</span>
              </div>
              {event.registrationFee > 0 && (
                <div className="meta-item">
                  <label>Registration Fee</label>
                  <span className="fee">₹{event.registrationFee}</span>
                </div>
              )}
            </div>
          </div>

          {event.tags && event.tags.length > 0 && (
            <div className="card">
              <h2>Tags</h2>
              <div className="tags-list">
                {event.tags.map((tag, i) => (
                  <span key={i} className="tag">{tag}</span>
                ))}
              </div>
            </div>
          )}

          {isMerchandise && event.merchandiseDetails && (
            <div className="card">
              <h2>Merchandise Items</h2>
              {event.merchandiseDetails.items && event.merchandiseDetails.items.length > 0 && (
                <div className="merch-items-display">
                  <h3>Available Items</h3>
                  <table className="merch-items-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Color</th>
                        <th>Size</th>
                        <th>Stock</th>
                        <th>Price (₹)</th>
                        <th>Limit/User</th>
                      </tr>
                    </thead>
                    <tbody>
                      {event.merchandiseDetails.items.map((item, i) => (
                        <tr key={i}>
                          <td>{item.itemName}</td>
                          <td>{item.color || '-'}</td>
                          <td>{item.size || '-'}</td>
                          <td>{item.quantity}</td>
                          <td>₹{item.pricePerPiece}</td>
                          <td>{item.purchaseLimitPerUser || 'No limit'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {event.organizerID && (
            <div className="card">
              <h2>Organizer</h2>
              <p>{event.organizerID.organizationName || event.organizerID.organizerName || 'Organizer'}</p>
              {event.organizerID.email && <p>{event.organizerID.email}</p>}
            </div>
          )}
        </div>

        {/* Right: Registration Form — hidden for organizers/admins */}
        {(isParticipant || !user) && (
        <div className="event-register-section">
          {validation.isRegistered ? (
            <div className="card registration-status-card">
              {validation.userRegistration?.status === 'Pending' && validation.userTeam ? (
                <>
                  <h2>You're in a Team</h2>
                  <p>Team: <strong>{validation.userTeam.teamName}</strong></p>
                  <p>Members: <strong>{validation.userTeam.members?.length || 0} / {validation.userTeam.maxTeamSize}</strong></p>
                  <p>Status: <strong>Waiting for all members to join</strong></p>
                  <button className="btn-secondary" onClick={() => navigate(`/teams/${validation.userTeam._id}`)}>
                    View Team Dashboard
                  </button>
                </>
              ) : (
                <>
                  <h2>You are registered!</h2>
                  <p>Status: <strong>{validation.userRegistration?.status}</strong></p>
                  {validation.userRegistration?.ticketID && (
                    <p>Ticket: <strong>{validation.userRegistration.ticketID}</strong></p>
                  )}
                  {validation.userTeam && (
                    <p>Team: <strong>{validation.userTeam.teamName}</strong></p>
                  )}
                  <button className="btn-secondary" onClick={() => navigate('/my-events')}>
                    View My Registrations
                  </button>
                </>
              )}
            </div>
          ) : isParticipant && validation.canRegister ? (
            <div className="card registration-form-card">
              <h2>Register Now</h2>

              {regMessage.text && (
                <div className={`message ${regMessage.type}`}>{regMessage.text}</div>
              )}

              {/* Team-based registration options */}
              {event.isTeamBased ? (
                <div className="team-options-section">
                  <div className="team-options-tabs">
                    <div
                      className={`team-option-tab ${registrationType === 'create-team' ? 'active' : ''}`}
                      onClick={() => setRegistrationType('create-team')}
                    >
                      Create Team
                    </div>
                    <div
                      className={`team-option-tab ${registrationType === 'join-team' ? 'active' : ''}`}
                      onClick={() => setRegistrationType('join-team')}
                    >
                      Join Team
                    </div>
                  </div>

                  {/* Create Team Form */}
                  {registrationType === 'create-team' && (
                    <form onSubmit={handleCreateTeam}>
                      <div className="team-form-section">
                        <div className="form-group">
                          <label>Team Name *</label>
                          <input
                            type="text"
                            value={teamFormData.teamName}
                            onChange={(e) => setTeamFormData(prev => ({ ...prev, teamName: e.target.value }))}
                            placeholder="Enter team name"
                            required
                          />
                        </div>

                        <div className="form-group">
                          <label>Team Size * (Min: {event.minTeamSize}, Max: {event.maxTeamSize})</label>
                          <input
                            type="number"
                            min={event.minTeamSize}
                            max={event.maxTeamSize}
                            value={teamFormData.teamSize}
                            onChange={(e) => setTeamFormData(prev => ({ ...prev, teamSize: parseInt(e.target.value) || event.minTeamSize }))}
                            required
                          />
                        </div>

                        {/* Custom Form Fields for Team Leader */}
                        {event.customForm && event.customForm.length > 0 && (
                          <div className="custom-form-section">
                            <h3>Your Registration Details</h3>
                            {event.customForm.map((field, i) => (
                              <div key={i} className="form-group">
                                <label>
                                  {field.label} {field.required && <span className="required">*</span>}
                                </label>
                                {field.fieldType === 'text' && (
                                  <input
                                    type="text"
                                    value={formData[field.label] || ''}
                                    onChange={(e) => handleFormChange(field.label, e.target.value)}
                                    required={field.required}
                                  />
                                )}
                                {field.fieldType === 'number' && (
                                  <input
                                    type="number"
                                    value={formData[field.label] || ''}
                                    onChange={(e) => handleFormChange(field.label, e.target.value)}
                                    required={field.required}
                                  />
                                )}
                                {field.fieldType === 'dropdown' && (
                                  <select
                                    value={formData[field.label] || ''}
                                    onChange={(e) => handleFormChange(field.label, e.target.value)}
                                    required={field.required}
                                  >
                                    <option value="">Select...</option>
                                    {field.options?.map((opt, j) => (
                                      <option key={j} value={opt}>{opt}</option>
                                    ))}
                                  </select>
                                )}
                                {field.fieldType === 'checkbox' && (
                                  <label className="checkbox-label">
                                    <input
                                      type="checkbox"
                                      checked={formData[field.label] || false}
                                      onChange={(e) => handleFormChange(field.label, e.target.checked)}
                                    />
                                    Yes
                                  </label>
                                )}
                                {field.fieldType === 'file' && (
                                  <input
                                    type="text"
                                    placeholder="Provide file URL"
                                    value={formData[field.label] || ''}
                                    onChange={(e) => handleFormChange(field.label, e.target.value)}
                                    required={field.required}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <button type="submit" className="btn-primary btn-register" disabled={registering}>
                          {registering ? 'Creating Team...' : 'Create Team'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Join Team Form */}
                  {registrationType === 'join-team' && (
                    <div className="team-form-section">
                      <div className="form-group">
                        <label>Invite Code *</label>
                        <input
                          type="text"
                          value={joinInviteCode}
                          onChange={(e) => setJoinInviteCode(e.target.value.toUpperCase())}
                          placeholder="Enter 6-character invite code"
                          maxLength="6"
                          style={{ textTransform: 'uppercase', letterSpacing: '2px', fontFamily: 'monospace' }}
                        />
                      </div>
                      <button 
                        className="btn-primary btn-register" 
                        onClick={handleJoinByCode}
                        disabled={!joinInviteCode.trim()}
                      >
                        Continue to Join Team
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* Individual Registration Form */
                <form onSubmit={handleRegister}>
                {/* Custom Form Fields */}
                {event.customForm && event.customForm.length > 0 && (
                  <div className="custom-form-section">
                    <h3>Event Form</h3>
                    {event.customForm.map((field, i) => (
                      <div key={i} className="form-group">
                        <label>
                          {field.label} {field.required && <span className="required">*</span>}
                        </label>
                        {field.fieldType === 'text' && (
                          <input
                            type="text"
                            value={formData[field.label] || ''}
                            onChange={(e) => handleFormChange(field.label, e.target.value)}
                            required={field.required}
                          />
                        )}
                        {field.fieldType === 'number' && (
                          <input
                            type="number"
                            value={formData[field.label] || ''}
                            onChange={(e) => handleFormChange(field.label, e.target.value)}
                            required={field.required}
                          />
                        )}
                        {field.fieldType === 'dropdown' && (
                          <select
                            value={formData[field.label] || ''}
                            onChange={(e) => handleFormChange(field.label, e.target.value)}
                            required={field.required}
                          >
                            <option value="">Select...</option>
                            {field.options?.map((opt, j) => (
                              <option key={j} value={opt}>{opt}</option>
                            ))}
                          </select>
                        )}
                        {field.fieldType === 'checkbox' && (
                          <label className="checkbox-label">
                            <input
                              type="checkbox"
                              checked={formData[field.label] || false}
                              onChange={(e) => handleFormChange(field.label, e.target.checked)}
                            />
                            Yes
                          </label>
                        )}
                        {field.fieldType === 'file' && (
                          <input
                            type="text"
                            placeholder="Provide file URL"
                            value={formData[field.label] || ''}
                            onChange={(e) => handleFormChange(field.label, e.target.value)}
                            required={field.required}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Merchandise Items Purchase */}
                {isMerchandise && event.merchandiseDetails?.items?.length > 0 && (
                  <div className="merch-purchase-section">
                    <h3>Select Items to Purchase</h3>
                    <table className="merch-items-table merch-purchase-table">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Color</th>
                          <th>Size</th>
                          <th>Price</th>
                          <th>Limit</th>
                          <th>Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {event.merchandiseDetails.items.map((item, i) => (
                          <tr key={i}>
                            <td>{item.itemName}</td>
                            <td>{item.color || '-'}</td>
                            <td>{item.size || '-'}</td>
                            <td>₹{item.pricePerPiece}</td>
                            <td>{item.purchaseLimitPerUser || '∞'}</td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                max={Math.min(item.quantity, item.purchaseLimitPerUser || item.quantity)}
                                value={formData[`item_${i}_qty`] || 0}
                                onChange={(e) => handleFormChange(`item_${i}_qty`, Number(e.target.value))}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="merch-total">
                      <strong>Total: ₹{event.merchandiseDetails.items.reduce((sum, item, i) => 
                        sum + (item.pricePerPiece * (formData[`item_${i}_qty`] || 0)), 0).toFixed(2)}
                      </strong>
                    </p>
                  </div>
                )}

                <button type="submit" className="btn-primary btn-register" disabled={registering}>
                  {registering ? 'Registering...' : isMerchandise ? 'Purchase' : 'Register'}
                </button>
              </form>
              )}
            </div>
          ) : (
            <div className="card registration-status-card">
              <h2>Registration</h2>
              <p className="registration-reason">
                {validation.reason || (user ? 'Registration not available' : 'Please login to register')}
              </p>
              {!user && (
                <button className="btn-primary" onClick={() => navigate('/login')}>
                  Login to Register
                </button>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Anonymous Feedback Section — only for attended participants after event start */}
      {isParticipant && feedbackInfo.hasAttended && feedbackInfo.eventStarted && (
        <div className="card feedback-section">
          <h2>{feedbackInfo.feedback ? 'Your Feedback' : 'Leave Feedback'}</h2>
          <p className="feedback-note">Your feedback is anonymous — organizers cannot see your identity.</p>

          {feedbackMsg.text && (
            <div className={`message ${feedbackMsg.type}`}>{feedbackMsg.text}</div>
          )}

          <div className="star-rating">
            <label>Rating *</label>
            <div className="stars">
              {[1, 2, 3, 4, 5].map(star => (
                <span
                  key={star}
                  className={`star ${star <= (feedbackHover || feedbackRating) ? 'filled' : ''}`}
                  onClick={() => setFeedbackRating(star)}
                  onMouseEnter={() => setFeedbackHover(star)}
                  onMouseLeave={() => setFeedbackHover(0)}
                >
                  ★
                </span>
              ))}
              {feedbackRating > 0 && (
                <span className="rating-text">{feedbackRating}/5</span>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Comments (optional)</label>
            <textarea
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
              placeholder="Share your experience..."
              rows="4"
              maxLength="2000"
            />
            <span className="char-count">{feedbackComment.length}/2000</span>
          </div>

          <button
            className="btn-primary"
            disabled={feedbackSubmitting || feedbackRating === 0}
            onClick={async () => {
              setFeedbackSubmitting(true);
              setFeedbackMsg({ type: '', text: '' });
              try {
                const res = await feedbackAPI.submitFeedback(id, feedbackRating, feedbackComment);
                setFeedbackMsg({ type: 'success', text: res.data.message });
                setFeedbackInfo(prev => ({ ...prev, feedback: res.data.feedback }));
              } catch (err) {
                setFeedbackMsg({ type: 'error', text: err.response?.data?.error || 'Failed to submit feedback' });
              } finally {
                setFeedbackSubmitting(false);
              }
            }}
          >
            {feedbackSubmitting ? 'Submitting...' : feedbackInfo.feedback ? 'Update Feedback' : 'Submit Feedback'}
          </button>
        </div>
      )}
    </div>
  );
};

export default EventDetail;
