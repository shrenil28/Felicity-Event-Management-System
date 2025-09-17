// Profile Page - View and Edit User Profile
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI, organizerAPI } from '../utils/api';
import '../styles/Profile.css';

// Profile component - allows users to view and edit their profile information, change password, and for organizers to request password reset with admin approval. Also shows followed clubs for participants.
const Profile = () => {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isRequestingReset, setIsRequestingReset] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [profileData, setProfileData] = useState({
    firstName: '',
    lastName: '',
    collegeName: '',
    contactNumber: '',
    interests: [],
    // Organizer fields
    organizerName: '',
    category: '',
    description: '',
    contactEmail: '',
    discordWebhook: ''
  });

  const [passwordData, setPasswordData] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [resetReason, setResetReason] = useState('');
  const [resetStatus, setResetStatus] = useState(null);
  const [resetHistory, setResetHistory] = useState([]);

  const availableInterests = [
    'Coding', 'Competitive Programming', 'Web Development', 'App Development',
    'AI/ML', 'Data Science', 'Cybersecurity', 'Hacking',
    'Robotics', 'IoT', 'Cloud Computing', 'Blockchain',
    'Game Development', 'Open Source', 'UI/UX Design',
    'Music', 'Dance', 'Drama', 'Art', 'Photography',
    'Sports', 'Gaming', 'Content Writing', 'Public Speaking',
    'Entrepreneurship', 'Finance', 'Astronomy'
  ];

  // Fetch fresh profile data on mount to ensure followedClubs are populated
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await authAPI.getProfile();
        setUser(response.data);
      } catch (error) {
        console.error('Failed to fetch profile:', error);
      }
    };
    fetchProfile();
  }, [setUser]);

  useEffect(() => {
    if (user) {
      setProfileData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        collegeName: user.collegeName || '',
        contactNumber: user.contactNumber || '',
        interests: user.interests || [],
        // Organizer fields
        organizerName: user.organizerName || '',
        category: user.category || '',
        description: user.description || '',
        contactEmail: user.contactEmail || '',
        discordWebhook: user.discordWebhook || ''
      });
    }
  }, [user]);

  // Fetch password reset status and history for organizers
  useEffect(() => {
    const fetchResetStatus = async () => {
      if (user?.role === 'Organizer') {
        try {
          const response = await authAPI.getPasswordResetStatus();
          if (response.data.hasRequest) {
            setResetStatus(response.data.latest);
            setResetHistory(response.data.history || []);
          }
        } catch (error) {
          console.error('Failed to fetch password reset status:', error);
        }
      }
    };
    fetchResetStatus();
  }, [user]);

  const handleProfileChange = (e) => {
    setProfileData({
      ...profileData,
      [e.target.name]: e.target.value
    });
  };

  const handlePasswordChange = (e) => {
    setPasswordData({
      ...passwordData,
      [e.target.name]: e.target.value
    });
  };

  const [customInterest, setCustomInterest] = useState('');

  const toggleInterest = (interest) => {
    if (profileData.interests.includes(interest)) {
      setProfileData({
        ...profileData,
        interests: profileData.interests.filter(i => i !== interest)
      });
    } else {
      setProfileData({
        ...profileData,
        interests: [...profileData.interests, interest]
      });
    }
  };

  const addCustomInterest = () => {
    const trimmed = customInterest.trim();
    if (!trimmed) return;
    if (profileData.interests.includes(trimmed)) {
      setCustomInterest('');
      return;
    }
    setProfileData({
      ...profileData,
      interests: [...profileData.interests, trimmed]
    });
    setCustomInterest('');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await authAPI.editProfile(profileData);
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
      setIsEditing(false);
      
      // Update user in context with the response data
      if (response.data.user) {
        setUser(response.data.user);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update profile'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match!' });
      setLoading(false);
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters!' });
      setLoading(false);
      return;
    }

    try {
      await authAPI.changePassword(passwordData.oldPassword, passwordData.newPassword, passwordData.confirmPassword);
      setMessage({ type: 'success', text: 'Password changed successfully!' });
      setPasswordData({ oldPassword: '', newPassword: '', confirmPassword: '' });
      setIsChangingPassword(false);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || err.response?.data?.message || 'Failed to change password'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPasswordReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    if (!resetReason || resetReason.trim() === '') {
      setMessage({ type: 'error', text: 'Please provide a reason for password reset request' });
      setLoading(false);
      return;
    }

    try {
      const response = await authAPI.requestPasswordReset(resetReason);
      setMessage({ type: 'success', text: response.data.message });
      setResetReason('');
      setIsRequestingReset(false);
      
      // Fetch updated status and history
      const statusResponse = await authAPI.getPasswordResetStatus();
      if (statusResponse.data.hasRequest) {
        setResetStatus(statusResponse.data.latest);
        setResetHistory(statusResponse.data.history || []);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || err.response?.data?.message || 'Failed to submit password reset request'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container profile-page">
      <h1 className="page-title">My Profile</h1>
      <p className="page-subtitle">Manage your account information and preferences</p>

      {message.text && (
        <div className={`message ${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="profile-layout">
        {/* Profile Information */}
        <div className="profile-section card">
          <div className="section-header">
            <h2>Personal Information</h2>
            {!isEditing && (
              <button
                className="btn-edit"
                onClick={() => setIsEditing(true)}
              >
                 Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSaveProfile}>
            <div className="info-grid">
              {/* Participant Fields */}
              {user?.role === 'Participant' && (
                <>
                  <div className="info-item">
                    <label>First Name</label>
                    {isEditing ? (
                      <input
                        type="text"
                        name="firstName"
                        value={profileData.firstName}
                        onChange={handleProfileChange}
                        required
                      />
                    ) : (
                      <p>{user?.firstName}</p>
                    )}
                  </div>

                  <div className="info-item">
                    <label>Last Name</label>
                    {isEditing ? (
                      <input
                        type="text"
                        name="lastName"
                        value={profileData.lastName}
                        onChange={handleProfileChange}
                        required
                      />
                    ) : (
                      <p>{user?.lastName}</p>
                    )}
                  </div>

                  <div className="info-item full-width">
                    <label>Email</label>
                    <p>{user?.email}</p>
                  </div>

                  <div className="info-item">
                    <label>Participant Type</label>
                    <p>{user?.participantType}</p>
                  </div>

                  <div className="info-item">
                    <label>Role</label>
                    <p className="role-badge">{user?.role}</p>
                  </div>

                  <div className="info-item">
                    <label>College Name</label>
                    {isEditing ? (
                      <input
                        type="text"
                        name="collegeName"
                        value={profileData.collegeName}
                        onChange={handleProfileChange}
                      />
                    ) : (
                      <p>{user?.collegeName || 'Not specified'}</p>
                    )}
                  </div>

                  <div className="info-item">
                    <label>Contact Number (10 digits)</label>
                    {isEditing ? (
                      <input
                        type="tel"
                        name="contactNumber"
                        value={profileData.contactNumber}
                        onChange={handleProfileChange}
                        pattern="\d{10}"
                        maxLength="10"
                        title="Contact number must be exactly 10 digits"
                      />
                    ) : (
                      <p>{user?.contactNumber || 'Not specified'}</p>
                    )}
                  </div>
                </>
              )}

              {/* Organizer Fields */}
              {user?.role === 'Organizer' && (
                <>
                  <div className="info-item full-width">
                    <label>Organizer Name</label>
                    {isEditing ? (
                      <input
                        type="text"
                        name="organizerName"
                        value={profileData.organizerName}
                        onChange={handleProfileChange}
                        required
                      />
                    ) : (
                      <p>{user?.organizerName}</p>
                    )}
                  </div>

                  <div className="info-item">
                    <label>Category</label>
                    {isEditing ? (
                      <input
                        type="text"
                        name="category"
                        value={profileData.category}
                        onChange={handleProfileChange}
                        required
                      />
                    ) : (
                      <p>{user?.category}</p>
                    )}
                  </div>

                  <div className="info-item">
                    <label>Role</label>
                    <p className="role-badge">{user?.role}</p>
                  </div>

                  <div className="info-item full-width">
                    <label>Description</label>
                    {isEditing ? (
                      <textarea
                        name="description"
                        value={profileData.description}
                        onChange={handleProfileChange}
                        rows={3}
                        required
                      />
                    ) : (
                      <p>{user?.description || 'Not specified'}</p>
                    )}
                  </div>

                  <div className="info-item full-width">
                    <label>Email (Login)</label>
                    <p>{user?.email}</p>
                  </div>

                  <div className="info-item">
                    <label>Contact Email</label>
                    {isEditing ? (
                      <input
                        type="email"
                        name="contactEmail"
                        value={profileData.contactEmail}
                        onChange={handleProfileChange}
                        required
                      />
                    ) : (
                      <p>{user?.contactEmail || 'Not specified'}</p>
                    )}
                  </div>

                  <div className="info-item">
                    <label>Contact Number (10 digits)</label>
                    {isEditing ? (
                      <input
                        type="tel"
                        name="contactNumber"
                        value={profileData.contactNumber}
                        onChange={handleProfileChange}
                        pattern="\d{10}"
                        maxLength="10"
                        title="Contact number must be exactly 10 digits"
                      />
                    ) : (
                      <p>{user?.contactNumber || 'Not specified'}</p>
                    )}
                  </div>

                  <div className="info-item full-width">
                    <label>Discord Webhook URL</label>
                    {isEditing ? (
                      <input
                        type="url"
                        name="discordWebhook"
                        value={profileData.discordWebhook}
                        onChange={handleProfileChange}
                        placeholder="https://discord.com/api/webhooks/..."
                      />
                    ) : (
                      <p>{user?.discordWebhook ? 'Configured' : 'Not configured'}</p>
                    )}
                    <small className="field-hint">New events will be auto-posted to this Discord channel when published</small>
                  </div>
                </>
              )}
            </div>

            {isEditing && user?.role === 'Participant' && (
              <div className="interests-section">
                <h3>Interests & Preferences</h3>
                <p className="interests-hint">Select your areas of interest:</p>
                <div className="interests-grid">
                  {availableInterests.map(interest => (
                    <button
                      key={interest}
                      type="button"
                      className={`interest-tag ${profileData.interests.includes(interest) ? 'selected' : ''}`}
                      onClick={() => toggleInterest(interest)}
                    >
                      {profileData.interests.includes(interest) && '✓ '}
                      {interest}
                    </button>
                  ))}
                  {/* Show custom interests not in predefined list */}
                  {profileData.interests.filter(i => !availableInterests.includes(i)).map(interest => (
                    <button
                      key={interest}
                      type="button"
                      className="interest-tag selected"
                      onClick={() => toggleInterest(interest)}
                    >
                      ✓ {interest}
                    </button>
                  ))}
                </div>
                <div className="custom-interest-row">
                  <input
                    type="text"
                    placeholder="Add a custom interest..."
                    value={customInterest}
                    onChange={(e) => setCustomInterest(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomInterest(); } }}
                    maxLength={30}
                  />
                  <button type="button" className="btn-add-interest" onClick={addCustomInterest}>+ Add</button>
                </div>
              </div>
            )}

            {isEditing && (
              <div className="form-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={loading}
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </form>

          {!isEditing && user?.role === 'Participant' && (
            <div className="interests-display">
              <h3>Your Interests</h3>
              {user?.interests && user.interests.length > 0 ? (
                <div className="interests-tags">
                  {user.interests.map(interest => (
                    <span key={interest} className="interest-tag selected">
                      {interest}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="no-interests">No interests selected yet. Click Edit to add your interests!</p>
              )}
            </div>
          )}
        </div>

        {/* Clubs Followed Section */}
        {user?.role === 'Participant' && (
          <div className="profile-section card">
            <div className="section-header">
              <h2>Clubs Followed</h2>
            </div>
            {user?.followedClubs && user.followedClubs.length > 0 ? (
              <div className="clubs-grid">
                {user.followedClubs.map(club => (
                  <div key={club._id} className="club-card">
                    <div className="club-info">
                      <h3>{club.organizerName}</h3>
                      <p className="club-category">{club.category}</p>
                      {club.contactEmail && (
                        <p className="club-email">{club.contactEmail}</p>
                      )}
                    </div>
                    <div className="club-actions">
                      <button
                        className="btn-view"
                        onClick={() => navigate(`/organizer/${club._id}`)}
                      >
                        View Events
                      </button>
                      <button
                        className="btn-unfollow"
                        onClick={async () => {
                          try {
                            await organizerAPI.unfollowOrganizer(club._id);
                            setMessage({ type: 'success', text: `Unfollowed ${club.organizerName}` });
                            // Refresh user data
                            const response = await authAPI.getProfile();
                            setUser(response.data);
                          } catch (err) {
                            setMessage({ type: 'error', text: 'Failed to unfollow club' });
                          }
                        }}
                      >
                        Unfollow
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <p>No clubs followed yet! Visit the <a href="/organizers" onClick={(e) => { e.preventDefault(); navigate('/organizers'); }}>Organizers page</a> to follow clubs.</p>
              </div>
            )}
          </div>
        )}

        {/* Password Change Section - Participants Only */}
        {user?.role === 'Participant' && (
          <div className="profile-section card">
            <div className="section-header">
              <h2>Change Password</h2>
            </div>

            {!isChangingPassword ? (
              <button
                className="btn-secondary"
                onClick={() => setIsChangingPassword(true)}
              >
                Change Password
              </button>
            ) : (
              <form onSubmit={handleChangePassword}>
                <div className="form-group">
                  <label>Current Password</label>
                  <input
                    type="password"
                    name="oldPassword"
                    value={passwordData.oldPassword}
                    onChange={handlePasswordChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>New Password</label>
                  <input
                    type="password"
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={handlePasswordChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordChange}
                    required
                  />
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => {
                      setIsChangingPassword(false);
                      setPasswordData({ oldPassword: '', newPassword: '', confirmPassword: '' });
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={loading}
                  >
                    {loading ? 'Changing...' : 'Change Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Password Reset Request - Organizers Only */}
        {user?.role === 'Organizer' && (
          <div className="profile-section card">
            <div className="section-header">
              <h2>Request Password Reset</h2>
            </div>
            
            <p className="reset-info-text">
              Organizers require admin approval for password changes. Submit a request and the admin will review it.
            </p>

            {/* Current/Latest Request Status */}
            {resetStatus && (
              <div className={`reset-status-box reset-${resetStatus.status.toLowerCase()}`}>
                <h3 className="reset-status-title">
                  {resetStatus.status === 'Pending' && 'Pending Request'}
                  {resetStatus.status === 'Approved' && 'Request Approved'}
                  {resetStatus.status === 'Rejected' && 'Request Rejected'}
                </h3>
                <div className="reset-status-details">
                  <p><strong>Status:</strong> <span className={`reset-badge reset-badge-${resetStatus.status.toLowerCase()}`}>{resetStatus.status}</span></p>
                  <p><strong>Reason:</strong> {resetStatus.reason}</p>
                  <p><strong>Submitted:</strong> {new Date(resetStatus.submittedAt).toLocaleString('en-US', { 
                    year: 'numeric', month: 'long', day: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                  })}</p>
                  {resetStatus.processedAt && (
                    <p><strong>Processed:</strong> {new Date(resetStatus.processedAt).toLocaleString('en-US', { 
                      year: 'numeric', month: 'long', day: 'numeric',
                      hour: '2-digit', minute: '2-digit'
                    })}</p>
                  )}
                  {resetStatus.adminNote && (
                    <p><strong>Admin Comment:</strong> {resetStatus.adminNote}</p>
                  )}
                  {resetStatus.status === 'Pending' && (
                    <p className="reset-pending-note">
                      Your request is being reviewed by the admin. You will receive a new password once approved.
                    </p>
                  )}
                  {resetStatus.status === 'Approved' && (
                    <p className="reset-approved-note">
                      ✓ Your password has been reset. The admin will share your new temporary password with you.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Submit New Request */}
            {!isRequestingReset && resetStatus?.status !== 'Pending' ? (
              <button
                className="btn-secondary"
                onClick={() => setIsRequestingReset(true)}
              >
                Request Password Reset
              </button>
            ) : !isRequestingReset && resetStatus?.status === 'Pending' ? (
              <p className="reset-pending-text">
                You already have a pending request. Please wait for admin approval.
              </p>
            ) : (
              <form onSubmit={handleRequestPasswordReset}>
                <div className="form-group">
                  <label>Reason for Password Reset</label>
                  <textarea
                    value={resetReason}
                    onChange={(e) => setResetReason(e.target.value)}
                    placeholder="e.g., Forgot password, security concerns, etc."
                    rows={4}
                    required
                  />
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => {
                      setIsRequestingReset(false);
                      setResetReason('');
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={loading}
                  >
                    {loading ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            )}

            {/* Password Reset History */}
            {resetHistory.length > 1 && (
              <div className="reset-history-section">
                <h3>Request History</h3>
                <div className="reset-history-list">
                  {resetHistory.map((req) => (
                    <div key={req._id} className={`reset-history-item reset-${req.status.toLowerCase()}`}>
                      <div className="reset-history-header">
                        <span className={`reset-badge reset-badge-${req.status.toLowerCase()}`}>{req.status}</span>
                        <span className="reset-history-date">
                          {new Date(req.submittedAt).toLocaleDateString('en-US', {
                            month: 'short', day: 'numeric', year: 'numeric'
                          })}
                        </span>
                      </div>
                      <p className="reset-history-reason"><strong>Reason:</strong> {req.reason}</p>
                      {req.adminNote && (
                        <p className="reset-history-note"><strong>Admin:</strong> {req.adminNote}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;
