const Team = require('../models/team');
const Event = require('../models/event');
const Registration = require('../models/registration');
const User = require('../models/user');
const { sendTicketEmail } = require('../utils/email');
const QRCode = require('qrcode');

// Generate unique 6-character invite code
function generateInviteCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excluding confusing chars like I, O, 0, 1
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

// Create a new team (Team Leader)
async function handleCreateTeam(req, res) {
    const userId = req.user.id;
    const { eventID, teamName, teamSize, formData } = req.body;

    try {
        // Verify user is a participant
        const user = await User.findById(userId);
        if (!user || user.role !== 'Participant') {
            return res.status(403).json({ error: 'Only participants can create teams' });
        }

        // Verify event exists and is team-based
        const event = await Event.findById(eventID);
        if (!event) {
            return res.status(404).json({ error: 'Event not found' });
        }

        if (!event.isTeamBased) {
            return res.status(400).json({ error: 'This event is not team-based' });
        }

        if (event.status !== 'Published') {
            return res.status(400).json({ error: 'Event is not published yet' });
        }

        // Check registration deadline
        if (new Date() > event.registrationDeadline) {
            return res.status(400).json({ error: 'Registration deadline has passed' });
        }

        // Validate team size
        if (teamSize < event.minTeamSize || teamSize > event.maxTeamSize) {
            return res.status(400).json({ 
                error: `Team size must be between ${event.minTeamSize} and ${event.maxTeamSize}` 
            });
        }

        // Check if user already has a team for this event
        const existingTeam = await Team.findOne({
            eventID,
            'members.userID': userId
        });

        if (existingTeam) {
            return res.status(400).json({ error: 'You are already part of a team for this event' });
        }

        // Check if user already has individual registration
        const existingRegistration = await Registration.findOne({
            eventID,
            participantID: userId,
            status: { $in: ['Confirmed', 'Waitlisted'] }
        });

        if (existingRegistration) {
            return res.status(400).json({ error: 'You are already registered individually for this event' });
        }

        // Generate unique invite code
        let inviteCode;
        let codeExists = true;
        while (codeExists) {
            inviteCode = generateInviteCode();
            const existing = await Team.findOne({ inviteCode });
            codeExists = !!existing;
        }

        // Create team
        const team = new Team({
            teamName,
            eventID,
            teamLeaderID: userId,
            maxTeamSize: teamSize,
            inviteCode,
            members: [{
                userID: userId,
                status: 'accepted',
                joinedAt: new Date()
            }],
            status: teamSize === 1 ? 'Complete' : 'Incomplete'
        });

        await team.save();

        // Create registration for team leader
        const registration = new Registration({
            eventID,
            participantID: userId,
            formData,
            teamName,
            teamID: team._id,
            isTeamLeader: true,
            status: teamSize === 1 ? 'Confirmed' : 'Pending' // Pending until team is complete
        });

        await registration.save();

        // If team size is 1, generate ticket immediately
        if (teamSize === 1) {
            try {
                // Generate QR code
                const qrData = JSON.stringify({
                    ticketID: registration.ticketID,
                    eventID: eventID.toString(),
                    participantID: userId.toString(),
                    teamName
                });
                const qrCodeDataURL = await QRCode.toDataURL(qrData);

                // Populate event and user data
                await registration.populate('eventID');
                await registration.populate('participantID');
                await registration.eventID.populate('organizerID');

                // Send email
                await sendTicketEmail({
                    to: user.email,
                    participantName: `${user.firstName} ${user.lastName}`,
                    event: registration.eventID,
                    ticketID: registration.ticketID,
                    qrCodeDataURL,
                    teamName,
                    registrationDate: registration.registrationDate.toLocaleDateString('en-IN')
                });
            } catch (emailError) {
                console.warn('Failed to send ticket email:', emailError.message);
            }
        }

        // Populate team data for response
        await team.populate('members.userID', 'firstName lastName email');
        await team.populate('eventID', 'name');

        return res.status(201).json({
            message: 'Team created successfully',
            team,
            inviteCode,
            inviteLink: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/events/${eventID}/team/${inviteCode}`
        });

    } catch (error) {
        console.error('Create team error:', error);
        if (error.code === 11000) {
            return res.status(409).json({ error: "A team with this name already exists for this event." });
        }
        return res.status(500).json({ error: "Failed to create team. Please try again." });
    }
}

async function handleGetTeamDetails(req, res) {
    const { teamId } = req.params;
    const userId = req.user.id;

    try {
        const team = await Team.findById(teamId)
            .populate('members.userID', 'firstName lastName email')
            .populate('eventID', 'name eventType startDate endDate')
            .populate('teamLeaderID', 'firstName lastName email');

        if (!team) {
            return res.status(404).json({ error: 'Team not found' });
        }

        // Check if user is part of the team or event organizer
        const isMember = team.members.some(m => m.userID._id.toString() === userId);
        const event = await Event.findById(team.eventID);
        const isOrganizer = event && event.organizerID.toString() === userId;

        if (!isMember && !isOrganizer) {
            return res.status(403).json({ error: 'Access denied' });
        }

        return res.status(200).json({ team });

    } catch (error) {
        console.error('Get team details error:', error);
        return res.status(500).json({ error: "Failed to fetch team details" });
    }
}

async function handleGetTeamByCode(req, res) {
    const { inviteCode } = req.params;

    try {
        const team = await Team.findOne({ inviteCode: inviteCode.toUpperCase() })
            .populate('members.userID', 'firstName lastName email')
            .populate('eventID', 'name eventType startDate endDate minTeamSize maxTeamSize')
            .populate('teamLeaderID', 'firstName lastName email');

        if (!team) {
            return res.status(404).json({ error: 'Invalid invite code' });
        }

        if (team.status === 'Complete') {
            return res.status(400).json({ error: 'Team is already complete' });
        }

        return res.status(200).json({ team });

    } catch (error) {
        console.error('Get team by code error:', error);
        return res.status(500).json({ error: "Failed to fetch team information" });
    }
}

// Join team via invite code
async function handleJoinTeam(req, res) {
    const userId = req.user.id;
    const { inviteCode, formData } = req.body;

    try {
        // Verify user is a participant
        const user = await User.findById(userId);
        if (!user || user.role !== 'Participant') {
            return res.status(403).json({ error: 'Only participants can join teams' });
        }

        // Find team
        const team = await Team.findOne({ inviteCode: inviteCode.toUpperCase() })
            .populate('eventID');

        if (!team) {
            return res.status(404).json({ error: 'Invalid invite code' });
        }

        if (team.status === 'Complete') {
            return res.status(400).json({ error: 'Team is already complete' });
        }

        if (team.isFull) {
            return res.status(400).json({ error: 'Team is already full' });
        }

        // Check if user is already in team
        const alreadyMember = team.members.some(m => m.userID.toString() === userId);
        if (alreadyMember) {
            return res.status(400).json({ error: 'You are already a member of this team' });
        }

        // Check if user has another team for this event
        const otherTeam = await Team.findOne({
            eventID: team.eventID,
            'members.userID': userId,
            _id: { $ne: team._id }
        });

        if (otherTeam) {
            return res.status(400).json({ error: 'You are already part of another team for this event' });
        }

        // Check if user has individual registration
        const existingRegistration = await Registration.findOne({
            eventID: team.eventID,
            participantID: userId,
            status: { $in: ['Confirmed', 'Waitlisted'] }
        });

        if (existingRegistration) {
            return res.status(400).json({ error: 'You are already registered individually for this event' });
        }

        // Check registration deadline
        if (new Date() > team.eventID.registrationDeadline) {
            return res.status(400).json({ error: 'Registration deadline has passed' });
        }

        // Add member to team
        team.members.push({
            userID: userId,
            status: 'accepted',
            joinedAt: new Date()
        });

        // Check if team is now complete
        const isComplete = team.checkCompletion();
        await team.save();

        // Create registration for new member
        const registration = new Registration({
            eventID: team.eventID,
            participantID: userId,
            formData,
            teamName: team.teamName,
            teamID: team._id,
            isTeamLeader: false,
            status: isComplete ? 'Confirmed' : 'Pending'
        });

        await registration.save();

        // If team is complete, generate tickets for all members
        if (isComplete) {
            await generateTeamTickets(team);
        }

        // Populate team data
        await team.populate('members.userID', 'firstName lastName email');
        await team.populate('teamLeaderID', 'firstName lastName email');

        return res.status(200).json({
            message: isComplete ? 'Team complete! Tickets sent to all members.' : 'Successfully joined team',
            team,
            isComplete
        });

    } catch (error) {
        console.error('Join team error:', error);
        return res.status(500).json({ error: "Failed to join team. Please try again." });
    }
}

// Generate tickets for all team members when team is complete
async function generateTeamTickets(team) {
    try {
        console.log(`Generating tickets for complete team: ${team.teamName}`);

        // Get all registrations for this team
        const registrations = await Registration.find({ teamID: team._id })
            .populate('eventID')
            .populate('participantID');

        console.log(`Found ${registrations.length} registrations for team ${team.teamName}`);

        if (registrations.length === 0) {
            console.error('No registrations found for this team!');
            return;
        }

        // Ensure event has organizer populated (use _id if eventID is already populated)
        const eventId = team.eventID._id || team.eventID;
        const event = await Event.findById(eventId).populate('organizerID');

        if (!event) {
            console.error('Event not found!');
            return;
        }

        console.log(`Sending emails to ${registrations.length} team members...`);

        for (const registration of registrations) {
            console.log(` Processing ${registration.participantID.email}...`);
            
            // Update status to Confirmed
            registration.status = 'Confirmed';
            await registration.save();

            // Generate QR code
            const qrData = JSON.stringify({
                ticketID: registration.ticketID,
                eventID: registration.eventID._id.toString(),
                participantID: registration.participantID._id.toString(),
                teamName: team.teamName
            });

            const qrCodeDataURL = await QRCode.toDataURL(qrData);

            // Set populated event with organizer
            registration.eventID = event;

            // Send email with ticket
            try {
                await sendTicketEmail({
                    to: registration.participantID.email,
                    participantName: `${registration.participantID.firstName} ${registration.participantID.lastName}`,
                    event: registration.eventID,
                    ticketID: registration.ticketID,
                    qrCodeDataURL,
                    teamName: team.teamName,
                    registrationDate: registration.registrationDate.toLocaleDateString('en-IN')
                });

                console.log(`Ticket sent to ${registration.participantID.email}`);
            } catch (emailError) {
                console.error(`Failed to send ticket to ${registration.participantID.email}:`, emailError.message);
                console.error('   Full error:', emailError);
            }
        }

        console.log(`All team tickets generated for ${team.teamName}`);

    } catch (error) {
        console.error('Generate team tickets error:', error);
        throw error;
    }
}

// Get all teams for a user (participant view)
async function handleGetMyTeams(req, res) {
    const userId = req.user.id;

    try {
        const teams = await Team.find({ 'members.userID': userId })
            .populate('eventID', 'name eventType startDate endDate status')
            .populate('teamLeaderID', 'firstName lastName email')
            .populate('members.userID', 'firstName lastName email')
            .sort({ createdAt: -1 });

        return res.status(200).json({ teams });

    } catch (error) {
        console.error('Get my teams error:', error);
        return res.status(500).json({ error: "Failed to fetch your teams" });
    }
}

// Get all teams for an event (organizer view)
async function handleGetEventTeams(req, res) {
    const { eventId } = req.params;
    const userId = req.user.id;

    try {
        // Verify event exists and user is the organizer
        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({ error: 'Event not found' });
        }

        if (event.organizerID.toString() !== userId) {
            return res.status(403).json({ error: 'Access denied' });
        }

        const teams = await Team.find({ eventID: eventId })
            .populate('teamLeaderID', 'firstName lastName email')
            .populate('members.userID', 'firstName lastName email')
            .sort({ createdAt: -1 });

        // Get statistics
        const stats = {
            totalTeams: teams.length,
            completeTeams: teams.filter(t => t.status === 'Complete').length,
            incompleteTeams: teams.filter(t => t.status === 'Incomplete').length,
            totalParticipants: teams.reduce((sum, t) => sum + t.members.length, 0)
        };

        return res.status(200).json({ teams, stats });

    } catch (error) {
        console.error('Get event teams error:', error);
        return res.status(500).json({ error: "Failed to fetch event teams" });
    }
}

// Delete team (Team Leader only, before registration deadline)
async function handleDeleteTeam(req, res) {
    const { teamId } = req.params;
    const userId = req.user.id;

    try {
        // Find team
        const team = await Team.findById(teamId).populate('eventID');
        
        if (!team) {
            return res.status(404).json({ error: 'Team not found' });
        }

        // Verify user is the team leader
        if (team.teamLeaderID.toString() !== userId) {
            return res.status(403).json({ error: 'Only the team leader can delete the team' });
        }

        // Check if team is already complete
        if (team.status === 'Complete') {
            return res.status(400).json({ error: 'Cannot delete a completed team. Tickets have been issued.' });
        }

        // Check registration deadline
        if (new Date() > team.eventID.registrationDeadline) {
            return res.status(400).json({ error: 'Cannot delete team after registration deadline' });
        }

        // Delete all registrations associated with this team
        await Registration.deleteMany({ teamID: team._id });

        // Delete the team
        await Team.findByIdAndDelete(teamId);

        console.log(`Team "${team.teamName}" deleted by leader`);

        return res.status(200).json({ 
            message: 'Team deleted successfully',
            deletedMembers: team.members.length
        });

    } catch (error) {
        console.error('Delete team error:', error);
        return res.status(500).json({ error: "Failed to delete team" });
    }
}

module.exports = {
    handleCreateTeam,
    handleGetTeamDetails,
    handleGetTeamByCode,
    handleJoinTeam,
    handleGetMyTeams,
    handleGetEventTeams,
    handleDeleteTeam
};
