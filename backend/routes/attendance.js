const express = require('express');
const attendanceRouter = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
    handleScanAttendance,
    handleManualAttendance,
    handleGetAttendanceDashboard,
    handleExportAttendanceCSV,
    handleUndoAttendance
} = require('../controllers/attendance');

// All attendance routes require Organizer role
attendanceRouter.post('/scan', protect, authorize('Organizer'), handleScanAttendance);
attendanceRouter.post('/manual', protect, authorize('Organizer'), handleManualAttendance);
attendanceRouter.get('/event/:eventId/dashboard', protect, authorize('Organizer'), handleGetAttendanceDashboard);
attendanceRouter.get('/event/:eventId/export', protect, authorize('Organizer'), handleExportAttendanceCSV);
attendanceRouter.delete('/:attendanceId', protect, authorize('Organizer'), handleUndoAttendance);

module.exports = attendanceRouter;
