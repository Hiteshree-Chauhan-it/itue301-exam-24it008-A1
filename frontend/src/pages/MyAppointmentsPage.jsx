import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cancelAppointment, getMyAppointments } from '../api';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';

const MyAppointmentsPage = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');

  const { token, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAppointments = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await getMyAppointments(token);
        setAppointments(res.data || []);
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        setError('Unable to load your appointments. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchAppointments();
    }
  }, [token, logout, navigate]);

  const handleCancel = async (appointmentNo) => {
    const target = appointments.find(
      (item) => item.appointmentNo === appointmentNo
    );
    if (!target) return;

    setError('');
    try {
      const res = await cancelAppointment(target._id, token);
      const updated = res.data;
      setAppointments((prev) =>
        prev.map((item) =>
          item._id === target._id ? { ...item, status: updated.status } : item
        )
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Unable to cancel appointment.');
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus =
      statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisitType =
      visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

  return (
    <div className="page-container">
      <h1>My Appointments</h1>

      <div className="filters-bar">
        <div className="filter-group">
          <label htmlFor="statusFilter">Status</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All</option>
            <option value="booked">booked</option>
            <option value="checked-in">checked-in</option>
            <option value="in-consultation">in-consultation</option>
            <option value="completed">completed</option>
            <option value="cancelled">cancelled</option>
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="visitTypeFilter">Visit Type</label>
          <select
            id="visitTypeFilter"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            <option value="All">All</option>
            <option value="in-person">in-person</option>
            <option value="video">video</option>
          </select>
        </div>
      </div>

      {loading && (
        <div className="loading-message">Loading your appointments...</div>
      )}

      {error && <div className="error-message">{error}</div>}

      {!loading && !error && filteredAppointments.length === 0 && (
        <div className="empty-message">No appointments found.</div>
      )}

      <div className="appointments-list">
        {filteredAppointments.map((appt) => (
          <AppointmentCard
            key={appt._id || appt.appointmentNo}
            appointmentNo={appt.appointmentNo}
            doctorName={appt.doctorId?.name || 'Doctor'}
            date={appt.date}
            timeSlot={appt.timeSlot}
            visitType={appt.visitType}
            status={appt.status}
            fee={appt.fee}
            onCancel={handleCancel}
          />
        ))}
      </div>
    </div>
  );
};

export default MyAppointmentsPage;
