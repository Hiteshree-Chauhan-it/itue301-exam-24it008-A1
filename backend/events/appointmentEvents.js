const EventEmitter = require('events');

class AppointmentEmitter extends EventEmitter {}

// Single shared event emitter instance for appointment events
const appointmentEvents = new AppointmentEmitter();

module.exports = appointmentEvents;
