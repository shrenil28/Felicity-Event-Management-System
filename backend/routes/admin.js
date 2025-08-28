const express = require('express');
const adminRouter = express.Router();
const { 
    handleCreateOrganizer, 
    handleGetAllOrganizers, 
    handleDeleteOrganizer, 
    handleToggleOrganizerStatus,
    handleGetAdminDashboard,
    handleGetPasswordResetRequests,
    handleApprovePasswordReset,
    handleRejectPasswordReset
} = require('../controllers/admin');
const { protect, authorize } = require('../middleware/auth');

// Admin Dashboard with statistics
adminRouter.get('/dashboard', protect, authorize('Admin'), handleGetAdminDashboard);

// Requirement: Admin has exclusive privileges to create organizers
adminRouter.post('/create-organizer', protect, authorize('Admin'), handleCreateOrganizer);

// Get all organizers (for Admin dashboard listing)
adminRouter.get('/organizers', protect, authorize('Admin'), handleGetAllOrganizers);

// Admin Route for toggling active status
adminRouter.patch('/toggle-organizer/:id', protect, authorize('Admin'), handleToggleOrganizerStatus);

// Admin Route for permanent deletion
adminRouter.delete('/delete-organizer/:id', protect, authorize('Admin'), handleDeleteOrganizer);

// Password Reset Management Routes
adminRouter.get('/password-resets', protect, authorize('Admin'), handleGetPasswordResetRequests);
adminRouter.post('/password-resets/:id/approve', protect, authorize('Admin'), handleApprovePasswordReset);
adminRouter.post('/password-resets/:id/reject', protect, authorize('Admin'), handleRejectPasswordReset);

module.exports = adminRouter;