const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

// Reusable fetch helper with automatic Authorization header and JSON parsing
const apiRequest = async (endpoint, { method = 'GET', body, token } = {}) => {
    const headers = {};

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${BASE_URL}${endpoint}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(data.message || 'Request failed. Please try again.');
        error.status = response.status;
        throw error;
    }

    return data;
};

export const loginUser = (credentials) =>
    apiRequest('/auth/login', {
        method: 'POST',
        body: credentials,
    });

export const registerUser = (userData) =>
    apiRequest('/auth/register', {
        method: 'POST',
        body: userData,
    });

export const getDoctors = () => apiRequest('/doctors');

export const bookAppointment = (appointmentData, token) =>
    apiRequest('/appointments', {
        method: 'POST',
        body: appointmentData,
        token,
    });

export const getMyAppointments = (token) =>
    apiRequest('/appointments/my', {
        method: 'GET',
        token,
    });

export const cancelAppointment = (id, token) =>
    apiRequest(`/appointments/${id}/cancel`, {
        method: 'PATCH',
        token,
    });

export const updateDoctorAvailability = (id, isAvailable, token) =>
    apiRequest(`/doctors/${id}`, {
        method: 'PATCH',
        body: typeof isAvailable === 'boolean' ? { isAvailable } : {},
        token,
    });

export const updateAppointmentStatus = (id, status, token) =>
    apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: { status },
        token,
    });

export const getDoctorAppointments = (token) =>
    apiRequest('/appointments/doctor', {
        method: 'GET',
        token,
    });