const QRCode = require('qrcode');

// Create structured ticket data object for QR code encoding
function createTicketData(registration, event, participant) {
    return {
        ticketID: registration.ticketID,
        ticketType: event.eventType,
        eventID: event._id.toString(),
        eventName: event.name,
        eventType: event.eventType,
        eventStart: event.startDate,
        eventEnd: event.endDate,
        venue: event.venue || 'TBA',
        participantID: participant._id.toString(),
        participantName: `${participant.firstName} ${participant.lastName}`,
        participantEmail: participant.email,
        participantContact: participant.contactNumber,
        registrationID: registration._id.toString(),
        registrationDate: registration.createdAt,
        registrationStatus: registration.status,
        teamName: registration.teamName || null,
        organizerName: event.organizerID?.organizationName || 'Felicity',
        organizerContact: event.organizerID?.contactNumber || null,
        issuedAt: new Date().toISOString(),
        verificationURL: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-ticket/${registration.ticketID}`
    };
}

// Generate QR code as base64 Data URL for email embedding
async function generateQRCodeDataURL(ticketData, options = {}) {
    try {
        const qrOptions = {
            errorCorrectionLevel: 'M',
            type: 'image/png',
            quality: 0.95,
            margin: 2,
            width: 300,
            color: {
                dark: '#000000',
                light: '#FFFFFF'
            },
            ...options
        };

        const dataString = JSON.stringify(ticketData);
        const qrCodeDataURL = await QRCode.toDataURL(dataString, qrOptions);
        
        console.log(`QR Code generated for Ticket: ${ticketData.ticketID}`);
        
        return qrCodeDataURL;

    } catch (error) {
        console.error('QR Code generation failed:', error);
        throw new Error(`Failed to generate QR code: ${error.message}`);
    }
}

// Generate complete ticket with QR code (main function)
async function generateTicket(registration, event, participant) {
    try {
        if (!registration || !event || !participant) {
            throw new Error('Missing required data for ticket generation');
        }

        if (!registration.ticketID) {
            throw new Error('Registration does not have a ticket ID');
        }

        const ticketData = createTicketData(registration, event, participant);
        const qrCodeDataURL = await generateQRCodeDataURL(ticketData);
        return {
            ticketID: registration.ticketID,
            ticketData: ticketData,
            qrCodeDataURL: qrCodeDataURL,
            generatedAt: new Date()
        };

    } catch (error) {
        console.error('Ticket generation failed:', error);
        throw error;
    }
}

// Verify and parse scanned QR code data
function verifyQRCodeData(qrDataString) {
    try {
        const ticketData = JSON.parse(qrDataString);
        
        const requiredFields = [
            'ticketID',
            'eventID',
            'participantID',
            'registrationID',
            'registrationStatus'
        ];

        const hasAllFields = requiredFields.every(field => ticketData[field]);
        
        if (!hasAllFields) {
            console.warn('QR code missing required fields');
            return null;
        }

        return ticketData;

    } catch (error) {
        console.error('Invalid QR code data:', error);
        return null;
    }
}

// Generate QR code as buffer for file storage
async function generateQRCodeBuffer(ticketData) {
    try {
        const qrOptions = {
            errorCorrectionLevel: 'M',
            type: 'png',
            quality: 0.95,
            margin: 2,
            width: 300
        };

        const dataString = JSON.stringify(ticketData);
        const buffer = await QRCode.toBuffer(dataString, qrOptions);
        
        return buffer;

    } catch (error) {
        console.error('QR Code buffer generation failed:', error);
        throw error;
    }
}

module.exports = {
    generateTicket,
    generateQRCodeDataURL,
    generateQRCodeBuffer,
    verifyQRCodeData,
    createTicketData
};
