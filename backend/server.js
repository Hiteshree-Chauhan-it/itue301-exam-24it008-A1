require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');

const requestLogger = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const registerReminderListener = require('./listeners/reminderListener');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

// Enable CORS for the local Vite frontend
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  return next();
});

// Parse incoming JSON request bodies
app.use(express.json());

// Log every incoming request globally before routes
app.use(requestLogger);

// Mount all API routes under /api/v1
app.use('/api/v1', routes);

// Handle unknown routes and global errors
app.use(notFoundHandler);
app.use(errorHandler);

// Register asynchronous event listeners once at startup
registerReminderListener();

// Connect to MongoDB and start the Express server
const startServer = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB successfully.');

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}.`);
    });
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
};

startServer();
