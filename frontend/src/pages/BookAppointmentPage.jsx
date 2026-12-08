import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bookAppointment, getDoctors } from '../api';
import { useAuth } from '../context/AuthContext';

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

const BookAppointmentPage = () => {
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [timeSlot, setTimeSlot] = useState(ALLOWED_TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState('in-person');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedAppointmentNo, setBookedAppointmentNo] = useState('');

  const { token, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchDoctors = async () => {
      setLoadingDoctors(true);
      setError('');
      try {
        const res = await getDoctors();
        const availableDoctors = (res.data || []).filter((doc) => doc.isAvailable);
        setDoctors(availableDoctors);
        if (availableDoctors.length > 0) {
          setDoctorId(availableDoctors[0]._id);
        }
      } catch (err) {
        setError(err.message || 'Unable to load doctors.');
      } finally {
        setLoadingDoctors(false);
      }
    };

    fetchDoctors();
  }, []);

  // Calculate payable fee during render without storing it in separate state
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedAppointmentNo('');

    if (!doctorId || !date || !timeSlot || !visitType) {
      setError('Please fill in all booking fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bookAppointment(
        { doctorId, date, timeSlot, visitType },
        token
      );
      setBookedAppointmentNo(res.data?.appointmentNo || '');
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Failed to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <h1>Book Appointment</h1>

      {loadingDoctors && <div className="loading-message">Loading doctors...</div>}
      {error && <div className="error-message">{error}</div>}
      {bookedAppointmentNo && (
        <div className="success-message">
          Appointment booked successfully! Your appointment number is{' '}
          <strong>{bookedAppointmentNo}</strong>.
        </div>
      )}

      <div className="card">
        <form onSubmit={handleSubmit} className="form">
          <div className="form-group">
            <label htmlFor="doctor">Doctor</label>
            <select
              id="doctor"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              disabled={loadingDoctors || submitting || doctors.length === 0}
            >
              {doctors.length === 0 ? (
                <option value="">No available doctors</option>
              ) : (
                doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="date">Date</label>
            <input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="timeSlot">Time Slot</label>
            <select
              id="timeSlot"
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              disabled={submitting}
            >
              {ALLOWED_TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="visitType">Visit Type</label>
            <select
              id="visitType"
              value={visitType}
              onChange={(e) => setVisitType(e.target.value)}
              disabled={submitting}
            >
              <option value="in-person">in-person</option>
              <option value="video">video</option>
            </select>
          </div>

          {selectedDoctor && (
            <div className="fee-summary">
              Payable Fee: <strong>₹{payableFee}</strong>
              {visitType === 'video' && ' (20% video discount applied)'}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loadingDoctors || submitting || doctors.length === 0}
          >
            {submitting ? 'Booking...' : 'Book Appointment'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default BookAppointmentPage;
