import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NavBar = () => {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  if (!token) {
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">MediSlot</div>

      <div className="navbar-links">
        <Link to="/book">Book Appointment</Link>
        <Link to="/my-appointments">My Appointments</Link>
        {role === 'doctor' && <Link to="/doctor">Doctor Panel</Link>}
      </div>

      <div className="navbar-user">
        <span className="user-info">
          {user?.name ? `${user.name} (${role})` : role}
        </span>
        <button type="button" className="btn-secondary" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </nav>
  );
};

export default NavBar;
