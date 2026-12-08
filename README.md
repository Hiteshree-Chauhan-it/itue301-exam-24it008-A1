# MediSlot – Clinic Appointment Booking System

A MERN stack web application for managing clinic appointments. Patients can book and track appointments, while doctors can manage appointment availability and visit status.

## Features

- JWT-based authentication with role-based access control.
- Patient appointment booking and tracking.
- Doctor availability management.
- Appointment cancellation and status updates.
- Appointment fee calculation for in-person and video visits.
- MongoDB schema validation using Mongoose.
- Lazy loading of the Doctor Panel.
- In-memory caching using NodeCache.
- Event-driven asynchronous reminder processing.
- Request logging and error handling.

## Tech Stack

- **Frontend:** React, Vite, React Router, Context API
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Authentication:** JWT, bcrypt
- **Caching:** NodeCache
- **Event Processing:** Node.js EventEmitter

## Project Structure

```text
medislot/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env
│   └── package.json
│
├── backend/
│   ├── models/
│   ├── middleware/
│   ├── events/
│   ├── listeners/
│   ├── routes.js
│   ├── server.js
│   ├── .env
│   └── package.json
│
├── .env.example
├── .gitignore
└── README.md