
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
    getDoctorAppointments,
    updateAppointmentStatus,
} from '../api';

const DoctorPanel = () => {
    const { token } = useAuth();

    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [updatingId, setUpdatingId] = useState(null);

    // Fetch appointments assigned to the logged-in doctor
    useEffect(() => {
        const fetchAppointments = async () => {
            try {
                setLoading(true);
                setError('');

                const response = await getDoctorAppointments(token);

                setAppointments(response.data || []);
            } catch (err) {
                setError(err.message || 'Failed to fetch appointments.');
            } finally {
                setLoading(false);
            }
        };

        if (token) {
            fetchAppointments();
        } else {
            setLoading(false);
            setError('Please login as a doctor.');
        }
    }, [token]);

    // Determine the next allowed appointment status
    const getNextStatus = (status) => {
        const transitions = {
            booked: 'checked-in',
            'checked-in': 'in-consultation',
            'in-consultation': 'completed',
        };

        return transitions[status] || null;
    };

    // Update appointment status
    const handleStatusUpdate = async (appointmentId, currentStatus) => {
        const nextStatus = getNextStatus(currentStatus);

        if (!nextStatus) return;

        try {
            setUpdatingId(appointmentId);
            setError('');

            await updateAppointmentStatus(
                appointmentId,
                nextStatus,
                token
            );

            // Update the UI after successful API response
            setAppointments((prevAppointments) =>
                prevAppointments.map((appointment) =>
                    appointment._id === appointmentId
                        ? { ...appointment, status: nextStatus }
                        : appointment
                )
            );
        } catch (err) {
            setError(err.message || 'Failed to update appointment status.');
        } finally {
            setUpdatingId(null);
        }
    };

    return (
        <div className="page-container">
            <h1>Doctor Panel</h1>

            <div className="card">
                <h2>Appointment Status Updates</h2>

                <p className="subtitle">
                    Manage patient appointments and update their consultation status.
                </p>
            </div>

            {loading && <p>Loading appointments...</p>}

            {error && (
                <p style={{ color: 'red' }}>
                    {error}
                </p>
            )}

            {!loading && !error && appointments.length === 0 && (
                <div className="card">
                    <p>No appointments found for this doctor.</p>
                </div>
            )}

            {!loading && appointments.length > 0 && (
                <div className="appointment-list">
                    {appointments.map((appointment) => {
                        const nextStatus = getNextStatus(appointment.status);

                        return (
                            <div className="card" key={appointment._id}>
                                <h3>
                                    Patient: {appointment.patientId?.name || 'Unknown Patient'}
                                </h3>

                                <p>
                                    <strong>Appointment No:</strong>{' '}
                                    {appointment.appointmentNo || 'N/A'}
                                </p>

                                <p>
                                    <strong>Date:</strong>{' '}
                                    {appointment.date
                                        ? new Date(appointment.date).toLocaleDateString()
                                        : 'N/A'}
                                </p>

                                <p>
                                    <strong>Time:</strong>{' '}
                                    {appointment.timeSlot || 'N/A'}
                                </p>

                                <p>
                                    <strong>Visit Type:</strong>{' '}
                                    {appointment.visitType || 'N/A'}
                                </p>

                                <p>
                                    <strong>Consultation Fee:</strong>{' '}
                                    ₹{appointment.fee ?? 'N/A'}
                                </p>

                                <p>
                                    <strong>Status:</strong>{' '}
                                    {appointment.status}
                                </p>

                                {nextStatus && (
                                    <button
                                        disabled={updatingId === appointment._id}
                                        onClick={() =>
                                            handleStatusUpdate(
                                                appointment._id,
                                                appointment.status
                                            )
                                        }
                                    >
                                        {updatingId === appointment._id
                                            ? 'Updating...'
                                            : `Mark as ${nextStatus}`}
                                    </button>
                                )}

                                {appointment.status === 'completed' && (
                                    <p>Appointment completed.</p>
                                )}

                                {appointment.status === 'cancelled' && (
                                    <p>Appointment cancelled.</p>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default DoctorPanel;
