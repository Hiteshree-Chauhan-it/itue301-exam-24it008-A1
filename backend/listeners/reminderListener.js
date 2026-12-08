const appointmentEvents = require('../events/appointmentEvents');

let isRegistered = false;

// Register the appointment-booked listener once during server startup
const registerReminderListener = () => {
  if (isRegistered) {
    return;
  }

  appointmentEvents.on('appointment-booked', async (payload) => {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};

    try {
      console.log(
        `[REMINDER] start | appointmentNo=${appointmentNo} | doctor=${doctorName} | date=${date} | slot=${timeSlot} | time=${new Date().toISOString()}`
      );

      // Simulate asynchronous SMS reminder with a 2-second delay
      await new Promise((resolve) => setTimeout(resolve, 2000));

      console.log(
        `[REMINDER] done | appointmentNo=${appointmentNo} | time=${new Date().toISOString()}`
      );
    } catch (err) {
      console.error(
        `[REMINDER] error | appointmentNo=${appointmentNo} | message=${err.message}`
      );
    }
  });

  isRegistered = true;
};

module.exports = registerReminderListener;
