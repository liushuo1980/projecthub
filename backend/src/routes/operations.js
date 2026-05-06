const express = require('express');
const router = express.Router({ mergeParams: true }); // Access to projectId
const db = require('../db');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set!');
  process.exit(1);
}

// Auth middleware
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

// Check permissions middleware
const checkPerm = (requiredPerm) => {
  return (req, res, next) => {
    const { projectId } = req.params;
    const userId = req.user.id;

    // Check if admin or owner
    if (req.user.role === 'admin') return next();
    
    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.owner_id === userId) return next();

    // Check membership permissions
    const member = db.prepare("SELECT status, permissions FROM memberships WHERE project_id = ? AND user_id = ? AND status = 'approved'").get(projectId, userId);
    if (!member) return res.status(403).json({ message: 'Forbidden: Not an approved member' });

    // Every approved member can post work logs
    if (requiredPerm === 'work_logs') return next();

    let perms = [];
    try {
      perms = JSON.parse(member.permissions || '[]');
    } catch(e) {}

    if (perms.includes(requiredPerm)) {
      return next();
    }

    return res.status(403).json({ message: `Forbidden: Missing ${requiredPerm} permission` });
  };
};

// Generic GET for operations data + Audit joins
router.get('/', authenticate, (req, res) => {
  const { projectId } = req.params;
  try {
    const finances = db.prepare(`SELECT f.*, u1.real_name as creator, u2.real_name as updater FROM project_finances f LEFT JOIN users u1 ON f.created_by = u1.id LEFT JOIN users u2 ON f.updated_by = u2.id WHERE project_id = ? ORDER BY date DESC`).all(projectId);
    const experiences = db.prepare(`SELECT e.*, u1.real_name as creator, u2.real_name as updater FROM project_experiences e LEFT JOIN users u1 ON e.created_by = u1.id LEFT JOIN users u2 ON e.updated_by = u2.id WHERE project_id = ? ORDER BY created_at DESC`).all(projectId);
    const milestones = db.prepare(`SELECT m.*, u1.real_name as creator, u2.real_name as updater FROM project_milestones m LEFT JOIN users u1 ON m.created_by = u1.id LEFT JOIN users u2 ON m.updated_by = u2.id WHERE project_id = ? ORDER BY date DESC`).all(projectId);
    const positions = db.prepare(`SELECT p.*, u1.real_name as creator, u2.real_name as updater FROM project_positions p LEFT JOIN users u1 ON p.created_by = u1.id LEFT JOIN users u2 ON p.updated_by = u2.id WHERE project_id = ? ORDER BY created_at ASC`).all(projectId);
    const work_logs = db.prepare(`SELECT w.*, u.real_name, u.avatar_url FROM project_work_logs w JOIN users u ON w.user_id = u.id WHERE project_id = ? ORDER BY date DESC, created_at DESC`).all(projectId);
    
    // Parse user_ids JSON for positions
    positions.forEach(p => {
      try { p.user_ids = JSON.parse(p.user_ids); } catch(e) { p.user_ids = []; }
    });

    res.json({ finances, experiences, milestones, positions, work_logs });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching operations data' });
  }
});

// Generic POST endpoint generator
const createPostEndpoint = (table, requiredPerm, fields) => {
  router.post(`/${table}`, authenticate, checkPerm(requiredPerm), (req, res) => {
    const { projectId } = req.params;
    const userId = req.user.id;
    
    let columns = ['project_id', 'created_by', 'updated_by'];
    let placeholders = ['?', '?', '?'];
    let values = [projectId, userId, userId];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        columns.push(field);
        placeholders.push('?');
        let val = req.body[field];
        if (field === 'user_ids' && Array.isArray(val)) val = JSON.stringify(val);
        values.push(val);
      }
    }

    if (table === 'project_work_logs') {
      columns.push('user_id');
      placeholders.push('?');
      values.push(userId); // Log always belongs to the submitting user
    }

    const query = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    try {
      const info = db.prepare(query).run(...values);
      res.json({ id: info.lastInsertRowid, message: 'Created successfully' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Error creating record' });
    }
  });
};

// Generic PUT endpoint generator
const createPutEndpoint = (table, requiredPerm, fields) => {
  router.put(`/${table}/:id`, authenticate, checkPerm(requiredPerm), (req, res) => {
    const { projectId, id } = req.params;
    const userId = req.user.id;
    
    let updates = ['updated_at = CURRENT_TIMESTAMP', 'updated_by = ?'];
    let values = [userId];

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        let val = req.body[field];
        if (field === 'user_ids' && Array.isArray(val)) val = JSON.stringify(val);
        values.push(val);
      }
    }
    values.push(id, projectId);

    // If it's a work log and the user isn't admin/owner, they can only edit their own
    if (table === 'project_work_logs' && req.user.role !== 'admin') {
      const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
      if (project.owner_id !== userId) {
        const log = db.prepare('SELECT user_id FROM project_work_logs WHERE id = ?').get(id);
        if (log && log.user_id !== userId) return res.status(403).json({ message: 'Can only edit your own logs' });
      }
    }

    const query = `UPDATE ${table} SET ${updates.join(', ')} WHERE id = ? AND project_id = ?`;
    try {
      db.prepare(query).run(...values);
      res.json({ message: 'Updated successfully' });
    } catch (err) {
      res.status(500).json({ message: 'Error updating record' });
    }
  });
};

// Generic DELETE endpoint generator
const createDeleteEndpoint = (table, requiredPerm) => {
  router.delete(`/${table}/:id`, authenticate, checkPerm(requiredPerm), (req, res) => {
    const { projectId, id } = req.params;
    const userId = req.user.id;

    if (table === 'project_work_logs' && req.user.role !== 'admin') {
      const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
      if (project.owner_id !== userId) {
        const log = db.prepare('SELECT user_id FROM project_work_logs WHERE id = ?').get(id);
        if (log && log.user_id !== userId) return res.status(403).json({ message: 'Can only delete your own logs' });
      }
    }

    try {
      db.prepare(`DELETE FROM ${table} WHERE id = ? AND project_id = ?`).run(id, projectId);
      res.json({ message: 'Deleted successfully' });
    } catch (err) {
      res.status(500).json({ message: 'Error deleting record' });
    }
  });
};

// Initialize CRUD for all tables
createPostEndpoint('project_finances', 'finances', ['type', 'amount', 'date', 'title']);
createPutEndpoint('project_finances', 'finances', ['type', 'amount', 'date', 'title']);
createDeleteEndpoint('project_finances', 'finances');

createPostEndpoint('project_experiences', 'experiences', ['title', 'content']);
createPutEndpoint('project_experiences', 'experiences', ['title', 'content']);
createDeleteEndpoint('project_experiences', 'experiences');

createPostEndpoint('project_milestones', 'milestones', ['date', 'event']);
createPutEndpoint('project_milestones', 'milestones', ['date', 'event']);
createDeleteEndpoint('project_milestones', 'milestones');

createPostEndpoint('project_positions', 'positions', ['role', 'task', 'user_ids']);
createPutEndpoint('project_positions', 'positions', ['role', 'task', 'user_ids']);
createDeleteEndpoint('project_positions', 'positions');

createPostEndpoint('project_work_logs', 'work_logs', ['date', 'content']);
createPutEndpoint('project_work_logs', 'work_logs', ['date', 'content']);
createDeleteEndpoint('project_work_logs', 'work_logs');


// Update Project Core Details (Principles & QR) - Owner/Admin only
router.patch('/core', authenticate, checkPerm('owner_only'), (req, res) => {
  const { projectId } = req.params;
  const { wechat_qr_url, important_principles } = req.body;
  const userId = req.user.id;

  try {
    let query = 'UPDATE projects SET updated_at = CURRENT_TIMESTAMP, updated_by = ?';
    let params = [userId];

    if (wechat_qr_url !== undefined) {
      query += ', wechat_qr_url = ?';
      params.push(wechat_qr_url);
    }
    if (important_principles !== undefined) {
      query += ', important_principles = ?';
      params.push(important_principles);
    }

    query += ' WHERE id = ?';
    params.push(projectId);

    db.prepare(query).run(...params);
    res.json({ message: 'Core details updated' });
  } catch (err) {
    res.status(500).json({ message: 'Error updating details' });
  }
});

module.exports = router;
