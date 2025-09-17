// API utility for making HTTP requests to backend
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// ========== AUTH APIs ==========
export const authAPI = {
  login: (email, password) => api.post('/user/login', { email, password }),
  register: (userData) => api.post('/user/register', userData),
  logout: () => api.post('/user/logout'),
  getProfile: () => api.get('/user/profile'),
  editProfile: (data) => api.put('/user/edit-profile', data),
  changePassword: (oldPassword, newPassword, confirmPassword) =>
    api.post('/user/change-password', { oldPassword, newPassword, confirmPassword }),
  requestPasswordReset: (reason) =>
    api.post('/user/request-password-reset', { reason }),
  getPasswordResetStatus: () =>
    api.get('/user/password-reset-status'),
};

// ========== EVENT APIs ==========
export const eventAPI = {
  getAllEvents: (params) => api.get('/event/searched-events', { params }),
  getEventById: (id) => api.get(`/event/${id}`),
  getTrendingEvents: () => api.get('/event/trending'),
  getOrganizerPublicEvents: (id, params) => api.get(`/event/organizer/${id}/events`, { params }),
  createEvent: (eventData) => api.post('/event/create', eventData),
  updateEvent: (id, eventData) => api.put(`/event/update/${id}`, eventData),
  updateEventStatus: (id, status) => api.put(`/event/update-status/${id}`, { status }),
  getOrganizerDashboard: () => api.get('/event/dashboard'),
  getOrganizerEvents: () => api.get('/event/organizer-events'),
  getEventAnalytics: (id) => api.get(`/event/${id}/analytics`),
  getEventRegistrations: (id, params) =>
    api.get(`/event/${id}/registrations`, { params }),
  exportRegistrations: (id) =>
    api.get(`/event/${id}/registrations/export`, { responseType: 'blob' }),
};

// ========== REGISTRATION APIs ==========
export const registrationAPI = {
  registerForEvent: (eventID, formData, teamName) =>
    api.post('/event/register', { eventID, formData, teamName }),
  getMyRegistrations: (filter) =>
    api.get('/user/my-registrations', { params: filter ? { filter } : {} }),
  cancelRegistration: (registrationId) =>
    api.delete(`/user/cancel-registration/${registrationId}`),
};

// ========== ORGANIZER APIs ==========
export const organizerAPI = {
  getAllOrganizers: () => api.get('/user/organizers'),
  getOrganizerById: (id) => api.get(`/user/organizers/${id}`),
  followOrganizer: (clubId) => api.post('/user/follow-club', { clubId }),
  unfollowOrganizer: (clubId) => api.post('/user/unfollow-club', { clubId }),
};

// ========== ADMIN APIs ==========
export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  createOrganizer: (data) => api.post('/admin/create-organizer', data),
  getOrganizers: () => api.get('/admin/organizers'),
  toggleOrganizer: (id) => api.patch(`/admin/toggle-organizer/${id}`),
  deleteOrganizer: (id) => api.delete(`/admin/delete-organizer/${id}`),
  getPasswordResets: (status) =>
    api.get('/admin/password-resets', { params: status ? { status } : {} }),
  approvePasswordReset: (id, adminNote) =>
    api.post(`/admin/password-resets/${id}/approve`, { adminNote }),
  rejectPasswordReset: (id, adminNote) =>
    api.post(`/admin/password-resets/${id}/reject`, { adminNote }),
};

// ========== TEAM APIs ==========
export const teamAPI = {
  createTeam: (eventID, teamName, teamSize, formData) =>
    api.post('/team/create', { eventID, teamName, teamSize, formData }),
  getTeamDetails: (teamId) => api.get(`/team/${teamId}`),
  getTeamByCode: (inviteCode) => api.get(`/team/code/${inviteCode}`),
  joinTeam: (inviteCode, formData) =>
    api.post('/team/join', { inviteCode, formData }),
  getMyTeams: () => api.get('/team/my/teams'),
  getEventTeams: (eventId) => api.get(`/team/event/${eventId}/teams`),
  deleteTeam: (teamId) => api.delete(`/team/${teamId}`),
};

// ========== ATTENDANCE APIs ==========
export const attendanceAPI = {
  scanAttendance: (qrData, method) =>
    api.post('/attendance/scan', { qrData, method }),
  manualAttendance: (registrationID, reason, notes) =>
    api.post('/attendance/manual', { registrationID, reason, notes }),
  getDashboard: (eventId) =>
    api.get(`/attendance/event/${eventId}/dashboard`),
  exportCSV: (eventId) =>
    api.get(`/attendance/event/${eventId}/export`, { responseType: 'blob' }),
  undoAttendance: (attendanceId) =>
    api.delete(`/attendance/${attendanceId}`),
};

// ========== FEEDBACK APIs ==========
export const feedbackAPI = {
  submitFeedback: (eventID, rating, comment) =>
    api.post('/feedback/submit', { eventID, rating, comment }),
  getMyFeedback: (eventId) =>
    api.get(`/feedback/my/${eventId}`),
  getEventFeedback: (eventId, rating) =>
    api.get(`/feedback/event/${eventId}`, { params: rating ? { rating } : {} }),
};

// ========== CHAT APIs ==========
export const chatAPI = {
  getMessages: (teamId, before) =>
    api.get(`/chat/${teamId}/messages`, { params: before ? { before } : {} }),
  getUnreadCounts: () =>
    api.get('/chat/unread'),
  uploadFile: (teamId, formData) =>
    api.post(`/chat/${teamId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export default api;
