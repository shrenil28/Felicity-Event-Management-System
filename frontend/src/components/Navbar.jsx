// Navigation Bar Component with responsive sidebar
import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { chatAPI } from '../utils/api';
import '../styles/Navbar.css';

const Navbar = () => {
  const { user, isAuthenticated, logout, isAdmin, isOrganizer, isParticipant } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [totalUnread, setTotalUnread] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Prevent body scroll when sidebar is open
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  // Poll unread counts for participants
  useEffect(() => {
    if (!isAuthenticated || !isParticipant) return;

    const fetchUnread = async () => {
      try {
        const res = await chatAPI.getUnreadCounts();
        const counts = res.data.unreadCounts || {};
        const total = Object.values(counts).reduce((sum, c) => sum + c, 0);
        setTotalUnread(total);
      } catch {
        // Ignore errors silently
      }
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 15000);
    return () => clearInterval(interval);
  }, [isAuthenticated, isParticipant]);

  const handleLogout = async () => {
    try {
      setSidebarOpen(false);
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const navLinks = () => {
    if (!isAuthenticated) {
      return (
        <>
          <li><Link to="/login" className="navbar-link">Login</Link></li>
          <li><Link to="/register" className="navbar-link btn-register">Register</Link></li>
        </>
      );
    }

    return (
      <>
        {isParticipant && (
          <>
            <li><Link to="/" className="navbar-link">Events</Link></li>
            <li><Link to="/organizers" className="navbar-link">Organizers</Link></li>
            <li><Link to="/my-events" className="navbar-link">
              My Events
              {totalUnread > 0 && (
                <span className="unread-badge">{totalUnread > 99 ? '99+' : totalUnread}</span>
              )}
            </Link></li>
            <li><Link to="/profile" className="navbar-link">Profile</Link></li>
          </>
        )}

        {isOrganizer && (
          <>
            <li><Link to="/organizer/dashboard" className="navbar-link">Dashboard</Link></li>
            <li><Link to="/organizer/create-event" className="navbar-link">Create Event</Link></li>
            <li><Link to="/profile" className="navbar-link">Profile</Link></li>
          </>
        )}

        {isAdmin && (
          <>
            <li><Link to="/admin/dashboard" className="navbar-link">Dashboard</Link></li>
            <li><Link to="/admin/organizers" className="navbar-link">Manage Organizers</Link></li>
            <li><Link to="/admin/password-resets" className="navbar-link">Password Resets</Link></li>
          </>
        )}

        <li className="navbar-user">
          <span className="user-name">{user.firstName || user.organizerName || 'User'}</span>
          <span className="user-role">{user.role}</span>
        </li>

        <li>
          <button onClick={handleLogout} className="navbar-link btn-logout">
            Logout
          </button>
        </li>
      </>
    );
  };

  return (
    <>
      <nav className="navbar">
        <div className="navbar-container">
          <Link to="/" className="navbar-logo">
            Felicity
          </Link>

          {/* Desktop menu */}
          <ul className="navbar-menu navbar-desktop">
            {navLinks()}
          </ul>

          {/* Hamburger button for mobile */}
          <button
            className={`hamburger ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle menu"
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>
      </nav>

      {/* Mobile sidebar overlay */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Mobile sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'active' : ''}`}>
        <div className="sidebar-header">
          <Link to="/" className="sidebar-logo" onClick={() => setSidebarOpen(false)}>
            Felicity
          </Link>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)}>✕</button>
        </div>
        <ul className="sidebar-menu">
          {navLinks()}
        </ul>
      </aside>
    </>
  );
};

export default Navbar;
