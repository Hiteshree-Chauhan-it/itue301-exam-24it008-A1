const mongoose = require('mongoose');

// Eight allowed clinic consultation time slots
const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required'],
      unique: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient ID is required'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor ID is required'],
    },
    date: {
      type: Date,
      required: [true, 'Appointment date is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: `Time slot must be one of: ${ALLOWED_TIME_SLOTS.join(', ')}`,
      },
    },
    visitType: {
      type: String,
      enum: ['in-person', 'video'],
      default: 'in-person',
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required'],
      min: [0, 'Fee cannot be negative'],
    },
    status: {
      type: String,
      enum: ['booked', 'checked-in', 'in-consultation', 'completed', 'cancelled'],
      default: 'booked',
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for checking doctor slot availability
appointmentSchema.index({ doctorId: 1, date: 1, timeSlot: 1 });

// Compound index for fetching a patient's appointments sorted newest first
appointmentSchema.index({ patientId: 1, date: -1 });

const Appointment = mongoose.model('Appointment', appointmentSchema);
Appointment.ALLOWED_TIME_SLOTS = ALLOWED_TIME_SLOTS;

module.exports = Appointment;
