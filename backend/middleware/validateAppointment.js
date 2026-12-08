const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');

// Validate appointment booking payload before any database call
const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body;

  if (!doctorId || !mongoose.Types.ObjectId.isValid(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or missing doctorId.',
    });
  }

  if (!date) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date is required.',
    });
  }

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment date format.',
    });
  }

  // Compare date-only in UTC so booking for today is allowed, but past dates are rejected
  const appointmentDay = parsedDate.toISOString().slice(0, 10);
  const todayDay = new Date().toISOString().slice(0, 10);
  if (appointmentDay < todayDay) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past.',
    });
  }

  const allowedSlots = Appointment.ALLOWED_TIME_SLOTS;
  if (!timeSlot || !allowedSlots.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots are: ${allowedSlots.join(', ')}.`,
    });
  }

  if (!visitType || !['in-person', 'video'].includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid visitType. Must be either "in-person" or "video".',
    });
  }

  return next();
};

module.exports = validateAppointment;
