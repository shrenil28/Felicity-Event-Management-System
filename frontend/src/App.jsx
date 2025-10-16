/**
 * Felicity Event Management System — React Application
 * Main routing configuration with role-based protected routes
 * @author Shrenil Patel
 */
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

// Pages - Participant
import Login from './pages/Login';
import Register from './pages/Register';
import EventsList from './pages/EventsList';
import EventDetail from './pages/EventDetail';
import OrganizersList from './pages/OrganizersList';
import OrganizerDetail from './pages/OrganizerDetail';
import MyEvents from './pages/MyEvents';
import Profile from './pages/Profile';
import TeamDashboard from './pages/TeamDashboard';
import TeamInvite from './pages/TeamInvite';
import TeamChat from './pages/TeamChat';

// Pages - Organizer
import OrganizerDashboard from './pages/OrganizerDashboard';
import OrganizerEventForm from './pages/OrganizerEventForm';
import OrganizerRegistrations from './pages/OrganizerRegistrations';
import OrganizerEventAnalytics from './pages/OrganizerEventAnalytics';
import QRScanner from './pages/QRScanner';
import AttendanceDashboard from './pages/AttendanceDashboard';
import OrganizerFeedback from './pages/OrganizerFeedback';

// Pages - Admin
import AdminDashboard from './pages/AdminDashboard';
import AdminOrganizers from './pages/AdminOrganizers';
import AdminPasswordResets from './pages/AdminPasswordResets';

function App() {
  const { isAuthenticated, loading, user } = useAuth();

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '1.5rem',
        color: '#667eea'
      }}>
        Loading Felicity...
      </div>
    );
  }

  return (
    <>
      <Navbar />
      
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={isAuthenticated ? (
          user?.role === 'Admin' ? <Navigate to="/admin/dashboard" /> :
          user?.role === 'Organizer' ? <Navigate to="/organizer/dashboard" /> :
          <Navigate to="/" />
        ) : <Login />} />
        <Route path="/register" element={isAuthenticated ? <Navigate to="/" /> : <Register />} />

        {/* Protected Routes - Participant */}
        <Route path="/" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <EventsList />
          </ProtectedRoute>
        } />

        <Route path="/event/:id" element={
          <ProtectedRoute allowedRoles={['Participant', 'Organizer', 'Admin']}>
            <EventDetail />
          </ProtectedRoute>
        } />

        <Route path="/organizers" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <OrganizersList />
          </ProtectedRoute>
        } />

        <Route path="/organizer/:id" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <OrganizerDetail />
          </ProtectedRoute>
        } />

        <Route path="/my-events" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <MyEvents />
          </ProtectedRoute>
        } />

        <Route path="/my-registrations" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <MyEvents />
          </ProtectedRoute>
        } />

        <Route path="/profile" element={
          <ProtectedRoute allowedRoles={['Participant', 'Organizer']}>
            <Profile />
          </ProtectedRoute>
        } />

        {/* Team Routes - Participant */}
        <Route path="/team/:teamId" element={
          <ProtectedRoute allowedRoles={['Participant', 'Organizer']}>
            <TeamDashboard />
          </ProtectedRoute>
        } />

        <Route path="/team/:teamId/chat" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <TeamChat />
          </ProtectedRoute>
        } />

        <Route path="/team/join/:inviteCode" element={
          <ProtectedRoute allowedRoles={['Participant']}>
            <TeamInvite />
          </ProtectedRoute>
        } />

        {/* Protected Routes - Organizer */}
        <Route path="/organizer/dashboard" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <OrganizerDashboard />
          </ProtectedRoute>
        } />

        <Route path="/organizer/create-event" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <OrganizerEventForm />
          </ProtectedRoute>
        } />

        <Route path="/organizer/events/:id/edit" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <OrganizerEventForm />
          </ProtectedRoute>
        } />

        <Route path="/organizer/events/:id/registrations" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <OrganizerRegistrations />
          </ProtectedRoute>
        } />

        <Route path="/organizer/events/:id/analytics" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <OrganizerEventAnalytics />
          </ProtectedRoute>
        } />

        <Route path="/organizer/events/:eventId/scanner" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <QRScanner />
          </ProtectedRoute>
        } />

        <Route path="/organizer/events/:eventId/attendance" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <AttendanceDashboard />
          </ProtectedRoute>
        } />

        <Route path="/organizer/events/:eventId/feedback" element={
          <ProtectedRoute allowedRoles={['Organizer']}>
            <OrganizerFeedback />
          </ProtectedRoute>
        } />

        {/* Protected Routes - Admin */}
        <Route path="/admin/dashboard" element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        } />

        <Route path="/admin/organizers" element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminOrganizers />
          </ProtectedRoute>
        } />

        <Route path="/admin/password-resets" element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminPasswordResets />
          </ProtectedRoute>
        } />

        {/* 404 */}
        <Route path="*" element={
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <h1>404 - Page Not Found</h1>
            <p>The page you&apos;re looking for doesn&apos;t exist.</p>
          </div>
        } />
      </Routes>
    </>
  );
}

export default App;
