const express = require('express');
const router = express.Router();
const { verifyToken, isParticipant, isOrganizer } = require('../middleware/auth');
const {
    handleCreateTeam,
    handleGetTeamDetails,
    handleGetTeamByCode,
    handleJoinTeam,
    handleGetMyTeams,
    handleGetEventTeams,
    handleDeleteTeam
} = require('../controllers/team');

// Create a new team (Team Leader) - Participant only
router.post('/create', verifyToken, isParticipant, handleCreateTeam);

// Delete team (Team Leader only) - Before registration deadline
router.delete('/:teamId', verifyToken, isParticipant, handleDeleteTeam);

// Get team details by ID - Members and Organizer
router.get('/:teamId', verifyToken, handleGetTeamDetails);

// Get team by invite code - Public for joining
router.get('/code/:inviteCode', verifyToken, handleGetTeamByCode);

// Join team via invite code - Participant only
router.post('/join', verifyToken, isParticipant, handleJoinTeam);

// Get all teams for logged-in user - Participant only
router.get('/my/teams', verifyToken, isParticipant, handleGetMyTeams);

// Get all teams for an event - Organizer only
router.get('/event/:eventId/teams', verifyToken, isOrganizer, handleGetEventTeams);

module.exports = router;
