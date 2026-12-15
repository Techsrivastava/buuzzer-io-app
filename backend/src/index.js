// const http = require('http');
// const express = require('express');
// const cors = require('cors');
// const { Server } = require('socket.io');
// require('dotenv').config();
// const mongoose = require('./db/mongo');

// const authRoutes = require('./routes/auth');
// const userRoutes = require('./routes/users');
// const interviewRoutes = require('./routes/interviews');
// const adminRoutes = require('./routes/admin');
// const contactRoutes = require('./routes/contact');
// const aiRoutes = require('./routes/ai');
// const transcribeRoutes = require('./routes/transcribe');
// const deepgramRoutes = require('./routes/deepgram');
// const configRoutes = require('./routes/config');
// const meetingRoutes = require('./routes/meetings');
// const Meeting = require('./models/meeting');

// const app = express();

// app.use(cors());
// app.use(express.json());

// app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// app.use('/api/auth', authRoutes);
// app.use('/api/users', userRoutes);
// app.use('/api/interviews', interviewRoutes);
// app.use('/api/admin', adminRoutes);
// app.use('/api/contact', contactRoutes);
// app.use('/api/ai', aiRoutes);
// app.use('/api/transcribe', transcribeRoutes);
// app.use('/api/deepgram', deepgramRoutes);
// app.use('/api/config', configRoutes);
// app.use('/api/meetings', meetingRoutes);

// const server = http.createServer(app);
// const frontendOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
//   .split(',')
//   .map((origin) => origin.trim())
//   .filter(Boolean);
// const io = new Server(server, {
//   cors: {
//     origin: frontendOrigins,
//     methods: ['GET', 'POST'],
//     credentials: true,
//   },
// });

// io.on('connection', (socket) => {
//   socket.on('join_meeting', async ({ meetingId, meetingKey, role }) => {
//     if (!meetingId || !meetingKey) {
//       socket.emit('meeting_error', { message: 'Missing meeting reference' });
//       return;
//     }
//     try {
//       const meeting = await Meeting.findById(meetingId);
//       if (!meeting || meeting.meetingKey !== meetingKey.toUpperCase()) {
//         socket.emit('meeting_error', { message: 'Meeting not found or invalid key' });
//         return;
//       }
//       socket.join(meetingId);
//       socket.data.meetingId = meetingId;
//       socket.data.meetingKey = meetingKey.toUpperCase();
//       socket.data.role = role;
//       socket.emit('meeting_joined', {
//         meetingId,
//         meetingKey: meeting.meetingKey,
//         status: meeting.status,
//       });
//       socket.emit('meeting_status', { status: meeting.status });
//     } catch (err) {
//       console.error('Socket join error', err);
//       socket.emit('meeting_error', { message: 'Failed to join meeting' });
//     }
//   });

//   socket.on('meeting_transcript_chunk', async ({ meetingId, text }) => {
//     if (!meetingId || !text) return;
//     if (socket.data.role !== 'mentor') return;
//     try {
//       const meeting = await Meeting.findById(meetingId);
//       if (!meeting) return;
//       const trimmed = text.trim();
//       if (!trimmed) return;
//       const existingTranscript = meeting.transcript || '';
//       meeting.transcript = existingTranscript
//         ? `${existingTranscript}\n${trimmed}`
//         : trimmed;
//       await meeting.save();
//       io.to(meetingId).emit('meeting_transcript_chunk', {
//         text: trimmed,
//         timestamp: new Date().toISOString(),
//         from: 'mentor',
//       });
//     } catch (err) {
//       console.error('Failed to append transcript chunk', err);
//     }
//   });

//   socket.on('meeting_status_update', ({ meetingId, status }) => {
//     const valid = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'];
//     if (!meetingId || !status || !valid.includes(status)) return;
//     if (socket.data.role !== 'mentor') return;
//     io.to(meetingId).emit('meeting_status', { status });
//   });

//   socket.on('meeting_end', async ({ meetingId }) => {
//     if (!meetingId) return;
//     if (socket.data.role !== 'mentor') return;
//     try {
//       const meeting = await Meeting.findById(meetingId);
//       if (!meeting) return;
//       meeting.status = 'COMPLETED';
//       await meeting.save();
//       io.to(meetingId).emit('meeting_status', { status: 'COMPLETED' });
//     } catch (err) {
//       console.error('Failed to mark meeting completed', err);
//     }
//   });
// });

// let serverStarted = false;

// const startServer = () => {
//   if (serverStarted) return;
//   serverStarted = true;
//   const port = process.env.PORT || 4000;
//   server.listen(port, () => {
//     console.log(`Server running on port ${port}`);
//   });
// };

// if (mongoose.connection.readyState === 1) {
//   startServer();
// } else {
//   mongoose.connection.once('connected', startServer);
// }

// backend/src/index.js
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();
const mongoose = require('./db/mongo');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const interviewRoutes = require('./routes/interviews');
const adminRoutes = require('./routes/admin');
const contactRoutes = require('./routes/contact');
const aiRoutes = require('./routes/ai');
const User = require('./models/user');
const bcrypt = require('bcryptjs');
const transcribeRoutes = require('./routes/transcribe');
const deepgramRoutes = require('./routes/deepgram');
const configRoutes = require('./routes/config');
const meetingRoutes = require('./routes/meetings');
const Meeting = require('./models/meeting');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/transcribe', transcribeRoutes);
app.use('/api/deepgram', deepgramRoutes);
app.use('/api/config', configRoutes);
app.use('/api/meetings', meetingRoutes);

const server = http.createServer(app);

const frontendOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: frontendOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

io.on('connection', (socket) => {
  // --- meeting socket handlers (kept from your original file) ---
  socket.on('join_meeting', async ({ meetingId, meetingKey, role }) => {
    if (!meetingId || !meetingKey) {
      socket.emit('meeting_error', { message: 'Missing meeting reference' });
      return;
    }
    try {
      const meeting = await Meeting.findById(meetingId);
      if (!meeting || meeting.meetingKey !== meetingKey.toUpperCase()) {
        socket.emit('meeting_error', { message: 'Meeting not found or invalid key' });
        return;
      }
      socket.join(meetingId);
      socket.data.meetingId = meetingId;
      socket.data.meetingKey = meetingKey.toUpperCase();
      socket.data.role = role;
      socket.emit('meeting_joined', {
        meetingId,
        meetingKey: meeting.meetingKey,
        status: meeting.status,
      });
      socket.emit('meeting_status', { status: meeting.status });
    } catch (err) {
      console.error('Socket join error', err);
      socket.emit('meeting_error', { message: 'Failed to join meeting' });
    }
  });

  socket.on('meeting_transcript_chunk', async ({ meetingId, text }) => {
    if (!meetingId || !text) return;
    if (socket.data.role !== 'mentor') return;
    try {
      const meeting = await Meeting.findById(meetingId);
      if (!meeting) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      const existingTranscript = meeting.transcript || '';
      meeting.transcript = existingTranscript ? `${existingTranscript}\n${trimmed}` : trimmed;
      await meeting.save();
      io.to(meetingId).emit('meeting_transcript_chunk', {
        text: trimmed,
        timestamp: new Date().toISOString(),
        from: 'mentor',
      });
    } catch (err) {
      console.error('Failed to append transcript chunk', err);
    }
  });

  socket.on('meeting_status_update', ({ meetingId, status }) => {
    const valid = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'];
    if (!meetingId || !status || !valid.includes(status)) return;
    if (socket.data.role !== 'mentor') return;
    io.to(meetingId).emit('meeting_status', { status });
  });

  socket.on('meeting_end', async ({ meetingId }) => {
    if (!meetingId) return;
    if (socket.data.role !== 'mentor') return;
    try {
      const meeting = await Meeting.findById(meetingId);
      if (!meeting) return;
      meeting.status = 'COMPLETED';
      await meeting.save();
      io.to(meetingId).emit('meeting_status', { status: 'COMPLETED' });
    } catch (err) {
      console.error('Failed to mark meeting completed', err);
    }
  });
});

let serverStarted = false;

// accept numeric PORT; fallback 4000
const port = Number.parseInt(process.env.PORT, 10) || 4000;
// optional HOST environment variable — if not set, Node will choose OS default.
// IMPORTANT: avoid forcing "0.0.0.0" on Windows if you had permission troubles
const host = process.env.HOST || undefined;

server.on('error', (err) => {
  if (err.syscall !== 'listen') {
    console.error('Server error:', err);
    process.exit(1);
  }

  const bind = typeof port === 'string' ? `Pipe ${port}` : `Port ${port}`;

  switch (err.code) {
    case 'EACCES':
      console.error(`${bind} requires elevated privileges (EACCES).`);
      console.error('Try running the process as Administrator or use a different PORT/HOST.');
      process.exit(1);
      break;
    case 'EADDRINUSE':
      console.error(`${bind} is already in use (EADDRINUSE).`);
      console.error('Kill the other process or change PORT in your .env.');
      process.exit(1);
      break;
    default:
      console.error('Unexpected listen error:', err);
      process.exit(1);
  }
});

server.on('listening', () => {
  console.log(`Server listening on ${host || '0.0.0.0'}:${port}`);
});

const startServer = () => {
  if (serverStarted) return;
  serverStarted = true;

  // If host is undefined, Node will bind to all interfaces using platform default.
  // On Windows avoid explicitly using "0.0.0.0" if you had permission issues.
  if (host) {
    server.listen(port, host);
  } else {
    server.listen(port);
  }
};

// Start after mongoose connects
const ensureAdminAndStart = async () => {
  try {
    console.log('MongoDB connected — checking admin user...');

    const existingAdmin = await User.findOne({ role: 'admin' });
    if (!existingAdmin) {
      // change these values before production
      const ADMIN_EMAIL = process.env.BOOTSTRAP_ADMIN_EMAIL;
      const ADMIN_PASSWORD = process.env.BOOTSTRAP_ADMIN_PASSWORD;
      if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        console.warn('Admin bootstrap skipped: configure BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD.');
        return;
      }

      // bcrypt hash (store in passwordHash per your schema)
      const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

      await User.create({
        name: 'Super Admin',
        email: ADMIN_EMAIL,
        loginId: ADMIN_EMAIL,   // required by your schema
        passwordHash: passwordHash, // required by your schema
        role: 'admin',
        isActive: true,
        createdAt: new Date()
      });

      console.log('Admin bootstrap completed.');

    } else {
      console.log('✔ Admin user already exists');
    }
  } catch (err) {
    console.error('Failed to ensure admin user:', err);
    // do not exit — still attempt to start the server
  } finally {
    startServer();
  }
};

if (mongoose.connection.readyState === 1) {
  ensureAdminAndStart();
} else {
  mongoose.connection.once('connected', ensureAdminAndStart);
}

// graceful shutdown
const graceful = async () => {
  console.log('Shutting down server...');
  try {
    io.close();
    server.close(() => {
      console.log('HTTP server closed');
    });
    if (mongoose && mongoose.connection) {
      await mongoose.connection.close();
      console.log('MongoDB connection closed');
    }
    process.exit(0);
  } catch (err) {
    console.error('Error during graceful shutdown', err);
    process.exit(1);
  }
};

process.on('SIGINT', graceful);
process.on('SIGTERM', graceful);

