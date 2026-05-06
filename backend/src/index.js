require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');

// Validate JWT_SECRET in production
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable must be set in production!');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3001;
const fs = require('fs');
const logStream = fs.createWriteStream(path.join(__dirname, '../backend_daemon.log'), { flags: 'a' });

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    callback(null, true);
  },
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

app.use((req, res, next) => {
  // Skip logging for static resources and health checks
  if (!req.url.startsWith('/uploads') && req.url !== '/') {
    const log = `[${new Date().toISOString()}] ${req.method} ${req.url}\n`;
    logStream.write(log);
  }
  next();
});

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Initial admin setup
const setupAdmin = () => {
  try {
    const admin = db.prepare('SELECT * FROM users WHERE username = ?').get('admin');
    if (!admin) {
      const passwordHash = bcrypt.hashSync('admin123', 10);
      db.prepare('INSERT INTO users (username, password_hash, real_name, role) VALUES (?, ?, ?, ?)')
        .run('admin', passwordHash, 'Administrator', 'admin');
      console.log('Default admin created: admin / admin123');
    }
  } catch (err) {
    console.error('Admin setup failed:', err.message);
  }
};
setupAdmin();

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/projects/:projectId/operations', require('./routes/operations'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/users', require('./routes/users'));

app.get('/', (req, res) => {
  res.send('创南墙 API is running');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});
