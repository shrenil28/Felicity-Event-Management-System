const express = require('express');
const eventRouter = express.Router();
const { protect, authorize, optionalAuth } = require('../middleware/auth.js');
const { handleCreateEvent , handleGetOrganizerEvents , handleGetOrganizerDashboard, handleGetEventAnalytics, handleGetOrganizerPublicEvents, handleGetSearchedEvents , handleUpdateEvent , handleUpdateEventStatus , handleGetTrendingEvents , handleGetEventById  } = require('../controllers/event.js');
const { handleRegisterForEvent , handleGetEventRegistrations, handleExportRegistrations, handleCancelRegistration} = require('../controllers/registration.js');

// ===== STATIC ROUTES FIRST (before /:id wildcard) =====

// Public Routes
eventRouter.get('/searched-events', handleGetSearchedEvents);
eventRouter.get('/trending', handleGetTrendingEvents);
eventRouter.get('/organizer/:id/events', handleGetOrganizerPublicEvents);

// Organizer Routes (static paths)
eventRouter.get('/dashboard', protect, authorize('Organizer'), handleGetOrganizerDashboard);
eventRouter.post('/create', protect, authorize('Organizer'), handleCreateEvent);
eventRouter.get('/organizer-events', protect, authorize('Organizer'), handleGetOrganizerEvents);
eventRouter.put('/update/:id', protect, authorize('Organizer'), handleUpdateEvent);
eventRouter.put('/update-status/:id', protect, authorize('Organizer'), handleUpdateEventStatus);

// Participant Routes (static paths)
eventRouter.post('/register', protect, authorize('Participant'), handleRegisterForEvent);
eventRouter.delete('/cancel-registration/:registrationId', protect, authorize('Participant'), handleCancelRegistration);

// ===== WILDCARD ROUTES LAST =====

// Organizer: analytics, registrations, export (/:id/...)
eventRouter.get('/:id/analytics', protect, authorize('Organizer'), handleGetEventAnalytics);
eventRouter.get('/:id/registrations/export', protect, authorize('Organizer'), handleExportRegistrations);
eventRouter.get('/:id/registrations', protect, authorize('Organizer'), handleGetEventRegistrations);

// Public: get event by ID (MUST be last) - with optional auth to allow organizers to view their drafts
eventRouter.get('/:id', optionalAuth, handleGetEventById);

module.exports = eventRouter;