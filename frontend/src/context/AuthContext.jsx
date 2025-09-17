// Authentication Context - Manages user state across the entire app
import { createContext, useState, useContext, useEffect } from 'react';
import { authAPI } from '../utils/api';

// Create context
const AuthContext = createContext(null);

// Custom hook to use auth context (makes it easier to access)
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

// AuthProvider component - wraps entire app
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); // Current logged-in user
  const [loading, setLoading] = useState(true); // Loading state

  // Check if user is already logged in (on app load)
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await authAPI.getProfile();
      setUser(response.data);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  // Login function
  const login = async (email, password) => {
    const response = await authAPI.login(email, password);
    setUser(response.data.user);
    return response.data;
  };

  // Register function
  const register = async (userData) => {
    const response = await authAPI.register(userData);
    setUser(response.data.user);
    return response.data;
  };

  // Logout function
  const logout = async () => {
    await authAPI.logout();
    setUser(null);
  };

  // Value provided to all components
  const value = {
    user,
    setUser,
    login,
    register,
    logout,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'Admin',
    isOrganizer: user?.role === 'Organizer',
    isParticipant: user?.role === 'Participant',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
