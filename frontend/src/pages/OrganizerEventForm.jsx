// Organizer Create/Edit Event Page
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { eventAPI } from '../utils/api';
import '../styles/OrganizerEvents.css';

const OrganizerEventForm = () => {
  const { id } = useParams(); // If editing
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [currentStatus, setCurrentStatus] = useState('Draft');
  // null = not yet fetched (editing), 0 = no regs (creating or fetched), >0 = locked
  const [registrationCount, setRegistrationCount] = useState(isEditing ? null : 0);

  const [eventData, setEventData] = useState({
    name: '',
    description: '',
    eventType: 'Normal',
    eligibility: '',
    registrationDeadline: '',
    startDate: '',
    endDate: '',
    registrationLimit: '',
    registrationFee: 0,
    tags: '',
    customForm: [],
    isTeamBased: false,
    minTeamSize: 1,
    maxTeamSize: 4,
    merchandiseDetails: {
      items: []
    }
  });

  useEffect(() => {
    if (isEditing) fetchEvent();
  }, [id]);

  // Convert UTC ISO string to local datetime-local input value (YYYY-MM-DDTHH:MM)
  const toLocalDatetime = (isoString) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const fetchEvent = async () => {
    try {
      const response = await eventAPI.getEventById(id);
      const ev = response.data.event;
      setCurrentStatus(ev.status);
      setEventData({
        name: ev.name || '',
        description: ev.description || '',
        eventType: ev.eventType || 'Normal',
        eligibility: ev.eligibility || '',
        registrationDeadline: toLocalDatetime(ev.registrationDeadline),
        startDate: toLocalDatetime(ev.startDate),
        endDate: toLocalDatetime(ev.endDate),
        registrationLimit: ev.registrationLimit || '',
        registrationFee: ev.registrationFee || 0,
        tags: ev.tags?.join(', ') || '',
        customForm: ev.customForm || [],
        isTeamBased: ev.isTeamBased || false,
        minTeamSize: ev.minTeamSize || 1,
        maxTeamSize: ev.maxTeamSize || 4,
        merchandiseDetails: ev.merchandiseDetails || { items: [] }
      });

      // Fetch registration count to determine if custom form is locked
      try {
        const regResponse = await eventAPI.getEventRegistrations(id);
        setRegistrationCount(regResponse.data.totalRegistrations ?? 0);
      } catch {
        // If we can't fetch, assume locked (safe default)
        setRegistrationCount(1);
      }

      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load event');
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setEventData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleMerchChange = (field, value) => {
    setEventData(prev => ({
      ...prev,
      merchandiseDetails: { ...prev.merchandiseDetails, [field]: value }
    }));
  };

  // Custom Form Builder
  const addFormField = () => {
    setEventData(prev => ({
      ...prev,
      customForm: [...prev.customForm, { label: '', fieldType: 'text', required: false, options: [] }]
    }));
  };

  const updateFormField = (index, field, value) => {
    const updated = [...eventData.customForm];
    updated[index] = { ...updated[index], [field]: value };
    setEventData(prev => ({ ...prev, customForm: updated }));
  };

  const removeFormField = (index) => {
    setEventData(prev => ({
      ...prev,
      customForm: prev.customForm.filter((_, i) => i !== index)
    }));
  };

  // Merchandise Items
  const addMerchItem = () => {
    setEventData(prev => ({
      ...prev,
      merchandiseDetails: {
        ...prev.merchandiseDetails,
        items: [...prev.merchandiseDetails.items, { itemName: '', color: '', quantity: '', size: '', pricePerPiece: '', purchaseLimitPerUser: '' }]
      }
    }));
  };

  const updateMerchItem = (index, field, value) => {
    const updated = [...eventData.merchandiseDetails.items];
    updated[index] = { ...updated[index], [field]: value };
    setEventData(prev => ({
      ...prev,
      merchandiseDetails: { ...prev.merchandiseDetails, items: updated }
    }));
  };

  const removeMerchItem = (index) => {
    setEventData(prev => ({
      ...prev,
      merchandiseDetails: {
        ...prev.merchandiseDetails,
        items: prev.merchandiseDetails.items.filter((_, i) => i !== index)
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      // Validate date ordering: Reg. Deadline < Start Date < End Date
      const deadline = new Date(eventData.registrationDeadline);
      const start = new Date(eventData.startDate);
      const end = new Date(eventData.endDate);

      if (deadline >= start) {
        setMessage({ type: 'error', text: 'Registration deadline must be before the start date' });
        setSaving(false);
        return;
      }
      if (start >= end) {
        setMessage({ type: 'error', text: 'Start date must be before the end date' });
        setSaving(false);
        return;
      }

      const payload = {
        ...eventData,
        tags: eventData.tags ? eventData.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        registrationLimit: eventData.registrationLimit ? Number(eventData.registrationLimit) : undefined,
        registrationFee: Number(eventData.registrationFee) || 0,
      };

      if (eventData.eventType === 'Merchandise') {
        payload.merchandiseDetails = {
          items: eventData.merchandiseDetails.items.map(item => ({
            itemName: item.itemName,
            color: item.color || undefined,
            quantity: Number(item.quantity) || 0,
            size: item.size || undefined,
            pricePerPiece: Number(item.pricePerPiece) || 0,
            purchaseLimitPerUser: Number(item.purchaseLimitPerUser) || 0
          }))
        };
      } else {
        delete payload.merchandiseDetails;
      }

      // Parse dropdown options from comma-separated strings
      if (payload.customForm) {
        payload.customForm = payload.customForm.map(field => ({
          ...field,
          options: typeof field.options === 'string'
            ? field.options.split(',').map(o => o.trim()).filter(Boolean)
            : field.options
        }));
      }



      if (isEditing) {
        await eventAPI.updateEvent(id, payload);
        setMessage({ type: 'success', text: 'Event updated successfully!' });
      } else {
        const response = await eventAPI.createEvent(payload);
        setMessage({ type: 'success', text: 'Event created successfully!' });
        // Navigate to edit page for the new event
        setTimeout(() => navigate(`/organizer/events/${response.data.event._id}/edit`), 1500);
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to save event'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      await eventAPI.updateEventStatus(id, newStatus);
      setCurrentStatus(newStatus);
      setMessage({ type: 'success', text: `Status changed to ${newStatus}` });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to update status' });
    }
  };

  if (loading) return <div className="loading">Loading event...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;

  const isDraft = currentStatus === 'Draft';
  const isPublished = currentStatus === 'Published';
  const isLocked = currentStatus === 'Ongoing' || currentStatus === 'Closed';
  const formHasRegistrations = registrationCount !== null && registrationCount > 0;

  // Editing permissions based on status
  const canEditBasicInfo = isDraft;  // Name, type, eligibility only in draft
  const canEditDescription = isDraft || isPublished;  // Description in draft and published
  const canEditDates = isDraft;  // Dates only in draft
  const canExtendDeadline = isDraft || isPublished;  // Can extend deadline in draft/published
  const canIncreaseLimit = isDraft || isPublished;  // Can increase limit in draft/published
  const canEditFee = isDraft;  // Fee only in draft
  const canEditTags = isDraft || isPublished;  // Tags in draft and published
  // Custom form: editable in Draft or Published ONLY if no registrations received yet
  const canEditCustomForm = !isLocked && !formHasRegistrations;
  const canEditMerchandise = isDraft;  // Merchandise only in draft

  return (
    <div className="container organizer-event-form-page">
      <button className="btn-back" onClick={() => navigate('/organizer/dashboard')}>← Back to Dashboard</button>

      <h1>{isEditing ? `Edit Event` : 'Create New Event'}</h1>

      {isEditing && (
        <div className="status-controls card">
          <span>Current Status: <strong className={`status-${currentStatus.toLowerCase()}`}>{currentStatus}</strong></span>
          <div className="status-buttons">
            {currentStatus === 'Draft' && (
              <button className="btn-sm btn-primary" onClick={() => handleStatusChange('Published')}>
                Publish
              </button>
            )}
            {currentStatus === 'Published' && (
              <>
                <button className="btn-sm btn-warning" onClick={() => handleStatusChange('Ongoing')}>
                  Start Event
                </button>
                <button className="btn-sm btn-danger" onClick={() => handleStatusChange('Closed')}>
                  Close
                </button>
              </>
            )}
            {currentStatus === 'Ongoing' && (
              <button className="btn-sm btn-danger" onClick={() => handleStatusChange('Closed')}>
                Close Event
              </button>
            )}
          </div>
        </div>
      )}

      {isLocked && (
        <div className="warning-message">
          {currentStatus === 'Closed' 
            ? 'This event is Closed. No changes are allowed.' 
            : `This event is ${currentStatus}. Only status changes are allowed.`}
        </div>
      )}

      {isPublished && (
        <div className="info-message">
          Published Event: You can only edit description, tags, extend deadline, and increase limits.
        </div>
      )}

      {message.text && <div className={`message ${message.type}`}>{message.text}</div>}

      <form onSubmit={handleSubmit} className="event-form card">
        <div className="form-section">
          <h2>Basic Information</h2>

          <div className="form-group">
            <label>Event Name *</label>
            <input
              type="text" name="name" value={eventData.name}
              onChange={handleChange} required disabled={!canEditBasicInfo}
            />
          </div>

          <div className="form-group">
            <label>Description *</label>
            <textarea
              name="description" value={eventData.description}
              onChange={handleChange} required rows={4} disabled={!canEditDescription}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Event Type *</label>
              <select name="eventType" value={eventData.eventType} onChange={handleChange} disabled={!canEditBasicInfo}>
                <option value="Normal">Normal</option>
                <option value="Merchandise">Merchandise</option>
              </select>
            </div>

            <div className="form-group">
              <label>Eligibility *</label>
              <select name="eligibility" value={eventData.eligibility} onChange={handleChange} required disabled={!canEditBasicInfo}>
                <option value="">Select Eligibility</option>
                <option value="IIIT">IIIT</option>
                <option value="Non-IIIT">Non-IIIT</option>
                <option value="All">All</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-section">
          <h2>Dates & Limits</h2>

          <div className="form-row">
            <div className="form-group">
              <label>Start Date *</label>
              <input type="datetime-local" name="startDate" value={eventData.startDate} onChange={handleChange} required disabled={!canEditDates} />
            </div>
            <div className="form-group">
              <label>End Date *</label>
              <input type="datetime-local" name="endDate" value={eventData.endDate} onChange={handleChange} required disabled={!canEditDates} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Registration Deadline * {isPublished && '(can only extend)'}</label>
              <input type="datetime-local" name="registrationDeadline" value={eventData.registrationDeadline} onChange={handleChange} required disabled={!canExtendDeadline} />
            </div>
            <div className="form-group">
              <label>Registration Limit {isPublished && '(can only increase)'}</label>
              <input type="number" name="registrationLimit" value={eventData.registrationLimit} onChange={handleChange} placeholder="Leave empty for unlimited" disabled={!canIncreaseLimit} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Registration Fee (₹)</label>
              <input type="number" name="registrationFee" value={eventData.registrationFee} onChange={handleChange} min="0" disabled={!canEditFee} />
            </div>
            <div className="form-group">
              <label>Tags (comma separated)</label>
              <input type="text" name="tags" value={eventData.tags} onChange={handleChange} placeholder="e.g., coding, hackathon, tech" disabled={!canEditTags} />
            </div>
          </div>
        </div>

        {/* Team-Based Registration Settings (Only for Normal Events) */}
        {eventData.eventType === 'Normal' && (
          <div className="form-section">
            <h2>Team Registration Settings</h2>
            <p className="section-hint">Enable team-based registration for hackathons or group events</p>

            <div className="form-group">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={eventData.isTeamBased}
                  onChange={(e) => setEventData(prev => ({ ...prev, isTeamBased: e.target.checked }))}
                  disabled={!canEditBasicInfo}
                />
                Enable Team-Based Registration
              </label>
            </div>

            {eventData.isTeamBased && (
              <div className="form-row">
                <div className="form-group">
                  <label>Minimum Team Size *</label>
                  <input
                    type="number"
                    min="1"
                    max={eventData.maxTeamSize || 10}
                    value={eventData.minTeamSize}
                    onChange={(e) => setEventData(prev => ({ ...prev, minTeamSize: parseInt(e.target.value) || 1 }))}
                    required
                    disabled={!canEditBasicInfo}
                  />
                </div>
                <div className="form-group">
                  <label>Maximum Team Size *</label>
                  <input
                    type="number"
                    min={eventData.minTeamSize || 1}
                    max="20"
                    value={eventData.maxTeamSize}
                    onChange={(e) => setEventData(prev => ({ ...prev, maxTeamSize: parseInt(e.target.value) || 4 }))}
                    required
                    disabled={!canEditBasicInfo}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Custom Form Builder */}
        {eventData.eventType === 'Normal' && (
          <div className="form-section">
            <h2>Custom Registration Form</h2>
            <p className="section-hint">Define custom fields for the registration form</p>

            {isEditing && formHasRegistrations && (
              <div className="warning-message">
                Registration form is locked — {registrationCount} registration{registrationCount !== 1 ? 's' : ''} already received. Form fields cannot be modified.
              </div>
            )}
            {isEditing && !isLocked && !formHasRegistrations && registrationCount === 0 && (
              <div className="info-message">
                No registrations yet — you can still edit the form fields.
              </div>
            )}

            {eventData.customForm.map((field, index) => (
              <div key={index} className="custom-field-row">
                <input
                  type="text" placeholder="Field Label"
                  value={field.label}
                  onChange={(e) => updateFormField(index, 'label', e.target.value)}
                  disabled={!canEditCustomForm}
                />
                <select
                  value={field.fieldType}
                  onChange={(e) => updateFormField(index, 'fieldType', e.target.value)}
                  disabled={!canEditCustomForm}
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="dropdown">Dropdown</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="file">File</option>
                </select>
                <label className="checkbox-inline">
                  <input
                    type="checkbox" checked={field.required}
                    onChange={(e) => updateFormField(index, 'required', e.target.checked)}
                    disabled={!canEditCustomForm}
                  />
                  Required
                </label>
                {field.fieldType === 'dropdown' && (
                  <input
                    type="text" placeholder="Options (comma separated)"
                    value={Array.isArray(field.options) ? field.options.join(', ') : field.options}
                    onChange={(e) => updateFormField(index, 'options', e.target.value)}
                    disabled={!canEditCustomForm}
                  />
                )}
                <button type="button" className="btn-remove" onClick={() => removeFormField(index)} disabled={!canEditCustomForm}>✕</button>
              </div>
            ))}

            <button type="button" className="btn-add" onClick={addFormField} disabled={!canEditCustomForm}>
              + Add Field
            </button>
          </div>
        )}

        {/* Merchandise Details */}
        {eventData.eventType === 'Merchandise' && (
          <div className="form-section">
            <h2>Merchandise Items</h2>
            <p className="section-hint">Add items available for purchase in this merchandise event</p>

            {eventData.merchandiseDetails.items.map((item, index) => (
              <div key={index} className="merch-item-card">
                <div className="merch-item-header">
                  <h4>Item #{index + 1}</h4>
                  <button type="button" className="btn-remove" onClick={() => removeMerchItem(index)} disabled={!canEditMerchandise}>✕</button>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Item Name *</label>
                    <input
                      type="text" placeholder="e.g., T-Shirt, Hoodie"
                      value={item.itemName}
                      onChange={(e) => updateMerchItem(index, 'itemName', e.target.value)}
                      required disabled={!canEditMerchandise}
                    />
                  </div>
                  <div className="form-group">
                    <label>Color</label>
                    <input
                      type="text" placeholder="e.g., Black, White"
                      value={item.color}
                      onChange={(e) => updateMerchItem(index, 'color', e.target.value)}
                      disabled={!canEditMerchandise}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Size</label>
                    <input
                      type="text" placeholder="e.g., S, M, L, XL"
                      value={item.size}
                      onChange={(e) => updateMerchItem(index, 'size', e.target.value)}
                      disabled={!canEditMerchandise}
                    />
                  </div>
                  <div className="form-group">
                    <label>Quantity *</label>
                    <input
                      type="number" min="1" placeholder="Stock quantity"
                      value={item.quantity}
                      onChange={(e) => updateMerchItem(index, 'quantity', e.target.value)}
                      required disabled={!canEditMerchandise}
                    />
                  </div>
                  <div className="form-group">
                    <label>Price Per Piece (₹) *</label>
                    <input
                      type="number" min="0" step="0.01" placeholder="Price"
                      value={item.pricePerPiece}
                      onChange={(e) => updateMerchItem(index, 'pricePerPiece', e.target.value)}
                      required disabled={!canEditMerchandise}
                    />
                  </div>
                  <div className="form-group">
                    <label>Limit Per User</label>
                    <input
                      type="number" min="0" placeholder="0 = no limit"
                      value={item.purchaseLimitPerUser}
                      onChange={(e) => updateMerchItem(index, 'purchaseLimitPerUser', e.target.value)}
                      disabled={!canEditMerchandise}
                    />
                  </div>
                </div>
              </div>
            ))}

            <button type="button" className="btn-add" onClick={addMerchItem} disabled={!canEditMerchandise}>
              + Add Item
            </button>
          </div>
        )}

        {!isLocked && (
          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={() => navigate('/organizer/dashboard')}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
};

export default OrganizerEventForm;
