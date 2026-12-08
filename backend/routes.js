const express = require('express');
const mongoose = require('mongoose');
const NodeCache = require('node-cache');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const User = require('./models/User');
const Doctor = require('./models/Doctor');
const Appointment = require('./models/Appointment');
const authGuard = require('./middleware/authGuard');
const authorize = require('./middleware/authorize');
const validateAppointment = require('./middleware/validateAppointment');
const appointmentEvents = require('./events/appointmentEvents');

const router = express.Router();

// Cache instance with 60-second TTL for doctors list
const cache = new NodeCache({ stdTTL: 60 });
const DOCTORS_CACHE_KEY = 'doctors:all';

// Allowed forward-only status transitions for doctors
const NEXT_STATUS_MAP = {
    booked: 'checked-in',
    'checked-in': 'in-consultation',
    'in-consultation': 'completed',
};

// Normalize date input to UTC midnight so same-date slot checks are consistent
const normalizeDate = (dateInput) => {
    const dayString = new Date(dateInput).toISOString().slice(0, 10);
    return new Date(`${dayString}T00:00:00.000Z`);
};

// 1. POST /api/v1/auth/register (Public)
router.post('/auth/register', async (req, res, next) => {
    try {
        const { name, email, password, phone } = req.body;

        if (!name || !email || !password || !phone) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, password, and phone are required.',
            });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered.',
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        // Always force role to 'patient' and ignore any role sent by client
        const user = new User({
            name,
            email,
            password: hashedPassword,
            phone,
            role: 'patient',
        });

        await user.save();

        return res.status(201).json({
            success: true,
            message: 'User registered successfully.',
            data: user.toJSON(),
        });
    } catch (err) {
        return next(err);
    }
});

// 2. POST /api/v1/auth/login (Public)
router.post('/auth/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required.',
            });
        }

        // Explicitly select password since it is select: false on the schema
        const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
            '+password'
        );

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.',
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.',
            });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        return res.status(200).json({
            success: true,
            message: 'Login successful.',
            token,
            role: user.role,
            user: user.toJSON(),
        });
    } catch (err) {
        return next(err);
    }
});

// 3. GET /api/v1/doctors (Public, cached for 60s)
router.get('/doctors', async (_req, res, next) => {
    try {
        const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
        if (cachedDoctors) {
            res.set('X-Cache', 'HIT');
            return res.status(200).json({
                success: true,
                data: cachedDoctors,
            });
        }

        const doctors = await Doctor.find().select(
            'name specialization consultationFee isAvailable'
        );

        cache.set(DOCTORS_CACHE_KEY, doctors);
        res.set('X-Cache', 'MISS');

        return res.status(200).json({
            success: true,
            data: doctors,
        });
    } catch (err) {
        return next(err);
    }
});

// 4. PATCH /api/v1/doctors/:id (Protected: doctor)
router.patch(
    '/doctors/:id',
    authGuard,
    authorize('doctor'),
    async (req, res, next) => {
        try {
            const { id } = req.params;

            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid doctor ID.',
                });
            }

            const doctor = await Doctor.findById(id);
            if (!doctor) {
                return res.status(404).json({
                    success: false,
                    message: 'Doctor not found.',
                });
            }

            // Use explicit boolean if provided, otherwise toggle current availability
            if (typeof req.body.isAvailable === 'boolean') {
                doctor.isAvailable = req.body.isAvailable;
            } else {
                doctor.isAvailable = !doctor.isAvailable;
            }

            await doctor.save();
            cache.del(DOCTORS_CACHE_KEY);

            return res.status(200).json({
                success: true,
                message: 'Doctor availability updated.',
                data: doctor,
            });
        } catch (err) {
            return next(err);
        }
    }
);

// 5. POST /api/v1/appointments (Protected: patient)
router.post(
    '/appointments',
    authGuard,
    authorize('patient'),
    validateAppointment,
    async (req, res, next) => {
        try {
            const { doctorId, date, timeSlot, visitType } = req.body;

            const doctor = await Doctor.findById(doctorId);
            if (!doctor || !doctor.isAvailable) {
                return res.status(400).json({
                    success: false,
                    message: 'Selected doctor does not exist or is currently unavailable.',
                });
            }

            const appointmentDate = normalizeDate(date);

            // Check if doctor already has an active (non-cancelled) booking for this slot
            const conflictingAppointment = await Appointment.findOne({
                doctorId,
                date: appointmentDate,
                timeSlot,
                status: { $ne: 'cancelled' },
            });

            if (conflictingAppointment) {
                return res.status(409).json({
                    success: false,
                    message: 'This time slot is already booked for the selected doctor.',
                });
            }

            // Calculate fee on backend (ignore any fee sent by client)
            const fee =
                visitType === 'video'
                    ? Math.round(doctor.consultationFee * 0.8)
                    : doctor.consultationFee;

            // Generate unique appointment number: MS-<timestamp>-<4 random digits>
            const randomDigits = Math.floor(1000 + Math.random() * 9000);
            const appointmentNo = `MS-${Date.now()}-${randomDigits}`;

            const appointment = new Appointment({
                appointmentNo,
                patientId: req.user.id,
                doctorId,
                date: appointmentDate,
                timeSlot,
                visitType,
                fee,
                status: 'booked',
            });

            await appointment.save();

            // Emit event asynchronously; API does not wait for listener completion
            appointmentEvents.emit('appointment-booked', {
                appointmentNo: appointment.appointmentNo,
                doctorName: doctor.name,
                date: appointmentDate.toISOString().slice(0, 10),
                timeSlot: appointment.timeSlot,
            });

            return res.status(201).json({
                success: true,
                message: 'Appointment booked successfully.',
                data: appointment,
            });
        } catch (err) {
            return next(err);
        }
    }
);

// 6. GET /api/v1/appointments/my (Protected: patient)
router.get(
    '/appointments/my',
    authGuard,
    authorize('patient'),
    async (req, res, next) => {
        try {
            const appointments = await Appointment.find({ patientId: req.user.id })
                .sort({ date: -1, createdAt: -1 })
                .populate('doctorId', 'name specialization');

            return res.status(200).json({
                success: true,
                data: appointments,
            });
        } catch (err) {
            return next(err);
        }
    }
);

// 7. PATCH /api/v1/appointments/:id/cancel (Protected: patient)
router.patch(
    '/appointments/:id/cancel',
    authGuard,
    authorize('patient'),
    async (req, res, next) => {
        try {
            const { id } = req.params;

            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid appointment ID.',
                });
            }

            const appointment = await Appointment.findById(id);
            if (!appointment) {
                return res.status(404).json({
                    success: false,
                    message: 'Appointment not found.',
                });
            }

            if (appointment.patientId.toString() !== req.user.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You can only cancel your own appointments.',
                });
            }

            if (appointment.status !== 'booked') {
                return res.status(400).json({
                    success: false,
                    message: `Cannot cancel an appointment with status "${appointment.status}".`,
                });
            }

            appointment.status = 'cancelled';
            await appointment.save();

            return res.status(200).json({
                success: true,
                message: 'Appointment cancelled successfully.',
                data: appointment,
            });
        } catch (err) {
            return next(err);
        }
    }
);

// 8. PATCH /api/v1/appointments/:id/status (Protected: doctor)
// 8. GET /api/v1/appointments/doctor (Protected: doctor)
router.get(
    '/appointments/doctor',
    authGuard,
    authorize('doctor'),
    async (req, res, next) => {
        try {
            // Find the doctor's profile using their login User ID
            const doctor = await Doctor.findOne({
                userId: req.user.id,
            });

            if (!doctor) {
                return res.status(404).json({
                    success: false,
                    message: 'Doctor profile not found for this account.',
                });
            }

            // Fetch appointments connected to the Doctor profile ID
            const appointments = await Appointment.find({
                doctorId: doctor._id,
            })
                .sort({ date: 1, timeSlot: 1 })
                .populate('patientId', 'name email phone');

            return res.status(200).json({
                success: true,
                data: appointments,
            });
        } catch (err) {
            return next(err);
        }
    }
);


// PATCH /api/v1/appointments/:id/status (Protected: doctor)
router.patch(
    '/appointments/:id/status',
    authGuard,
    authorize('doctor'),
    async (req, res, next) => {
        try {
            const { id } = req.params;
            const { status } = req.body;

            // Validate appointment ID
            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid appointment ID.',
                });
            }

            // Find doctor profile using logged-in User ID
            const doctor = await Doctor.findOne({
                userId: req.user.id,
            });

            if (!doctor) {
                return res.status(404).json({
                    success: false,
                    message: 'Doctor profile not found for this account.',
                });
            }

            // Find appointment
            const appointment = await Appointment.findById(id);

            if (!appointment) {
                return res.status(404).json({
                    success: false,
                    message: 'Appointment not found.',
                });
            }

            // Ensure appointment belongs to this doctor
            if (appointment.doctorId.toString() !== doctor._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. This appointment does not belong to you.',
                });
            }

            // Validate forward-only status transition
            const expectedNextStatus = NEXT_STATUS_MAP[appointment.status];

            if (!expectedNextStatus || status !== expectedNextStatus) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid status transition from "${appointment.status}".`,
                });
            }

            // Update appointment status
            appointment.status = status;
            await appointment.save();

            return res.status(200).json({
                success: true,
                message: 'Appointment status updated successfully.',
                data: appointment,
            });
        } catch (err) {
            return next(err);
        }
    }
);


module.exports = router;
