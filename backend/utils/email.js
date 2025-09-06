const nodemailer = require('nodemailer');

// Configure and create SMTP email transporter
const createTransporter = () => {
    // Validate required environment variables
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
        console.warn('Email credentials not configured. Email sending will be disabled.');
        console.warn('Please configure EMAIL_USER and EMAIL_PASSWORD in .env file');
        return null;
    }

    const config = {
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: false, // true for 465, false for other ports
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
        },
        // Additional options for better compatibility
        tls: {
            rejectUnauthorized: false // Accept self-signed certificates
        },
        connectionTimeout: 10000, // 10 seconds
        greetingTimeout: 10000,
        socketTimeout: 30000 // 30 seconds
    };

    return nodemailer.createTransport(config);
};

// Send ticket confirmation email with embedded QR code
async function sendTicketEmail(options) {
    const {
        to,
        participantName,
        event,
        ticketID,
        qrCodeDataURL,
        teamName,
        registrationDate
    } = options;

    try {
        const transporter = createTransporter();

        // If transporter is not configured, log warning and skip email
        if (!transporter) {
            console.warn('Email not sent - Email service not configured');
            return {
                success: false,
                error: 'Email service not configured',
                recipient: to
            };
        }

        const eventTypeLabel = event.eventType === 'Merchandise' 
            ? '🛍️ Merchandise Purchase' 
            : '🎉 Event Registration';

        // Format event dates in Indian timezone
        const eventStartDate = new Date(event.startDate).toLocaleString('en-IN', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        const eventEndDate = new Date(event.endDate).toLocaleString('en-IN', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            background-color: #f4f4f4;
            margin: 0;
            padding: 0;
        }
        .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 10px;
            box-shadow: 0 0 20px rgba(0,0,0,0.1);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 28px;
        }
        .content {
            padding: 30px;
        }
        .ticket-box {
            background: #f8f9fa;
            border-left: 4px solid #667eea;
            padding: 20px;
            margin: 20px 0;
            border-radius: 5px;
        }
        .ticket-id {
            background: #667eea;
            color: white;
            padding: 10px 15px;
            border-radius: 5px;
            font-size: 18px;
            font-weight: bold;
            text-align: center;
            margin: 20px 0;
            letter-spacing: 2px;
        }
        .detail-row {
            margin: 15px 0;
            padding: 10px 0;
            border-bottom: 1px solid #eee;
        }
        .detail-label {
            font-weight: bold;
            color: #667eea;
            margin-bottom: 5px;
        }
        .detail-value {
            color: #555;
        }
        .qr-code {
            text-align: center;
            margin: 30px 0;
            padding: 20px;
            background: white;
            border: 2px dashed #667eea;
            border-radius: 10px;
        }
        .qr-code img {
            max-width: 250px;
            height: auto;
        }
        .qr-label {
            margin-top: 10px;
            font-size: 12px;
            color: #777;
        }
        .footer {
            background: #f8f9fa;
            padding: 20px;
            text-align: center;
            font-size: 12px;
            color: #777;
        }
        .note {
            background: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 15px;
            margin: 20px 0;
            border-radius: 5px;
            font-size: 14px;
        }
        .success-badge {
            display: inline-block;
            background: #28a745;
            color: white;
            padding: 5px 15px;
            border-radius: 20px;
            font-size: 14px;
            margin-bottom: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Header -->
        <div class="header">
            <h1>🎊 Felicity Event Management 🎊</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px;">${eventTypeLabel} Confirmation</p>
        </div>

        <!-- Content -->
        <div class="content">
            <div class="success-badge">✓ ${event.eventType === 'Merchandise' ? 'Purchase' : 'Registration'} Confirmed</div>
            
            <p style="font-size: 16px;">Hi <strong>${participantName}</strong>,</p>
            <p>
                ${event.eventType === 'Merchandise' 
                    ? `Your merchandise purchase has been confirmed! Your order will be ready for pickup as per the event details below.`
                    : `Congratulations! You have successfully registered for the event. We're excited to have you participate!`
                }
            </p>

            <!-- Ticket ID -->
            <div class="ticket-id">
                TICKET ID: ${ticketID}
            </div>

            <!-- Event Details -->
            <div class="ticket-box">
                <h2 style="margin-top: 0; color: #667eea;">📋 Event Details</h2>
                
                <div class="detail-row">
                    <div class="detail-label">Event Name:</div>
                    <div class="detail-value">${event.name}</div>
                </div>

                <div class="detail-row">
                    <div class="detail-label">Event Type:</div>
                    <div class="detail-value">${event.eventType}</div>
                </div>

                <div class="detail-row">
                    <div class="detail-label">Organized By:</div>
                    <div class="detail-value">${event.organizerID.organizerName || 'Event Organizer'}</div>
                </div>



                ${teamName ? `
                <div class="detail-row">
                    <div class="detail-label">Team Name:</div>
                    <div class="detail-value">${teamName}</div>
                </div>
                ` : ''}

                <div class="detail-row">
                    <div class="detail-label">Start Date & Time:</div>
                    <div class="detail-value">${eventStartDate}</div>
                </div>

                <div class="detail-row">
                    <div class="detail-label">End Date & Time:</div>
                    <div class="detail-value">${eventEndDate}</div>
                </div>

                ${event.venue ? `
                <div class="detail-row">
                    <div class="detail-label">Venue:</div>
                    <div class="detail-value">${event.venue}</div>
                </div>
                ` : ''}

                <div class="detail-row" style="border-bottom: none;">
                    <div class="detail-label">Registration Date:</div>
                    <div class="detail-value">${registrationDate}</div>
                </div>
            </div>

            <!-- QR Code -->
            <div class="qr-code">
                <h3 style="margin-top: 0; color: #667eea;">📱 Your Ticket QR Code</h3>
                <img src="cid:qrcode" alt="Ticket QR Code" style="max-width: 250px; height: auto;" />
                <div class="qr-label">
                    Present this QR code at the event entrance for verification
                </div>
            </div>

            <!-- Important Note -->
            <div class="note">
                <strong>⚠️ Important Instructions:</strong>
                <ul style="margin: 10px 0 0 0; padding-left: 20px;">
                    <li>Keep this email safe and accessible on your device</li>
                    <li>${event.eventType === 'Merchandise' 
                        ? 'Present this QR code to collect your merchandise'
                        : 'Present the QR code at the event entrance for check-in'
                    }</li>
                    <li>Arrive at least 15 minutes before the event starts</li>
                    <li>Screenshots of the QR code are also acceptable</li>
                </ul>
            </div>

            ${event.eventType === 'Merchandise' ? `
            <div style="background: #d1ecf1; border-left: 4px solid #17a2b8; padding: 15px; margin: 20px 0; border-radius: 5px;">
                <strong>🛍️ Merchandise Details:</strong>
                <p style="margin: 10px 0 0 0;">
                    Your purchase is confirmed! Please collect your item during the event hours.
                    Your QR code will be verified at pickup.
                </p>
            </div>
            ` : ''}

            <p style="margin-top: 30px;">
                If you have any questions, please contact the event organizer at 
                <a href="mailto:${event.organizerID.email}" style="color: #667eea; text-decoration: none;">
                    ${event.organizerID.email}
                </a>
            </p>

            <p style="font-size: 14px; color: #777;">
                Looking forward to seeing you at the event! 🎉
            </p>
        </div>

        <!-- Footer -->
        <div class="footer">
            <p><strong>Felicity Event Management System</strong></p>
            <p>This is an automated email. Please do not reply to this message.</p>
            <p style="margin-top: 10px; font-size: 11px;">
                © ${new Date().getFullYear()} Felicity Events. All rights reserved.
            </p>
        </div>
    </div>
</body>
</html>
        `;

        // Extract base64 data from data URL (format: data:image/png;base64,xxxxx)
        const base64Data = qrCodeDataURL.replace(/^data:image\/\w+;base64,/, '');

        const mailOptions = {
            from: `"Felicity Events" <${process.env.EMAIL_USER}>`,
            to: to,
            subject: `${event.eventType === 'Merchandise' ? '🛍️ Purchase' : '🎉 Registration'} Confirmed: ${event.name} - Ticket ${ticketID}`,
            html: htmlContent,
            attachments: [
                {
                    filename: 'qrcode.png',
                    content: base64Data,
                    encoding: 'base64',
                    cid: 'qrcode' // Content-ID to reference in HTML
                }
            ]
        };

        const info = await transporter.sendMail(mailOptions);
        
        console.log(`Ticket email sent successfully to ${to}`);
        console.log(`Message ID: ${info.messageId}`);
        
        return {
            success: true,
            messageId: info.messageId,
            recipient: to
        };

    } catch (error) {
        console.error('Email sending failed:', error);
        throw new Error(`Failed to send ticket email: ${error.message}`);
    }
}

// Verify email server connection
async function testEmailConnection() {
    try {
        const transporter = createTransporter();
        
        if (!transporter) {
            console.warn('Email service not configured. Skipping connection test.');
            return false;
        }
        
        await transporter.verify();
        console.log('Email server connection verified successfully');
        console.log(`Using: ${process.env.EMAIL_HOST} on port ${process.env.EMAIL_PORT}`);
        return true;
    } catch (error) {
        console.error('Email server connection failed:', error.message);
        return false;
    }
}

module.exports = {
    sendTicketEmail,
    testEmailConnection
};
