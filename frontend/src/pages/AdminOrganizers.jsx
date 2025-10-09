// Admin Organizer Management - Create, list, toggle, delete organizers
import { useState, useEffect } from 'react';
import { adminAPI } from '../utils/api';
import '../styles/AdminOrganizers.css';

const AdminOrganizers = () => {
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  // Create Organizer Form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [formData, setFormData] = useState({
    organizerName: '',
    contactEmail: '',
    description: '',
    category: '',
    contactNumber: ''
  });

  useEffect(() => {
    fetchOrganizers();
  }, []);

  const fetchOrganizers = async () => {
    try {
      const response = await adminAPI.getOrganizers();
      setOrganizers(response.data || []);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load organizers');
      setLoading(false);
    }
  };

  const handleFormChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleCreateOrganizer = async (e) => {
    e.preventDefault();
    setCreating(true);
    setMessage({ type: '', text: '' });
    setCredentials(null);

    try {
      const response = await adminAPI.createOrganizer(formData);
      setCredentials(response.data.credentials);
      setMessage({ type: 'success', text: response.data.message });
      setFormData({ organizerName: '', contactEmail: '', description: '', category: '', contactNumber: '' });
      fetchOrganizers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to create organizer' });
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      const response = await adminAPI.toggleOrganizer(id);
      setMessage({ type: 'success', text: response.data.message });
      fetchOrganizers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to toggle status' });
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to permanently delete organizer "${name}"? This will also delete all their events and registrations. This cannot be undone.`)) {
      return;
    }
    try {
      const response = await adminAPI.deleteOrganizer(id);
      const details = response.data.deletedEvents || response.data.deletedRegistrations 
        ? ` (${response.data.deletedEvents || 0} events, ${response.data.deletedRegistrations || 0} registrations deleted)`
        : '';
      setMessage({ type: 'success', text: response.data.message + details });
      fetchOrganizers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to delete organizer' });
    }
  };

  if (loading) return <div className="loading">Loading organizers...</div>;

  return (
    <div className="container admin-organizers-page">
      <div className="page-header">
        <h1>Manage Organizers</h1>
        <button
          className="btn-primary"
          onClick={() => { setShowCreateForm(!showCreateForm); setCredentials(null); }}
        >
          {showCreateForm ? 'Cancel' : '+ Create Organizer'}
        </button>
      </div>

      {message.text && <div className={`message ${message.type}`}>{message.text}</div>}

      {/* Create Organizer Form */}
      {showCreateForm && (
        <div className="create-form card">
          <h2>Create New Organizer</h2>
          <form onSubmit={handleCreateOrganizer}>
            <div className="form-row">
              <div className="form-group">
                <label>Organizer Name *</label>
                <input type="text" name="organizerName" value={formData.organizerName} onChange={handleFormChange} required />
              </div>
              <div className="form-group">
                <label>Contact Email *</label>
                <input type="email" name="contactEmail" value={formData.contactEmail} onChange={handleFormChange} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Category *</label>
                <input type="text" name="category" value={formData.category} onChange={handleFormChange} placeholder="e.g., Cultural, Technical" required />
              </div>
              <div className="form-group">
                <label>Contact Number</label>
                <input type="text" name="contactNumber" value={formData.contactNumber} onChange={handleFormChange} />
              </div>
            </div>
            <div className="form-group">
              <label>Description *</label>
              <textarea name="description" value={formData.description} onChange={handleFormChange} rows={3} required />
            </div>
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating ? 'Creating...' : 'Create Organizer'}
            </button>
          </form>

          {/* Show generated credentials */}
          {credentials && (
            <div className="credentials-card">
              <h3>Organizer Credentials (Share these!)</h3>
              <div className="credential-item">
                <label>Email:</label>
                <span className="credential-value">{credentials.email}</span>
              </div>
              <div className="credential-item">
                <label>Password:</label>
                <span className="credential-value">{credentials.password}</span>
              </div>
              <p className="credential-warning">Save these credentials now! The password cannot be retrieved later.</p>
            </div>
          )}
        </div>
      )}

      {/* Organizers List */}
      {error && <div className="error-message">{error}</div>}

      <div className="organizers-table-wrapper">
        {organizers.length === 0 ? (
          <div className="no-data card">
            <p>No organizers found. Create one to get started!</p>
          </div>
        ) : (
          <table className="organizers-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Category</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizers.map(org => (
                <tr key={org._id}>
                  <td className="org-name">{org.organizerName}</td>
                  <td>{org.contactEmail || org.email}</td>
                  <td><span className="category-tag">{org.category || '—'}</span></td>
                  <td>{org.contactNumber || '—'}</td>
                  <td>
                    <span className={`status-badge ${org.isActive !== false ? 'active' : 'inactive'}`}>
                      {org.isActive !== false ? 'ACTIVE' : 'DISABLED'}
                    </span>
                  </td>
                  <td className="actions-cell">
                    <button
                      className={`btn-sm ${org.isActive !== false ? 'btn-warning' : 'btn-primary'}`}
                      onClick={() => handleToggle(org._id)}
                    >
                      {org.isActive !== false ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      className="btn-sm btn-danger"
                      onClick={() => handleDelete(org._id, org.organizerName)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminOrganizers;
