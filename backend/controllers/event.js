const Event = require('../models/event.js');
const Registration = require('../models/registration.js'); 
const User = require('../models/user.js');
const Team = require('../models/team.js');
const { sendDiscordNotification } = require('../utils/discord.js');

// Create a new event (organizer only)
async function handleCreateEvent(req, res) {
    try{
        // Validate eligibility
        const { eligibility, registrationDeadline, startDate, endDate } = req.body;
        if (!eligibility || !['IIIT', 'Non-IIIT', 'All'].includes(eligibility)) {
            return res.status(400).json({ error: "Eligibility is required and must be 'IIIT', 'Non-IIIT', or 'All'" });
        }

        // Validate date ordering: Reg. Deadline < Start Date < End Date
        const deadlineDate = new Date(registrationDeadline);
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (deadlineDate >= start) {
            return res.status(400).json({ error: 'Registration deadline must be before the start date' });
        }
        if (start >= end) {
            return res.status(400).json({ error: 'Start date must be before the end date' });
        }

        const eventData = {
            ...req.body,
            organizerID: req.user.id    // Automatically link the event to the creator
        };

        const newEvent = await Event.create(eventData);
        return res.status(201).json({
            message: "Event created successfully",
            event: newEvent
        });
    } 
    catch(error){
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(e => e.message);
            return res.status(400).json({ error: messages.join('. ') });
        }
        return res.status(500).json({ error: "Failed to create event" });
    }
}

// Update event status
async function handleUpdateEventStatus(req, res){
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ['Draft', 'Published', 'Ongoing', 'Closed'];
    if(!allowedStatuses.includes(status)){
        return res.status(400).json({ 
            error: "Invalid status. Must be Draft, Published, Ongoing, or Closed." 
        });
    }

    try{
        const event = await Event.findOne({ _id: id, organizerID: req.user.id });
        
        if(!event){
            return res.status(404).json({ error: "Event not found or unauthorized!" });
        }

        const previousStatus = event.status;

        // Status transition rules
        const allowedTransitions = {
            'Draft': ['Published'],
            'Published': ['Ongoing', 'Closed'],
            'Ongoing': ['Closed'],
            'Closed': []
        };

        if(!allowedTransitions[previousStatus]?.includes(status)){
            return res.status(400).json({ 
                error: `Cannot change status from ${previousStatus} to ${status}.`
            });
        }

        // To close an event, current time must be after the event's start date
        if(status === 'Closed'){
            const now = new Date();
            if(now < new Date(event.startDate)){
                return res.status(400).json({ 
                    error: "Cannot close the event before its start date/time."
                });
            }
        }

        // Use findByIdAndUpdate to avoid full document re-validation
        const updatedEvent = await Event.findByIdAndUpdate(
            id,
            { status: status },
            { new: true }
        );

        // Send Discord notification when event is published
        if (previousStatus === 'Draft' && status === 'Published') {
            const organizer = await User.findById(req.user.id);
            if (organizer && organizer.discordWebhook) {
                await sendDiscordNotification(organizer.discordWebhook, updatedEvent);
            }
        }

        return res.status(200).json({ 
            message: `Event status updated to ${status} successfully`, 
            event: updatedEvent 
        });
    } 
    catch(error){
        return res.status(500).json({ error: "Failed to update event status" });
    }
}

// Get event details by ID (public endpoint with registration validation info)
async function handleGetOrganizerEvents(req, res) {
    try{
        const events = await Event.find({ organizerID: req.user.id })
            .sort({ createdAt: -1 });
        
        return res.status(200).json(events);
    } 
    catch(error){
        return res.status(500).json({ error: "Failed to fetch your events" });
    }
}

// Get organizer dashboard with analytics
async function handleGetOrganizerDashboard(req, res) {
    try {
        const organizerId = req.user.id;
        
        // Get all events
        const allEvents = await Event.find({ organizerID: organizerId })
            .sort({ createdAt: -1 });
        
        // Calculate analytics across ALL events (not just closed)
        let totalRegistrations = 0;
        let totalRevenue = 0;
        let totalAttendance = 0;
        
        for (const event of allEvents) {
            const registrations = await Registration.find({ 
                eventID: event._id, 
                status: 'Confirmed' 
            });
            
            totalRegistrations += registrations.length;
            
            // Calculate revenue
            if (event.eventType === 'Merchandise') {
                // For merchandise events, sum up actual purchase amounts from formData
                for (const reg of registrations) {
                    if (reg.formData) {
                        const formEntries = reg.formData instanceof Map 
                            ? Object.fromEntries(reg.formData) 
                            : reg.formData;
                        for (const [key, value] of Object.entries(formEntries)) {
                            const match = key.match(/^item_(\d+)_qty$/);
                            if (match) {
                                const idx = parseInt(match[1]);
                                const qty = Number(value) || 0;
                                if (qty > 0 && event.merchandiseDetails?.items?.[idx]) {
                                    totalRevenue += qty * event.merchandiseDetails.items[idx].pricePerPiece;
                                }
                            }
                        }
                    }
                }
            } else if (event.registrationFee && event.registrationFee > 0) {
                totalRevenue += registrations.length * event.registrationFee;
            }
            
            // Count attendance
            const attended = registrations.filter(r => r.attended === true).length;
            totalAttendance += attended;
        }
        
        // Categorize events by status
        const eventsByStatus = {
            draft: allEvents.filter(e => e.status === 'Draft').length,
            published: allEvents.filter(e => e.status === 'Published').length,
            ongoing: allEvents.filter(e => e.status === 'Ongoing').length,
            closed: allEvents.filter(e => e.status === 'Closed').length
        };

        const eventsWithRegistrations = allEvents.filter(e => e.status !== 'Draft').length;
        
        res.status(200).json({
            events: allEvents,
            totalEvents: allEvents.length,
            eventsByStatus,
            analytics: {
                completedEvents: eventsWithRegistrations,
                totalRegistrations,
                totalRevenue,
                totalAttendance,
                averageRegistrationsPerEvent: eventsWithRegistrations > 0 
                    ? (totalRegistrations / eventsWithRegistrations).toFixed(2) 
                    : 0,
                attendanceRate: totalRegistrations > 0 
                    ? ((totalAttendance / totalRegistrations) * 100).toFixed(2) + '%' 
                    : '0%'
            }
        });
    }
    catch(error) {
        return res.status(500).json({ error: "Failed to fetch dashboard data" });
    }
}

// Search events
async function handleGetSearchedEvents(req, res) {
    try {
        const { search, eventType, eligibility, category, startDate, endDate, followedOnly } = req.query;
        let query = { status: 'Published' }; //

        // Fuzzy Search
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        // Event Type & Eligibility
        if (eventType) query.eventType = eventType;
        if (eligibility) query.eligibility = eligibility;

        // Date Range
        if (startDate || endDate) {
            query.startDate = {};
            if (startDate) query.startDate.$gte = new Date(startDate);
            if (endDate) query.startDate.$lte = new Date(endDate);
        }

        // Logic for Category (Filter events by Organizer's category)
        if (category) {
            const organizersInCategory = await User.find({ role: 'Organizer', category: category }).select('_id');
            const ids = organizersInCategory.map(org => org._id);
            query.organizerID = { $in: ids };
        }

        // Followed Clubs Filter
        if (followedOnly === 'true' && req.user) {
            const user = await User.findById(req.user.id);
            if (user && user.followedClubs.length > 0) {
                // Combine with existing organizerID filter if category was also selected
                if (query.organizerID) {
                    query.organizerID.$in = query.organizerID.$in.filter(id => user.followedClubs.includes(id));
                } else {
                    query.organizerID = { $in: user.followedClubs };
                }
            }
        }

        const events = await Event.find(query).sort({ startDate: 1 });
        return res.status(200).json(events);
    } catch (error) {
        return res.status(500).json({ error: "Failed to search events" });
    }
}

// Get event details by ID (public endpoint with registration validation info)
async function handleGetTrendingEvents(req, res) {
    try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        
        // Use aggregation to find the most popular events in the last 24h
        const trendingData = await Registration.aggregate([
            { 
                // Filter registrations from the last 24 hours
                $match: { createdAt: { $gte: twentyFourHoursAgo } } 
            },
            { 
                // Group by eventID and count registrations
                $group: { 
                    _id: "$eventID", 
                    count: { $sum: 1 } 
                } 
            },
            { 
                // Sort by highest count first
                $sort: { count: -1 } 
            },
            { 
                // Limit to top 5 trending events
                $limit: 5 
            }
        ]);

        // Extract IDs and fetch the actual Event details
        const eventIds = trendingData.map(item => item._id);
        const trendingEvents = await Event.find({ 
            _id: { $in: eventIds },
            status: { $in: ['Published', 'Ongoing'] }
        });

        return res.status(200).json(trendingEvents);
    } catch (error) {
        console.error("Trending Error:", error);
        return res.status(500).json({ error: "Failed to fetch trending events" });
    }
}

// Get event details by ID (public endpoint with registration validation info)
async function handleUpdateEvent(req, res) {
    const { id } = req.params;
    const updates = req.body;

    try{
        // Fetch the event and verify ownership
        const event = await Event.findOne({ _id: id, organizerID: req.user.id });
        
        if(!event){
            return res.status(404).json({ error: "Event not found or unauthorized!" });
        }

        // Status-based editing rules
        const currentStatus = event.status;
        
        // Define allowed fields based on status
        let allowedFields = [];
        
        if(currentStatus === 'Draft') {
            // Draft: Free edits allowed (all fields except status)
            allowedFields = ['name', 'description', 'eventType', 'eligibility', 'registrationDeadline', 
                           'startDate', 'endDate', 'registrationLimit', 'customForm', 'registrationFee', 
                           'tags', 'merchandiseDetails'];
        } 
        else if(currentStatus === 'Published') {
            // Published: Limited edits (description, extend deadline, increase limit, close registrations)
            // customForm is allowed here but guarded below: blocked if any registrations exist
            allowedFields = ['description', 'tags', 'customForm'];
            
            // Deadline can only be extended
            if(updates.registrationDeadline) {
                const newDeadline = new Date(updates.registrationDeadline);
                if(newDeadline <= event.registrationDeadline) {
                    return res.status(403).json({ 
                        error: "Registration deadline can only be extended for published events" 
                    });
                }
                allowedFields.push('registrationDeadline');
            }
            
            // Limit can only be increased
            if(updates.registrationLimit !== undefined) {
                if(updates.registrationLimit < event.registrationLimit) {
                    return res.status(403).json({ 
                        error: "Registration limit can only be increased for published events" 
                    });
                }
                allowedFields.push('registrationLimit');
            }
            
            // Merchandise stock can only be increased
            if(updates.merchandiseDetails && updates.merchandiseDetails.stockQuantity !== undefined) {
                const currentStock = event.merchandiseDetails?.stockQuantity || 0;
                if(updates.merchandiseDetails.stockQuantity < currentStock) {
                    return res.status(403).json({ 
                        error: "Stock quantity can only be increased for published events" 
                    });
                }
                allowedFields.push('merchandiseDetails');
            }
        } 
        else if(currentStatus === 'Closed') {
            // Closed: No edits or status changes allowed
            return res.status(403).json({ 
                error: "This event is Closed. No changes are allowed." 
            });
        }
        else if(currentStatus === 'Ongoing') {
            // Ongoing: No edits allowed except status change (handled by handleUpdateEventStatus)
            return res.status(403).json({ 
                error: "This event is Ongoing. Only status changes are allowed." 
            });
        }
        
        // Filter updates to only allowed fields
        const filteredUpdates = {};
        Object.keys(updates).forEach(key => {
            if(allowedFields.includes(key)) {
                filteredUpdates[key] = updates[key];
            } else if(key !== 'status') { // Ignore status in update (use separate endpoint)
                console.log(`Field '${key}' not allowed for ${currentStatus} events`);
            }
        });
        
        // Check if form structure is being modified
        if(filteredUpdates.customForm){
            const registrationCount = await Registration.countDocuments({ eventID: id });
            
            if (registrationCount > 0) {
                return res.status(403).json({ 
                    error: "Form structure cannot be modified after registrations have started." 
                });
            }
        }
        
        // If no valid fields to update
        if(Object.keys(filteredUpdates).length === 0) {
            return res.status(400).json({ 
                error: "No valid fields to update",
                allowedFields: allowedFields
            });
        }

        // Apply updates
        Object.keys(filteredUpdates).forEach(key => {
            event[key] = filteredUpdates[key];
        });
        
        await event.save();
        
        return res.status(200).json({ 
            message: "Event updated successfully",
            event: event,
            updatedFields: Object.keys(filteredUpdates)
        });
    } 
    catch(error){
        if (error.name === 'ValidationError') {
            const messages = Object.values(error.errors).map(e => e.message);
            return res.status(400).json({ error: messages.join('. ') });
        }
        return res.status(500).json({ error: "Failed to update event" });
    }
}


// Get event details by ID (public endpoint with registration validation info)
async function handleGetEventById(req, res) {
    const { id } = req.params;
    const userId = req.user?.id; // Optional - if user is logged in

    try {
        const event = await Event.findById(id)
            .populate('organizerID', 'organizerName email contactNumber discordWebhook');

        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        // Only show published events to non-organizers
        // Organizers can view their own events regardless of status
        const isOrganizer = req.user && event.organizerID._id.toString() === req.user.id;
        
        if (event.status !== 'Published' && !isOrganizer) {
            return res.status(403).json({ error: "Event not available" });
        }

        // Add registration validation info
        const validationInfo = {
            canRegister: false,
            reason: null,
            isRegistered: false,
            userRegistration: null
        };

        if (userId) {
            // Check if user already registered with active status (Confirmed or Waitlisted)
            const existingRegistration = await Registration.findOne({
                eventID: id,
                participantID: userId
            });

            // Check if user is part of a team for this event (for team-based events)
            const existingTeam = event.isTeamBased ? await Team.findOne({
                eventID: id,
                'members.userID': userId
            }) : null;

            // Only consider registration as "active" if status is Confirmed or Waitlisted
            // Cancelled registrations should allow re-registration
            if(existingRegistration && (existingRegistration.status === 'Confirmed' || existingRegistration.status === 'Waitlisted')){
                validationInfo.isRegistered = true;
                validationInfo.userRegistration = existingRegistration;
                validationInfo.canRegister = false;
                validationInfo.reason = `Already registered with status: ${existingRegistration.status}`;
            } else if (existingTeam && existingRegistration && (existingRegistration.status === 'Confirmed' || existingRegistration.status === 'Waitlisted')) {
                // Check team registration status - only show registered if registration is active
                validationInfo.isRegistered = true;
                validationInfo.userTeam = existingTeam;
                validationInfo.userRegistration = existingRegistration;
                validationInfo.canRegister = false;
                validationInfo.reason = `Already part of team: ${existingTeam.teamName} (${existingTeam.status})`;
            } else if (existingTeam && existingRegistration && existingRegistration.status === 'Pending') {
                // User is in a team but team is incomplete (Pending registration)
                validationInfo.isRegistered = true;
                validationInfo.userTeam = existingTeam;
                validationInfo.userRegistration = existingRegistration;
                validationInfo.canRegister = false;
                validationInfo.reason = `Part of team: ${existingTeam.teamName} (Waiting for all members to join)`;
            } 
            else {
                // Check registration eligibility (either no registration exists, or it was cancelled)
                const now = new Date();
                
                if (event.status !== 'Published') {
                    validationInfo.reason = "Event is not published yet";
                } else if (now > event.registrationDeadline) {
                    validationInfo.reason = "Registration deadline has passed";
                } else if (event.eventType === 'Merchandise' && event.merchandiseDetails.stockQuantity <= 0) {
                    validationInfo.reason = "Out of stock";
                } else if (event.eventType === 'Merchandise') {
                    // Check purchase limit
                    const userPurchaseCount = await Registration.countDocuments({
                        eventID: id,
                        participantID: userId,
                        status: 'Confirmed'
                    });
                    
                    if (userPurchaseCount >= event.merchandiseDetails.purchaseLimitPerUser) {
                        validationInfo.reason = `Purchase limit reached (${event.merchandiseDetails.purchaseLimitPerUser} per user)`;
                    } else {
                        validationInfo.canRegister = true;
                    }
                } else {
                    validationInfo.canRegister = true;
                }
            }
        } 
        else {
            validationInfo.reason = "Please login to register";
        }

        // Add computed fields
        const eventData = event.toObject();
        eventData.registrationValidation = validationInfo;
        
        // Calculate days until event
        const daysUntilEvent = Math.ceil((new Date(event.startDate) - new Date()) / (1000 * 60 * 60 * 24));
        eventData.daysUntilEvent = daysUntilEvent;
        
        // Calculate registration status
        eventData.registrationStatus = new Date() > event.registrationDeadline ? 'Closed' : 'Open';

        return res.status(200).json({ 
            event: eventData
        });

    } 
    catch(error){
        return res.status(500).json({ error: "Failed to fetch event details" });
    }
}

// Get organizer's public events (for participant view) with upcoming/past categorization
async function handleGetOrganizerPublicEvents(req, res) {
    const { id } = req.params;
    const { filter } = req.query; // 'upcoming' or 'past'
    
    try {
        // Verify organizer exists
        const organizer = await User.findOne({ 
            _id: id, 
            role: 'Organizer', 
            isActive: true 
        });
        
        if(!organizer) {
            return res.status(404).json({ error: "Organizer not found" });
        }
        
        const now = new Date();
        let query = { 
            organizerID: id, 
            status: 'Published' 
        };
        
        // Filter by upcoming or past
        if(filter === 'upcoming') {
            query.startDate = { $gte: now };
        } else if(filter === 'past') {
            query.endDate = { $lt: now };
        }
        
        const events = await Event.find(query)
            .select('name description eventType startDate endDate venue registrationDeadline category eligibility')
            .sort({ startDate: filter === 'past' ? -1 : 1 }); // Past: newest first, Upcoming: soonest first
        
        // Categorize events if no filter applied
        if(!filter) {
            const upcoming = events.filter(e => new Date(e.startDate) >= now);
            const past = events.filter(e => new Date(e.endDate) < now);
            
            return res.status(200).json({
                organizerName: organizer.organizerName,
                totalEvents: events.length,
                upcoming: {
                    count: upcoming.length,
                    events: upcoming.sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
                },
                past: {
                    count: past.length,
                    events: past.sort((a, b) => new Date(b.endDate) - new Date(a.endDate))
                }
            });
        }
        
        res.status(200).json({
            organizerName: organizer.organizerName,
            filter: filter || 'all',
            count: events.length,
            events
        });
    }
    catch(error) {
        return res.status(500).json({ error: "Failed to fetch organizer events" });
    }
}

// Get detailed event analytics for organizer
async function handleGetEventAnalytics(req, res) {
    const { id } = req.params;
    
    try {
        const event = await Event.findOne({ _id: id, organizerID: req.user.id });
        if (!event) {
            return res.status(404).json({ error: "Event not found or unauthorized" });
        }
        
        // Get all registrations
        const registrations = await Registration.find({ eventID: id })
            .populate('participantID', 'firstName lastName email');
        
        const totalRegistrations = registrations.length;
        const confirmedRegistrations = registrations.filter(r => r.status === 'Confirmed').length;
        const cancelledRegistrations = registrations.filter(r => r.status === 'Cancelled').length;
        
        // Calculate revenue
        let revenue = 0;
        if (event.eventType === 'Merchandise' && event.merchandiseDetails?.items) {
            for (const reg of registrations) {
                if (reg.formData && reg.status === 'Confirmed') {
                    const formEntries = reg.formData instanceof Map 
                        ? Object.fromEntries(reg.formData) 
                        : reg.formData;
                    for (const [key, value] of Object.entries(formEntries)) {
                        const match = key.match(/^item_(\d+)_qty$/);
                        if (match) {
                            const idx = parseInt(match[1]);
                            const qty = Number(value) || 0;
                            if (qty > 0 && event.merchandiseDetails.items[idx]) {
                                revenue += qty * event.merchandiseDetails.items[idx].pricePerPiece;
                            }
                        }
                    }
                }
            }
        } else if (event.registrationFee) {
            revenue = confirmedRegistrations * event.registrationFee;
        }
        
        // Attendance stats
        const attended = registrations.filter(r => r.attended === true).length;
        const attendanceRate = confirmedRegistrations > 0 
            ? ((attended / confirmedRegistrations) * 100).toFixed(2) 
            : 0;
        
        // Team stats (for team-based events)
        let teamStats = null;
        if (event.isTeamBased) {
            const teams = await Team.find({ eventID: id })
                .populate('members.userID', 'firstName lastName');
            
            teamStats = {
                totalTeams: teams.length,
                completeTeams: teams.filter(t => t.status === 'Complete').length,
                incompleteTeams: teams.filter(t => t.status === 'Incomplete').length,
                teams: teams.map(t => ({
                    name: t.teamName,
                    size: `${t.members.length}/${t.maxTeamSize}`,
                    status: t.status,
                    members: t.members.map(m => `${m.userID.firstName} ${m.userID.lastName}`)
                }))
            };
        }
        
        // Registration trend (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const recentRegistrations = registrations.filter(
            r => new Date(r.createdAt) >= sevenDaysAgo
        ).length;
        
        res.status(200).json({
            event: {
                name: event.name,
                type: event.eventType,
                status: event.status,
                startDate: event.startDate,
                endDate: event.endDate,
                eligibility: event.eligibility,
                pricing: event.pricing || event.merchandiseDetails?.price || 0
            },
            analytics: {
                registrations: {
                    total: totalRegistrations,
                    confirmed: confirmedRegistrations,
                    cancelled: cancelledRegistrations,
                    recentWeek: recentRegistrations
                },
                revenue: {
                    total: revenue,
                    perRegistration: confirmedRegistrations > 0 ? (revenue / confirmedRegistrations).toFixed(2) : 0
                },
                attendance: {
                    attended: attended,
                    total: confirmedRegistrations,
                    rate: attendanceRate + '%'
                },
                teams: teamStats
            }
        });
    }
    catch(error) {
        return res.status(500).json({ error: "Failed to fetch event analytics" });
    }
}

module.exports = {handleGetEventById, handleCreateEvent, handleGetOrganizerEvents, handleGetOrganizerDashboard, handleGetEventAnalytics, handleGetOrganizerPublicEvents, handleGetSearchedEvents, handleGetTrendingEvents, handleUpdateEvent, handleUpdateEventStatus};