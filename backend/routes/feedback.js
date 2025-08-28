const express = require('express');
const feedbackRouter = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
    handleSubmitFeedback,
    handleGetMyFeedback,
    handleGetEventFeedback
} = require('../controllers/feedback');

// Participant: submit / update feedback
feedbackRouter.post('/submit', protect, authorize('Participant'), handleSubmitFeedback);

// Participant: get own feedback for an event
feedbackRouter.get('/my/:eventId', protect, authorize('Participant'), handleGetMyFeedback);

// Organizer: get aggregated feedback for their event (anonymous)
feedbackRouter.get('/event/:eventId', protect, authorize('Organizer'), handleGetEventFeedback);

module.exports = feedbackRouter;
