// Team Invite Page - Join a team using invite code
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { teamAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import '../styles/TeamDashboard.css';

const TeamInvite = () => {
  const { inviteCode } = useParams();
  const navigate = useNavigate();
  const { user, isParticipant } = useAuth();

  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (inviteCode) {
      fetchTeamByCode();
    }
  }, [inviteCode]);

  useEffect(() => {
    if (team && team.eventID.customForm) {
      const initial = {};
      team.eventID.customForm.forEach(field => {
        initial[field.label] = field.fieldType === 'checkbox' ? false : '';
      });
      setFormData(initial);
    }
  }, [team]);

  const fetchTeamByCode = async () => {
    try {
      const response = await teamAPI.getTeamByCode(inviteCode);
      setTeam(response.data.team);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid invite code');
      setLoading(false);
    }
  };

  const handleFormChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleJoinTeam = async (e) => {
    e.preventDefault();
    setJoining(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await teamAPI.joinTeam(inviteCode, formData);
      setMessage({
        type: 'success',
        text: response.data.isComplete 
          ? 'Team complete! Tickets sent to all members. Check your email!' 
          : 'Successfully joined team! Waiting for other members.'
      });

      // Redirect to team dashboard after 2 seconds
      setTimeout(() => {
        navigate(`/team/${response.data.team._id}`);
      }, 2000);

    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to join team'
      });
      setJoining(false);
    }
  };

  if (!user) {
    return (
      <div className="container">
        <div className="card">
          <h2>Login Required</h2>
          <p>Please login to join a team</p>
          <button className="btn-primary" onClick={() => navigate('/login')}>
            Login
          </button>
        </div>
      </div>
    );
  }

  if (!isParticipant) {
    return (
      <div className="container">
        <div className="card">
          <h2>Participants Only</h2>
          <p>Only participants can join teams</p>
          <button className="btn-secondary" onClick={() => navigate(-1)}>
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (loading) return <div className="loading">Loading team details...</div>;
  if (error) {
    return (
      <div className="container">
        <div className="card">
          <div className="error-message">{error}</div>
          <button className="btn-secondary" onClick={() => navigate('/')}>
            Back to Events
          </button>
        </div>
      </div>
    );
  }
  if (!team) return <div className="container">Team not found</div>;

  return (
    <div className="container team-invite-page">
      <button className="btn-back" onClick={() => navigate(-1)}>← Back</button>

      <div className="team-invite-header">
        <h1>You've been invited to join</h1>
        <h2>{team.teamName}</h2>
      </div>

      {/* Team Info Card */}
      <div className="card team-info-card">
        <h3>Team Details</h3>
        <div className="team-info-grid">
          <div className="info-item">
            <label>Event</label>
            <span>{team.eventID.name}</span>
          </div>
          <div className="info-item">
            <label>Team Leader</label>
            <span>{team.teamLeaderID.firstName} {team.teamLeaderID.lastName}</span>
          </div>
          <div className="info-item">
            <label>Team Size</label>
            <span>{team.members.length} / {team.maxTeamSize} members</span>
          </div>
          <div className="info-item">
            <label>Status</label>
            <span className={`badge badge-${team.status === 'Complete' ? 'success' : 'warning'}`}>
              {team.status}
            </span>
          </div>
        </div>

        {/* Current Members */}
        <div className="current-members">
          <h4>Current Members:</h4>
          <div className="members-mini-list">
            {team.members.map(member => (
              <div key={member.userID._id} className="member-mini">
                <div className="member-avatar-mini">
                  {member.userID.firstName?.charAt(0)}{member.userID.lastName?.charAt(0)}
                </div>
                <span>{member.userID.firstName} {member.userID.lastName}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Join Form */}
      <div className="card join-form-card">
        <h3>Complete Registration to Join</h3>
        
        {message.text && (
          <div className={`message ${message.type}`}>{message.text}</div>
        )}

        <form onSubmit={handleJoinTeam}>
          {/* Custom Form Fields */}
          {team.eventID.customForm && team.eventID.customForm.length > 0 && (
            <div className="custom-form-section">
              {team.eventID.customForm.map((field, i) => (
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

          <button type="submit" className="btn-primary btn-join" disabled={joining}>
            {joining ? 'Joining Team...' : 'Join Team'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default TeamInvite;
