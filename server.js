require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { attachSocket } = require('./server/socket');

const app = express();
const server = http.createServer(app);
const origin = process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*';
const io = new Server(server, { cors: { origin, methods: ['GET', 'POST', 'PATCH', 'DELETE'] } });

app.use(cors({ origin }));
app.use(express.json({ limit: '1mb' }));
app.use((req, _res, next) => {
  req.io = io;
  next();
});

app.use('/api/auth', require('./server/routes/auth'));
app.use('/api/teams', require('./server/routes/team'));
app.use('/api/projects', require('./server/routes/project'));
app.use('/api/tasks', require('./server/routes/task'));
app.use('/api/overview', require('./server/routes/overview'));
app.use('/api/users', require('./server/routes/users'));
app.use('/api/chat', require('./server/routes/chat'));
app.use('/api', require('./server/routes/upload'));

// Lets the sign-in screen offer the demo accounts when running `npm run demo`.
app.get('/api/meta', (_req, res) => res.json({ demo: process.env.DEMO_MODE === '1' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));

// Serve the built client when it exists (single-service deploys).
const dist = path.join(__dirname, 'client', 'dist');
app.use(express.static(dist));
app.get(/^\/(?!api|socket\.io).*/, (_req, res, next) => {
  res.sendFile(path.join(dist, 'index.html'), (err) => err && next());
});

attachSocket(io);

const PORT = process.env.PORT || 8000;
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    server.listen(PORT, () => console.log(`API and sockets on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
