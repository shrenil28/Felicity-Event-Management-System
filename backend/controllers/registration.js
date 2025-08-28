const Registration = require('../models/registration.js');
const Event = require('../models/event');
const User = require('../models/user');
const { generateTicket } = require('../utils/ticket');
const { sendTicketEmail } = require('../utils/email');

// Register for an event (Participant)
async function handleRegisterForEvent(req, res) {
    const { eventID, formData, teamName } = req.body;
    const participantID = req.user.id;

    try {
        // Validate event exists
        const event = await Event.findById(eventID).populate('organizerID', 'organizationName');
        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        // Validate event is published
        if (event.status !== 'Published') {
            return res.status(400).json({ error: "Event is not open for registration" });
        }

        // Check registration deadline
        if (new Date() > new Date(event.registrationDeadline)) {
            return res.status(400).json({ 
                error: "Registration deadline has passed",
                deadline: event.registrationDeadline
            });
        }

        // Check for duplicate registration
        const existingRegistration = await Registration.findOne({
            eventID,
            participantID
        });

        if (existingRegistration) {
            if (existingRegistration.status === 'Confirmed') {
                return res.status(400).json({ 
                    error: "You are already registered for this event",
                    ticketID: existingRegistration.ticketID
                });
            } else if (existingRegistration.status === 'Pending') {
                return res.status(400).json({ 
                    error: "Your registration is pending approval",
                    ticketID: existingRegistration.ticketID
                });
            } else if (existingRegistration.status === 'Cancelled') {
                existingRegistration.status = 'Confirmed';
                existingRegistration.formData = formData || {};
                existingRegistration.teamName = teamName || null;
                await existingRegistration.save();
                
                // Decrement stock for merchandise items
                if (event.eventType === 'Merchandise' && formData) {
                    for (const [key, value] of Object.entries(formData)) {
                        const match = key.match(/^item_(\d+)_qty$/);
                        if (match) {
                            const idx = parseInt(match[1]);
                            const qty = Number(value);
                            if (qty > 0 && event.merchandiseDetails.items[idx]) {
                                event.merchandiseDetails.items[idx].quantity -= qty;
                            }
                        }
                    }
                    await event.save();
                }
                
                // Populate for email
                await existingRegistration.populate([
                    { path: 'eventID', populate: { path: 'organizerID', select: 'organizationName email contactNumber' } },
                    { path: 'participantID', select: 'firstName lastName email contactNumber' }
                ]);

                // Send ticket email
                try {
                    const ticket = await generateTicket(
                        existingRegistration,
                        existingRegistration.eventID,
                        existingRegistration.participantID
                    );

                    await sendTicketEmail({
                        to: existingRegistration.participantID.email,
                        participantName: `${existingRegistration.participantID.firstName} ${existingRegistration.participantID.lastName}`,
                        event: existingRegistration.eventID,
                        ticketID: existingRegistration.ticketID,
                        qrCodeDataURL: ticket.qrCodeDataURL,
                        teamName: existingRegistration.teamName,
                        registrationDate: new Date(existingRegistration.createdAt).toLocaleString('en-IN')
                    });

                    console.log('Re-registration email sent');
                } catch (error) {
                    console.error('Failed to send re-registration email:', error);
                }
                
                return res.status(200).json({ 
                    message: "Successfully re-registered for the event",
                    registration: existingRegistration,
                    emailSent: true
                });
            }
        }

        // Merchandise: Check stock and purchase limits per item
        if (event.eventType === 'Merchandise') {
            if (!event.merchandiseDetails?.items || event.merchandiseDetails.items.length === 0) {
                return res.status(400).json({ error: "No merchandise items available" });
            }

            // Validate that at least one item is being purchased
            const itemQties = {};
            let totalItemsPurchased = 0;
            if (formData) {
                for (const [key, value] of Object.entries(formData)) {
                    const match = key.match(/^item_(\d+)_qty$/);
                    if (match) {
                        const idx = parseInt(match[1]);
                        const qty = Number(value);
                        if (qty > 0) {
                            itemQties[idx] = qty;
                            totalItemsPurchased += qty;
                        }
                    }
                }
            }

            if (totalItemsPurchased === 0) {
                return res.status(400).json({ error: "Please select at least one item to purchase" });
            }

            // Check per-item stock and purchase limits
            // Get user's previous confirmed purchases for this event
            const userPreviousPurchases = await Registration.find({
                eventID: eventID,
                participantID: participantID,
                status: { $in: ['Confirmed', 'Pending'] }
            });

            for (const [idxStr, qty] of Object.entries(itemQties)) {
                const idx = parseInt(idxStr);
                const item = event.merchandiseDetails.items[idx];
                if (!item) {
                    return res.status(400).json({ error: `Invalid item index: ${idx}` });
                }

                // Check stock
                if (qty > item.quantity) {
                    return res.status(400).json({
                        error: `Not enough stock for "${item.itemName}". Available: ${item.quantity}`,
                    });
                }

                // Check per-item purchase limit
                if (item.purchaseLimitPerUser && item.purchaseLimitPerUser > 0) {
                    // Sum up previous purchases of this item
                    let previousQty = 0;
                    for (const reg of userPreviousPurchases) {
                        if (reg.formData) {
                            const prevVal = reg.formData.get ? reg.formData.get(`item_${idx}_qty`) : reg.formData[`item_${idx}_qty`];
                            previousQty += Number(prevVal) || 0;
                        }
                    }

                    if (previousQty + qty > item.purchaseLimitPerUser) {
                        const remaining = Math.max(0, item.purchaseLimitPerUser - previousQty);
                        return res.status(400).json({
                            error: `Purchase limit for "${item.itemName}" is ${item.purchaseLimitPerUser} per user. You can buy ${remaining} more.`,
                        });
                    }
                }
            }

            // Decrement stock for purchased items
            for (const [idxStr, qty] of Object.entries(itemQties)) {
                const idx = parseInt(idxStr);
                event.merchandiseDetails.items[idx].quantity -= qty;
            }
            await event.save();
        }

        // Team events: Validate team name and size
        if (event.eventType === 'Normal' && event.registrationType === 'Team') {
            if (!teamName || teamName.trim() === '') {
                return res.status(400).json({ 
                    error: "Team name is required for team-based events"
                });
            }

            // Check team size limits
            if (event.teamSize) {
                const teamMembersCount = await Registration.countDocuments({
                    eventID: eventID,
                    teamName: teamName,
                    status: 'Confirmed'
                });

                if (teamMembersCount >= event.teamSize.max) {
                    return res.status(400).json({ 
                        error: `Team "${teamName}" is full. Maximum ${event.teamSize.max} members allowed`,
                        currentMembers: teamMembersCount
                    });
                }
            }
        }

        // Validate custom form fields
        if (event.customForm && event.customForm.length > 0) {
            const requiredFields = event.customForm.filter(field => field.required);
            
            for (const field of requiredFields) {
                if (!formData || !formData[field.label] || formData[field.label].toString().trim() === '') {
                    return res.status(400).json({ 
                        error: `Required field missing: ${field.label}`,
                        field: field.label
                    });
                }

                if (field.fieldType === 'number' && isNaN(Number(formData[field.label]))) {
                    return res.status(400).json({ 
                        error: `${field.label} must be a number`,
                        field: field.label
                    });
                }

                if (field.fieldType === 'email') {
                    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                    if (!emailRegex.test(formData[field.label])) {
                        return res.status(400).json({ 
                            error: `Invalid email format for ${field.label}`,
                            field: field.label
                        });
                    }
                }
            }
        }

        // Create registration record
        const registration = new Registration({
            eventID,
            participantID,
            status: 'Confirmed',
            teamName: teamName || null,
            formData: formData || {}
        });

        await registration.save();

        // Decrement merchandise stock
        if (event.eventType === 'Merchandise') {
            event.merchandiseDetails.stockQuantity -= 1;
            await event.save();
        }

        // Populate registration details
        await registration.populate([
            { path: 'eventID', populate: { path: 'organizerID', select: 'organizationName email contactNumber' } },
            { path: 'participantID', select: 'firstName lastName email contactNumber' }
        ]);

        // Generate ticket with QR code
        let ticket = null;
        let emailSent = false;
        
        try {
            ticket = await generateTicket(
                registration,
                registration.eventID,
                registration.participantID
            );
            
            console.log(`Ticket generated: ${ticket.ticketID}`);

            // Send confirmation email
            try {
                await sendTicketEmail({
                    to: registration.participantID.email,
                    participantName: `${registration.participantID.firstName} ${registration.participantID.lastName}`,
                    event: registration.eventID,
                    ticketID: registration.ticketID,
                    qrCodeDataURL: ticket.qrCodeDataURL,
                    teamName: registration.teamName,
                    registrationDate: new Date(registration.createdAt).toLocaleString('en-IN', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    })
                });
                
                emailSent = true;
                console.log(`Confirmation email sent to ${registration.participantID.email}`);
                
            } catch (emailError) {
                console.error('Email failed, registration successful:', emailError);
            }
            
        } catch (ticketError) {
            console.error('Ticket generation failed, registration successful:', ticketError);
        }

        return res.status(201).json({ 
            message: "Registration successful",
            registration: {
                _id: registration._id,
                ticketID: registration.ticketID,
                status: registration.status,
                teamName: registration.teamName,
                formData: registration.formData,
                createdAt: registration.createdAt
            },
            eventDetails: {
                name: registration.eventID.name,
                type: registration.eventID.eventType,
                organizer: registration.eventID.organizerID.organizationName,
                startDate: registration.eventID.startDate,
                endDate: registration.eventID.endDate,
                venue: registration.eventID.venue
            },
            ticketGenerated: ticket !== null,
            emailSent: emailSent,
            qrCodeAvailable: ticket?.qrCodeDataURL ? true : false
        });

    } catch (error) {
        console.error("Registration error:", error);
        if (error.code === 11000) {
            return res.status(409).json({ error: "You are already registered for this event." });
        }
        return res.status(500).json({ error: "Registration failed. Please try again." });
    }
}

// Get my registrations (Participant)
async function handleGetMyRegistrations(req, res) {
    const participantID = req.user.id;
    const { filter } = req.query;

    try {
        let query = { participantID };
        let sortOption = { createdAt: -1 };

        if (filter) {
            switch (filter) {
                case 'upcoming':
                    const upcomingRegistrations = await Registration.find(query)
                        .populate({
                            path: 'eventID',
                            populate: { path: 'organizerID', select: 'organizationName' }
                        })
                        .sort(sortOption);
                    
                    const upcoming = upcomingRegistrations.filter(reg => 
                        reg.eventID && 
                        new Date(reg.eventID.startDate) > new Date() &&
                        reg.status === 'Confirmed'
                    );
                    
                    return res.status(200).json({ 
                        filter: 'upcoming',
                        count: upcoming.length,
                        registrations: upcoming 
                    });

                case 'normal':
                    const normalRegs = await Registration.find(query)
                        .populate({
                            path: 'eventID',
                            match: { eventType: 'Normal' },
                            populate: { path: 'organizerID', select: 'organizationName' }
                        })
                        .sort(sortOption);
                    
                    return res.status(200).json({ 
                        filter: 'normal',
                        count: normalRegs.filter(r => r.eventID).length,
                        registrations: normalRegs.filter(r => r.eventID)
                    });

                case 'merchandise':
                    const merchRegs = await Registration.find(query)
                        .populate({
                            path: 'eventID',
                            match: { eventType: 'Merchandise' },
                            populate: { path: 'organizerID', select: 'organizationName' }
                        })
                        .sort(sortOption);
                    
                    return res.status(200).json({ 
                        filter: 'merchandise',
                        count: merchRegs.filter(r => r.eventID).length,
                        registrations: merchRegs.filter(r => r.eventID)
                    });

                case 'completed':
                    const completedRegs = await Registration.find(query)
                        .populate({
                            path: 'eventID',
                            populate: { path: 'organizerID', select: 'organizationName' }
                        })
                        .sort(sortOption);
                    
                    const completed = completedRegs.filter(reg => 
                        reg.eventID && 
                        new Date(reg.eventID.endDate) < new Date() &&
                        reg.status === 'Confirmed'
                    );
                    
                    return res.status(200).json({ 
                        filter: 'completed',
                        count: completed.length,
                        registrations: completed 
                    });

                case 'cancelled':
                    const cancelledRegs = await Registration.find({
                        ...query,
                        status: { $in: ['Cancelled', 'Rejected'] }
                    })
                    .populate({
                        path: 'eventID',
                        populate: { path: 'organizerID', select: 'organizationName' }
                    })
                    .sort(sortOption);
                    
                    return res.status(200).json({ 
                        filter: 'cancelled',
                        count: cancelledRegs.length,
                        registrations: cancelledRegs 
                    });

                default:
                    return res.status(400).json({ error: "Invalid filter parameter" });
            }
        }

        const allRegistrations = await Registration.find(query)
            .populate({
                path: 'eventID',
                populate: { path: 'organizerID', select: 'organizationName' }
            })
            .sort(sortOption);

        const now = new Date();
        const categorized = {
            upcoming: allRegistrations.filter(r => 
                r.eventID && 
                new Date(r.eventID.startDate) > now && 
                r.status === 'Confirmed'
            ),
            completed: allRegistrations.filter(r => 
                r.eventID && 
                new Date(r.eventID.endDate) < now && 
                r.status === 'Confirmed'
            ),
            cancelled: allRegistrations.filter(r => 
                ['Cancelled', 'Rejected'].includes(r.status)
            ),
            byType: {
                normal: allRegistrations.filter(r => r.eventID?.eventType === 'Normal'),
                merchandise: allRegistrations.filter(r => r.eventID?.eventType === 'Merchandise')
            }
        };

        return res.status(200).json({
            total: allRegistrations.length,
            summary: {
                upcoming: categorized.upcoming.length,
                completed: categorized.completed.length,
                cancelled: categorized.cancelled.length,
                normal: categorized.byType.normal.length,
                merchandise: categorized.byType.merchandise.length
            },
            registrations: allRegistrations
        });

    } catch (error) {
        return res.status(500).json({ error: "Failed to fetch your registrations" });
    }
}

// Get registrations for an event (Organizer)
async function handleGetEventRegistrations(req, res){
    const eventID = req.params.id;
    const { search, status, teamName, sortBy } = req.query;
    
    try{
        const event = await Event.findOne({ _id: eventID, organizerID: req.user.id });
        if(!event){
            return res.status(404).json({ error: "Event not found or unauthorized" });
        }
        
        // Build query
        let query = { eventID: eventID };
        
        // Apply filters
        if (status) {
            query.status = status;
        }
        if (teamName) {
            query.teamName = { $regex: teamName, $options: 'i' };
        }
        
        // Get registrations
        let registrations = await Registration.find(query)
            .populate('participantID', 'firstName lastName email contactNumber')
            .sort({ createdAt: -1 });
        
        // Apply search filter on populated fields
        if (search) {
            registrations = registrations.filter(reg => {
                const participant = reg.participantID;
                if (!participant) return false;
                
                const searchLower = search.toLowerCase();
                return (
                    participant.firstName?.toLowerCase().includes(searchLower) ||
                    participant.lastName?.toLowerCase().includes(searchLower) ||
                    participant.email?.toLowerCase().includes(searchLower) ||
                    reg.ticketID?.toLowerCase().includes(searchLower)
                );
            });
        }
        
        // Apply sorting
        if (sortBy === 'name') {
            registrations.sort((a, b) => {
                const nameA = a.participantID?.firstName || '';
                const nameB = b.participantID?.firstName || '';
                return nameA.localeCompare(nameB);
            });
        } else if (sortBy === 'date') {
            registrations.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
        
        return res.status(200).json({
            event: event.name,
            totalRegistrations: registrations.length,
            filters: { search, status, teamName, sortBy },
            registrations
        });
    }
    catch(error){
        return res.status(500).json({ error: "Failed to fetch registrations for this event" });
    }   
}

// Cancel registration (Participant)
async function handleCancelRegistration(req, res) {
    const { registrationId } = req.params;
    
    try {
        const registration = await Registration.findOne({ 
            _id: registrationId, 
            participantID: req.user.id 
        }).populate('eventID');

        if (!registration) {
            return res.status(404).json({ error: "Registration not found" });
        }

        if (registration.status === 'Cancelled') {
            return res.status(400).json({ error: "Registration already cancelled" });
        }

        const event = registration.eventID;
        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        // Check if event has already started
        if (new Date() > new Date(event.startDate)) {
            return res.status(400).json({ 
                error: "Cannot cancel registration after event has started" 
            });
        }

        // Check if this is a team registration
        if (registration.teamID) {
            // If team leader is cancelling, cancel all team members' registrations
            if (registration.isTeamLeader) {
                const Team = require('../models/team');
                const team = await Team.findById(registration.teamID);
                
                if (team) {
                    // Find all registrations for this team
                    const teamRegistrations = await Registration.find({ teamID: registration.teamID });
                    
                    // Cancel all team registrations
                    const cancelledCount = await Registration.updateMany(
                        { teamID: registration.teamID },
                        { status: 'Cancelled' }
                    );

                    console.log(`Team leader cancelled: ${cancelledCount.modifiedCount} registrations cancelled for team ${team.teamName}`);

                    return res.status(200).json({ 
                        message: `Team registration cancelled. All ${cancelledCount.modifiedCount} team member(s) have been notified.`,
                        ticketID: registration.ticketID,
                        teamCancellation: true,
                        membersAffected: cancelledCount.modifiedCount
                    });
                }
            } else {
                // Regular team member cancelling - not allowed
                return res.status(403).json({ 
                    error: "Only the team leader can cancel team registrations. Please contact your team leader." 
                });
            }
        }

        // Individual registration cancellation
        registration.status = 'Cancelled';
        await registration.save();

        // Restore merchandise stock
        if (event.eventType === 'Merchandise') {
            event.merchandiseDetails.stockQuantity += 1;
            await event.save();
        }

        return res.status(200).json({ 
            message: "Registration cancelled successfully",
            ticketID: registration.ticketID,
            refundInfo: event.eventType === 'Merchandise' ? "Stock restored" : null
        });
    } catch (error) {
        console.error('Cancel registration error:', error);
        return res.status(500).json({ error: "Failed to cancel registration" });
    }
}

// Export registrations as CSV
async function handleExportRegistrations(req, res) {
    const eventID = req.params.id;
    
    try {
        const event = await Event.findOne({ _id: eventID, organizerID: req.user.id });
        if (!event) {
            return res.status(404).json({ error: "Event not found or unauthorized" });
        }
        
        const registrations = await Registration.find({ eventID: eventID })
            .populate('participantID', 'firstName lastName email contactNumber collegeName');
        
        // Build CSV content
        let csvContent = 'Ticket ID,Name,Email,Contact,College,Registration Date,Status,Team Name,Payment Status,Attended\n';
        
        registrations.forEach(reg => {
            const participant = reg.participantID;
            if (!participant) return;
            
            const row = [
                reg.ticketID || 'N/A',
                `${participant.firstName || ''} ${participant.lastName || ''}`.trim(),
                participant.email || 'N/A',
                participant.contactNumber || 'N/A',
                participant.collegeName || 'N/A',
                new Date(reg.createdAt).toLocaleDateString('en-IN'),
                reg.status || 'N/A',
                reg.teamName || 'N/A',
                event.pricing > 0 ? 'Paid' : 'Free',
                reg.attended ? 'Yes' : 'No'
            ];
            
            // Escape quotes and wrap in quotes if contains comma
            const escapedRow = row.map(field => {
                const str = String(field).replace(/"/g, '""');
                return str.includes(',') ? `"${str}"` : str;
            });
            
            csvContent += escapedRow.join(',') + '\n';
        });
        
        // Set headers for CSV download
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${event.name.replace(/[^a-z0-9]/gi, '_')}_registrations.csv"`);
        
        return res.status(200).send(csvContent);
    }
    catch(error) {
        return res.status(500).json({ error: "Failed to export registrations" });
    }
}

module.exports = { 
    handleRegisterForEvent, 
    handleGetMyRegistrations, 
    handleGetEventRegistrations,
    handleExportRegistrations,
    handleCancelRegistration 
};