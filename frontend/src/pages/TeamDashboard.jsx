// Team Dashboard - View team details, members, and invite code
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { teamAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import '../styles/TeamDashboard.css';

const TeamDashboard = () => {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copySuccess, setCopySuccess] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchTeamDetails();
  }, [teamId]);

  const fetchTeamDetails = async () => {
    try {
      const response = await teamAPI.getTeamDetails(teamId);
      setTeam(response.data.team);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load team details');
      setLoading(false);
    }
  };

  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopySuccess(type);
      setTimeout(() => setCopySuccess(''), 2000);
    });
  };

  const handleDeleteTeam = async () => {
    // Check if registration deadline has passed
    const deadline = new Date(team.eventID.registrationDeadline);
    const now = new Date();
    
    if (now > deadline) {
      setMessage({
        type: 'error',
        text: 'Cannot delete team after registration deadline has passed'
      });
      return;
    }

    if (!window.confirm(
      `Are you sure you want to delete "${team.teamName}"?\n\n` +
      `This will remove all ${team.members.length} member(s) from the event registration. This action cannot be undone.`
    )) {
      return;
    }

    setDeleting(true);
    setMessage({ type: '', text: '' });

    try {
      await teamAPI.deleteTeam(teamId);
      setMessage({
        type: 'success',
        text: 'Team deleted successfully. Redirecting...'
      });

      setTimeout(() => {
        navigate(`/event/${team.eventID._id}`);
      }, 2000);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to delete team'
      });
      setDeleting(false);
    }
  };

  const getInviteLink = () => {
    return `${window.location.origin}/team/join/${team.inviteCode}`;
  };

  if (loading) return <div className="loading">Loading team details...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;
  if (!team) return <div className="container">Team not found</div>;

  const emptySlots = team.maxTeamSize - team.members.length;
  const isComplete = team.status === 'Complete';

  return (
    <div className="container team-dashboard-page">
      <button className="btn-back" onClick={() => navigate(-1)}>← Back</button>

      <div className="team-header">
        <div className="team-title-row">
          <h1>{team.teamName}</h1>
          <span className={`badge badge-${isComplete ? 'success' : 'warning'}`}>
            {isComplete ? '✓ Complete' : 'Incomplete'}
          </span>
        </div>
        <p className="team-event-name">Event: {team.eventID.name}</p>
      </div>

      {/* Message Display */}
      {message.text && (
        <div className={`message ${message.type}`}>{message.text}</div>
      )}

      {/* Team Status */}
      <div className="team-stats-grid">
        <div className="stat-card">
          <div className="stat-value">{team.members.length} / {team.maxTeamSize}</div>
          <div className="stat-label">Members</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{emptySlots}</div>
          <div className="stat-label">Slots Remaining</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{isComplete ? 'Yes' : 'No'}</div>
          <div className="stat-label">Tickets Generated</div>
        </div>
      </div>

      {/* Invite Code Section - Only show if incomplete */}
      {!isComplete && (
        <div className="card invite-section">
          <h2>Share Invite Code</h2>
          <p className="section-hint">Share this code or link with your team members to join</p>

          <div className="invite-box">
            <div className="invite-item">
              <label>Invite Code</label>
              <div className="invite-code-display">
                <span className="invite-code">{team.inviteCode}</span>
                <button 
                  className="btn-copy" 
                  onClick={() => copyToClipboard(team.inviteCode, 'code')}
                >
                  {copySuccess === 'code' ? '✓ Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="invite-item">
              <label>Invite Link</label>
              <div className="invite-code-display">
                <span className="invite-link-text">{getInviteLink()}</span>
                <button 
                  className="btn-copy" 
                  onClick={() => copyToClipboard(getInviteLink(), 'link')}
                >
                  {copySuccess === 'link' ? '✓ Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Team Members */}
      <div className="card members-section">
        <h2>Team Members</h2>
        
        <div className="members-list">
          {team.members.map((member, index) => (
            <div key={member.userID._id} className="member-card">
              <div className="member-avatar">
                {member.userID.firstName?.charAt(0)}{member.userID.lastName?.charAt(0)}
              </div>
              <div className="member-info">
                <div className="member-name">
                  {member.userID.firstName} {member.userID.lastName}
                  {member.userID._id === team.teamLeaderID._id && (
                    <span className="leader-badge">Leader</span>
                  )}
                </div>
                <div className="member-email">{member.userID.email}</div>
                <div className="member-joined">
                  Joined: {new Date(member.joinedAt).toLocaleDateString('en-IN')}
                </div>
              </div>
              <div className="member-status">
                <span className="status-badge status-accepted">✓ Accepted</span>
              </div>
            </div>
          ))}

          {/* Empty Slots */}
          {Array.from({ length: emptySlots }).map((_, index) => (
            <div key={`empty-${index}`} className="member-card member-card-empty">
              <div className="member-avatar member-avatar-empty">?</div>
              <div className="member-info">
                <div className="member-name">Waiting for member...</div>
                <div className="member-email">Empty slot</div>
              </div>
              <div className="member-status">
                <span className="status-badge status-pending">Pending</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Completion Message */}
      {isComplete && (
        <div className="completion-message">
          <div className="completion-icon">🎉</div>
          <h3>Team Complete!</h3>
          <p>All team members have been added. Tickets have been sent to everyone's email.</p>
          <button className="btn-primary" onClick={() => navigate('/my-events')}>
            View My Tickets
          </button>
        </div>
      )}

      {/* Actions Section */}
      <div className="form-actions">
        <button
          className="btn-primary"
          onClick={() => navigate(`/team/${teamId}/chat`)}
        >
          Team Chat
        </button>

        <button
          className="btn-secondary"
          onClick={() => navigate(`/event/${team.eventID._id}`)}
        >
          View Event Details
        </button>

        {/* Delete Button - Only visible to team leader for incomplete teams before deadline */}
        {user && team.teamLeaderID._id === user.userId && !isComplete && (
          <button
            className="btn-danger"
            onClick={handleDeleteTeam}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Team'}
          </button>
        )}
      </div>
    </div>
  );
};

export default TeamDashboard;
