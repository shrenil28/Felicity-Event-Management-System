/**
 * Felicity Event Management System — Main Server
 * Express.js application with MongoDB, Socket.IO, and scheduled tasks
 * @author Shrenil Patel
 */
const express = require("express");
const mongoose = require("mongoose");
const cors = require('cors');
const http = require('http');
const userRouter = require("./routes/user.js");
const eventRouter = require("./routes/event.js");
const adminRouter = require('./routes/admin.js');
const teamRouter = require('./routes/team.js');
const attendanceRouter = require('./routes/attendance.js');
const feedbackRouter = require('./routes/feedback.js');
const chatRouter = require('./routes/chat.js');
const cookieParser = require('cookie-parser');
const path = require('path');
const setupSocket = require('./socket.js');
const Event = require('./models/event.js');
require('dotenv').config();


const PORT = process.env.PORT || 8000;
const app=express();
const server = http.createServer(app);

// Setup Socket.IO
const io = setupSocket(server);

// CORS Configuration - Allow frontend to make requests
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// Middleware to parse cookies
app.use(cookieParser());

// Middleware to parse requests with body in JSON format
app.use(express.json());

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Connect to MongoDB
const mongoOptions = process.env.MONGO_URI.includes('mongodb+srv') ? { ssl: true, tls: true } : {};
mongoose
    .connect(process.env.MONGO_URI, mongoOptions)
    .then(async() => {
        console.log("Connected to MongoDB!");

        // Auto-update event statuses periodically
        async function updateEventStatuses() {
            try {
                const now = new Date();

                // Published → Ongoing: startDate <= now AND endDate > now
                const toOngoing = await Event.updateMany(
                    { status: 'Published', startDate: { $lte: now }, endDate: { $gt: now } },
                    { $set: { status: 'Ongoing' } }
                );

                // Ongoing → Closed: endDate <= now
                const toClosed = await Event.updateMany(
                    { status: 'Ongoing', endDate: { $lte: now } },
                    { $set: { status: 'Closed' } } 
                );

                if (toOngoing.modifiedCount > 0) {
                    console.log(`${toOngoing.modifiedCount} event(s) auto-set to Ongoing`);
                }
                if (toClosed.modifiedCount > 0) {
                    console.log(`${toClosed.modifiedCount} event(s) auto-set to Closed`);
                }
            } catch (err) {
                console.error('Event status auto-update error:', err.message);
            }
        }

        // Run immediately on startup, then every minute
        updateEventStatuses();
        setInterval(updateEventStatuses, 60 * 1000);
    });

// Server starts listening on PORT (using http server for Socket.IO)
server.listen(PORT , () => {
    console.log(`Server is running on Port : ${PORT}`);
});

// Routes
app.get("/" , (req,res) => {
    res.send("Hello from Express Server!");
});

// User Routes
app.use("/user" , userRouter);

// Event Routes
app.use("/event" , eventRouter);

// Admin Routes
app.use('/admin', adminRouter);

// Team Routes
app.use('/team', teamRouter);

// Attendance Routes
app.use('/attendance', attendanceRouter);

// Feedback Routes
app.use('/feedback', feedbackRouter);

// Chat Routes
app.use('/chat', chatRouter);