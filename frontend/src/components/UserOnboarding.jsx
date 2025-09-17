import React, { useState } from 'react';
import '../styles/UserOnboarding.css';
import { authAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';



// User Onboarding Component - multi step form to collect user preferences after registration
const UserOnboarding = ({ isOpen, onClose, onComplete }) => {
  const { user, setUser } = useAuth();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    collegeName: user?.collegeName || '',
    contactNumber: user?.contactNumber || '',
    interests: user?.interests || []
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const availableInterests = [
    'Music', 'Dance', 'Drama', 'Art', 'Photography',
    'Sports', 'Gaming', 'Technology', 'Literature', 'Coding',
    'Public Speaking', 'Science', 'Fashion', 'Cooking', 'Movies',
    'Robotics', 'Entrepreneurship', 'Social Work', 'Environment', 'Fitness'
  ];

  const totalSteps = 3;

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const toggleInterest = (interest) => {
    if (formData.interests.includes(interest)) {
      setFormData({
        ...formData,
        interests: formData.interests.filter(i => i !== interest)
      });
    } else {
      setFormData({
        ...formData,
        interests: [...formData.interests, interest]
      });
    }
  };

  const handleNext = () => {
    if (step === 1 && (!formData.collegeName || !formData.contactNumber)) {
      setError('Please fill in all required fields');
      return;
    }
    if (step === 1 && !/^\d{10}$/.test(formData.contactNumber)) {
      setError('Contact number must be exactly 10 digits');
      return;
    }
    if (step === 2 && formData.interests.length === 0) {
      setError('Please select at least one interest');
      return;
    }
    setError('');
    setStep(step + 1);
  };

  const handleBack = () => {
    setError('');
    setStep(step - 1);
  };

  const handleSkip = () => {
    if (onComplete) {
      onComplete();
    }
    if (onClose) {
      onClose();
    }
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await authAPI.editProfile(formData);
      
      if (response.data.user) {
        setUser(response.data.user);
      }

      if (onComplete) {
        onComplete();
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save preferences');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="onboarding-overlay">
      <div className="onboarding-modal">
        {/* Header */}
        <div className="onboarding-header">
          <h2>Welcome to Felicity!</h2>
          <p>Let's set up your profile in {totalSteps} easy steps</p>
          <div className="progress-bar">
            {[...Array(totalSteps)].map((_, index) => (
              <div
                key={index}
                className={`progress-step ${index + 1 <= step ? 'active' : ''}`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="onboarding-body">
          {step === 1 && (
            <div className="onboarding-step">
              <h3>Basic Information</h3>
              <p className="step-description">
                Help us know you better! This information will be visible to organizers.
              </p>
              
              <div className="form-group">
                <label>College Name *</label>
                <input
                  type="text"
                  name="collegeName"
                  value={formData.collegeName}
                  onChange={handleInputChange}
                  placeholder="Enter your college name"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Contact Number * (10 digits)</label>
                <input
                  type="tel"
                  name="contactNumber"
                  value={formData.contactNumber}
                  onChange={handleInputChange}
                  placeholder="9876543210"
                  pattern="\d{10}"
                  maxLength="10"
                  title="Contact number must be exactly 10 digits"
                  className="form-input"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="onboarding-step">
              <h3>Choose Your Interests</h3>
              <p className="step-description">
                Select topics you're interested in. We'll recommend events based on your preferences!
              </p>
              
              <div className="interests-grid">
                {availableInterests.map(interest => (
                  <button
                    key={interest}
                    onClick={() => toggleInterest(interest)}
                    className={`interest-chip ${formData.interests.includes(interest) ? 'selected' : ''}`}
                  >
                    {interest}
                  </button>
                ))}
              </div>

              <p className="selection-info">
                {formData.interests.length} interest{formData.interests.length !== 1 ? 's' : ''} selected
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="onboarding-step">
              <h3>All Set!</h3>
              <p className="step-description">
                Here's a quick summary of your profile:
              </p>
              
              <div className="summary-box">
                <div className="summary-item">
                  <strong>College:</strong> {formData.collegeName}
                </div>
                <div className="summary-item">
                  <strong>Contact:</strong> {formData.contactNumber}
                </div>
                <div className="summary-item">
                  <strong>Interests:</strong>
                  <div className="interests-summary">
                    {formData.interests.map(interest => (
                      <span key={interest} className="interest-tag">{interest}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="ready-message">
                <p>You're ready to explore exciting events!</p>
              </div>
            </div>
          )}

          {error && <p className="error-message">{error}</p>}
        </div>

        {/* Footer */}
        <div className="onboarding-footer">
          <button 
            onClick={handleSkip} 
            className="btn-secondary"
            disabled={loading}
          >
            Skip for now
          </button>

          <div className="footer-actions">
            {step > 1 && (
              <button 
                onClick={handleBack} 
                className="btn-back"
                disabled={loading}
              >
                Back
              </button>
            )}
            
            {step < totalSteps ? (
              <button 
                onClick={handleNext} 
                className="btn-primary"
                disabled={loading}
              >
                Next
              </button>
            ) : (
              <button 
                onClick={handleSubmit} 
                className="btn-primary"
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Complete Setup'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserOnboarding;
