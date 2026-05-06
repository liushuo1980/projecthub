const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const Jimp = require('jimp');
const fs = require('fs');

// Validate JWT_SECRET in production
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable must be set in production!');
  process.exit(1);
}

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set!');
  process.exit(1);
}
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

// Auth middleware (internal use for this router)
const authenticate = (req, res, next) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ message: 'Unauthorized' });
  try {
    const user = jwt.verify(token, JWT_SECRET);
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

const isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin' && req.user.role !== 'teacher') {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
};

// Search users for invitation
router.get('/search', authenticate, (req, res) => {
  const { query } = req.query;
  if (!query) return res.json([]);
  try {
    const users = db.prepare(`
      SELECT id, username, real_name, email, avatar_url, bio 
      FROM users 
      WHERE (username LIKE ? OR email LIKE ? OR real_name LIKE ?)
      AND role != 'admin' AND is_active = 1
      LIMIT 10
    `).all(`%${query}%`, `%${query}%`, `%${query}%`);
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: 'Search failed' });
  }
});

// Avatar Upload Endpoint
router.post('/avatar', authenticate, upload.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

  try {
    const filename = `avatar-${req.user.id}-${Date.now()}.jpg`;
    const filepath = path.join(__dirname, '../../uploads/avatars/', filename);
    
    // Create directory if not exists
    const dir = path.dirname(filepath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const image = await Jimp.read(req.file.buffer);
    await image.cover(400, 400).quality(80).write(filepath);

    const avatarUrl = `uploads/avatars/${filename}`;
    
    // Update user record
    db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, req.user.id);

    res.json({ avatar_url: avatarUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error processing avatar' });
  }
});

// Batch import users
router.post('/import', authenticate, isAdmin, async (req, res) => {
  const { users } = req.body;

  if (!Array.isArray(users)) {
    return res.status(400).json({ message: 'Invalid data format. Expected an array of users.' });
  }

  const insert = db.prepare('INSERT INTO users (username, password_hash, real_name, student_id, class_name, role, email) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const checkUsername = db.prepare('SELECT id FROM users WHERE username = ?');
  const checkEmail = db.prepare('SELECT id FROM users WHERE email = ? AND email IS NOT NULL');

  const results = {
    success: 0,
    skipped: 0,
    errors: []
  };

  const transaction = db.transaction((usersToImport) => {
    for (const user of usersToImport) {
      try {
        const username = user.username?.toString()?.trim();
        const email = user.email?.toString()?.trim() || null;
        if (!username) continue;

        const existingUser = checkUsername.get(username);
        if (existingUser) {
          results.skipped++;
          results.errors.push(`跳过 ${username}: 用户名已存在`);
          continue;
        }

        if (email) {
          const existingEmail = checkEmail.get(email);
          if (existingEmail) {
            results.skipped++;
            results.errors.push(`跳过 ${username}: 邮箱 ${email} 已被占用`);
            continue;
          }
        }

        const passwordHash = bcrypt.hashSync(user.password?.toString() || 'student123', 10);
        insert.run(
          username, 
          passwordHash, 
          user.real_name || username, 
          user.student_id || null,
          user.class_name || null,
          user.role || 'student',
          email
        );
        results.success++;
      } catch (err) {
        results.errors.push(`导入 ${user.username} 出错: ${err.message}`);
      }
    }
  });

  transaction(users);
  res.json(results);
});

// Get all users (Paginated)
router.get('/', authenticate, isAdmin, (req, res) => {
  const { page = 1, limit = 20, search = '', sortCol = 'created_at', sortDir = 'DESC' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const searchPattern = `%${search}%`;
  
  console.log(`[USERS DEBUG] Fetching list: search="${search}", page=${page}, limit=${limit}`);

  // Validate sortCol to prevent SQL injection
  const allowedCols = ['username', 'real_name', 'student_id', 'role', 'created_at', 'last_login_at'];
  const finalSortCol = allowedCols.includes(sortCol) ? sortCol : 'created_at';
  const finalSortDir = sortDir.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  try {
    const total = db.prepare(`
      SELECT COUNT(*) as count FROM users 
      WHERE (username LIKE ? OR real_name LIKE ? OR student_id LIKE ?)
    `).get(searchPattern, searchPattern, searchPattern).count;

    console.log(`[USERS DEBUG] Total users found: ${total}`);

    const users = db.prepare(`
      SELECT id, username, real_name, student_id, class_name, role, avatar_url, email, bio, created_at, last_login_at, is_active 
      FROM users 
      WHERE (username LIKE ? OR real_name LIKE ? OR student_id LIKE ?)
      ORDER BY ${finalSortCol} ${finalSortDir}
      LIMIT ? OFFSET ?
    `).all(searchPattern, searchPattern, searchPattern, parseInt(limit), offset);

    console.log(`[USERS DEBUG] Returning ${users.length} users`);
    res.json({ users, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create single user (Admin)
router.post('/', authenticate, isAdmin, async (req, res) => {
  const { username, real_name, student_id, class_name, role, password, email, avatar_url, bio } = req.body;

  if (!username || !password || !real_name) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  try {
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(400).json({ message: 'Username already exists' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db.prepare(
      'INSERT INTO users (username, password_hash, real_name, student_id, class_name, role, email, avatar_url, bio) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      username, 
      passwordHash, 
      real_name, 
      student_id || null, 
      class_name || null, 
      role || 'student', 
      email || null, 
      avatar_url || null, 
      bio || null
    );

    res.status(201).json({ id: result.lastInsertRowid, username, real_name, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user (Admin)
router.put('/:id', authenticate, isAdmin, async (req, res) => {
  const { id } = req.params;
  const { real_name, student_id, class_name, role, password, email, avatar_url, bio } = req.body;

  try {
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    let query = 'UPDATE users SET real_name = ?, student_id = ?, class_name = ?, role = ?, email = ?, avatar_url = ?, bio = ?, updated_at = CURRENT_TIMESTAMP, updated_by = ?';
    let params = [
      real_name || '', 
      student_id || null, 
      class_name || null, 
      role || 'student', 
      email || null, 
      avatar_url || null, 
      bio || null, 
      req.user.id
    ];

    if (password) {
      query += ', password_hash = ?';
      params.push(bcrypt.hashSync(password, 10));
    }

    query += ' WHERE id = ?';
    params.push(id);

    db.prepare(query).run(...params);
    res.json({ message: 'User updated successfully' });
  } catch (err) {
    console.error('Update User Error:', err);
    res.status(500).json({ message: 'Server error: ' + err.message });
  }
});

// Batch process users
router.post('/batch', authenticate, isAdmin, async (req, res) => {
  const { ids, action } = req.body;

  if (!Array.isArray(ids) || !ids.length) {
    return res.status(400).json({ message: 'No user IDs provided' });
  }

  try {
    let query;
    let params = [];

    switch (action) {
      case 'delete':
        query = `UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      case 'enable':
        query = `UPDATE users SET is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      case 'disable':
        query = `UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      default:
        return res.status(400).json({ message: 'Invalid action' });
    }

    db.prepare(query).run(...params);
    res.json({ message: `Successfully executed ${action} on ${ids.length} users` });
  } catch (err) {
    console.error('Batch Process Users Error:', err);
    res.status(500).json({ message: 'Server error: ' + err.message });
  }
});

// Delete user (Admin) - Soft delete principle
router.delete('/:id', authenticate, isAdmin, (req, res) => {
  const { id } = req.params;

  if (parseInt(id) === req.user.id) {
    return res.status(400).json({ message: 'Cannot delete your own account' });
  }

  try {
    // Mark as inactive instead of changing the username
    db.prepare("UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    res.json({ message: 'User account deactivated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update personal profile
router.put('/profile/me', authenticate, async (req, res) => {
  const { real_name, email, avatar_url, password, bio } = req.body;
  const id = req.user.id;

  try {
    let query = 'UPDATE users SET real_name = ?, email = ?, avatar_url = ?, bio = ?, updated_at = CURRENT_TIMESTAMP, updated_by = ?';
    let params = [real_name, email, avatar_url, bio, id];

    if (password) {
      query += ', password_hash = ?';
      params.push(bcrypt.hashSync(password, 10));
    }

    query += ' WHERE id = ?';
    params.push(id);

    db.prepare(query).run(...params);
    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
