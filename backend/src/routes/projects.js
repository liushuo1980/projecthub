const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db');
const jwt = require('jsonwebtoken');
const Jimp = require('jimp');
const fs = require('fs');
const { sendMail } = require('../utils/mailer');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set!');
  process.exit(1);
}

// Escape HTML to prevent XSS in notifications/emails
const escapeHtml = (str) => {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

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

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

// ==========================================
// 1. STATIC ROUTES (Must be first)
// ==========================================

// Global Notifications Count
router.get('/notifications/count', authenticate, (req, res) => {
  try {
    const invites = db.prepare("SELECT COUNT(*) as count FROM memberships WHERE user_id = ? AND status = 'invited'").get(req.user.id).count;
    const pendingJoins = db.prepare(`
      SELECT COUNT(*) as count FROM memberships m
      JOIN projects p ON m.project_id = p.id
      WHERE p.owner_id = ? AND m.status = 'pending'
    `).get(req.user.id).count;
    
    // Also count unread system notifications
    const systemUnread = db.prepare("SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0").get(req.user.id).count;
    
    res.json({ count: invites + pendingJoins + systemUnread });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Notifications List (Paginated)
router.get('/notifications/list', authenticate, (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const total = db.prepare("SELECT COUNT(*) as count FROM notifications WHERE user_id = ?").get(req.user.id).count;
    const notifications = db.prepare(`
      SELECT * FROM notifications 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `).all(req.user.id, parseInt(limit), offset);
    res.json({ notifications: notifications || [], total });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Get comments for projects I own or that mention me (Paginated)
router.get('/comments/me', authenticate, (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const user = db.prepare('SELECT real_name FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.json({ comments: [], total: 0 });
    
    const mentionPattern = user.real_name ? `%@${user.real_name}%` : '%@NONE%';

    const total = db.prepare(`
      SELECT COUNT(*) as count 
      FROM interactions i
      JOIN projects p ON i.project_id = p.id
      WHERE (p.owner_id = ? OR i.content LIKE ?) AND i.type = 'comment'
    `).get(req.user.id, mentionPattern).count;

    const comments = db.prepare(`
      SELECT i.*, u.real_name, u.avatar_url, p.name as project_name 
      FROM interactions i
      JOIN users u ON i.user_id = u.id
      JOIN projects p ON i.project_id = p.id
      WHERE (p.owner_id = ? OR i.content LIKE ?) AND i.type = 'comment'
      ORDER BY i.created_at DESC
      LIMIT ? OFFSET ?
    `).all(req.user.id, mentionPattern, parseInt(limit), offset);
    
    res.json({ comments: comments || [], total });
  } catch (err) {
    console.error('Comments error:', err);
    res.status(500).json({ message: 'Error fetching comments' });
  }
});

// Batch process projects
router.post('/batch', authenticate, (req, res) => {
  // Only admins or teachers can perform batch actions
  if (req.user.role !== 'admin' && req.user.role !== 'teacher') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const { ids, action } = req.body;

  if (!Array.isArray(ids) || !ids.length) {
    return res.status(400).json({ message: 'No project IDs provided' });
  }

  try {
    let query;
    let params = [];

    switch (action) {
      case 'delete':
        // Use a transaction to clean up all related records before deleting the project
        const deleteTransaction = db.transaction((projectIds) => {
          const placeholders = projectIds.map(() => '?').join(',');
          
          // List of tables that have project_id as foreign key
          const relatedTables = [
            'memberships', 'project_finances', 'project_experiences', 
            'project_milestones', 'project_positions', 'project_work_logs', 
            'interactions', 'favorites', 'member_evaluations', 
            'view_logs', 'member_activity_logs'
          ];

          for (const table of relatedTables) {
            db.prepare(`DELETE FROM ${table} WHERE project_id IN (${placeholders})`).run(...projectIds);
          }

          // Finally delete the projects
          return db.prepare(`DELETE FROM projects WHERE id IN (${placeholders})`).run(...projectIds);
        });

        const result = deleteTransaction(ids);
        return res.json({ message: `Successfully deleted ${result.changes} projects and cleaned up related records` });

      case 'disable':
        query = `UPDATE projects SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      case 'enable':
        query = `UPDATE projects SET is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      case 'status_publicizing':
        query = `UPDATE projects SET status = 'publicizing', updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      case 'status_started':
        query = `UPDATE projects SET status = 'started', updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      case 'status_profitable':
        query = `UPDATE projects SET status = 'profitable', updated_at = CURRENT_TIMESTAMP WHERE id IN (${ids.map(() => '?').join(',')})`;
        params = ids;
        break;
      default:
        return res.status(400).json({ message: 'Invalid action' });
    }

    db.prepare(query).run(...params);
    res.json({ message: `Successfully executed ${action} on ${ids.length} projects` });
  } catch (err) {
    console.error('Batch Process Projects Error:', err);
    res.status(500).json({ message: 'Server error: ' + err.message });
  }
});

// Health check
router.get('/test/ping', (req, res) => res.json({ message: 'Projects router is alive' }));

// ==========================================
// 2. SPECIFIC PARAMETERIZED ROUTES
// ==========================================

// Get User Projects
router.get('/user/:userId', async (req, res) => {
  const { userId } = req.params;
  const currentUserId = req.cookies.token ? jwt.verify(req.cookies.token, JWT_SECRET).id : null;

  try {
    const favoriteSubquery = currentUserId ? `, (SELECT COUNT(*) FROM favorites WHERE project_id = p.id AND user_id = ${currentUserId}) as is_favorited` : ', 0 as is_favorited';

    const leading = db.prepare(`SELECT p.* ${favoriteSubquery} FROM projects p WHERE p.owner_id = ?`).all(userId);
    const participating = db.prepare(`
      SELECT p.* ${favoriteSubquery} FROM projects p 
      JOIN memberships m ON p.id = m.project_id 
      WHERE m.user_id = ? AND m.role = 'member' AND m.status = 'approved'
    `).all(userId);
    const applied = db.prepare(`
      SELECT p.*, m.status as membership_status ${favoriteSubquery} FROM projects p 
      JOIN memberships m ON p.id = m.project_id 
      WHERE m.user_id = ? AND m.status = 'pending'
    `).all(userId);
    const invitations = db.prepare(`
      SELECT p.*, m.status as membership_status ${favoriteSubquery} FROM projects p 
      JOIN memberships m ON p.id = m.project_id 
      WHERE m.user_id = ? AND m.status = 'invited'
    `).all(userId);
    const favorited = db.prepare(`
      SELECT p.*, 1 as is_favorited FROM projects p 
      JOIN favorites f ON p.id = f.project_id 
      WHERE f.user_id = ?
    `).all(userId);

    const userInfo = db.prepare('SELECT id, username, real_name, avatar_url, role, bio FROM users WHERE id = ?').get(userId);
    res.json({ userInfo, leading, participating, applied, invitations, favorited });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error' });
  }
});

// Get Activity Logs for a project
router.get('/:id/activity-logs', authenticate, (req, res) => {
  const projectId = req.params.id;
  try {
    const logs = db.prepare(`
      SELECT l.*, u.real_name, u.avatar_url 
      FROM member_activity_logs l 
      LEFT JOIN users u ON l.user_id = u.id 
      WHERE l.project_id = ? 
      ORDER BY l.created_at DESC
    `).all(projectId);
    res.json(logs || []);
  } catch (err) {
    console.error('Logs Error:', err);
    res.status(500).json({ message: 'Error fetching logs' });
  }
});

// ==========================================
// 3. GENERAL PROJECT ROUTES
// ==========================================

// List Projects
router.get('/', (req, res) => {
  const { sortBy = 'updated', onlyJoinable = 'false', favoritedOnly = 'false', page = 1, limit = 12, search = '', sortCol = 'updated_at', sortDir = 'DESC' } = req.query;
  
  const offset = (parseInt(page) - 1) * parseInt(limit);

  // Validate sortCol and sortDir
  const sortMapping = {
    'id': 'p.id',
    'name': 'p.name',
    'owner_name': 'u.real_name',
    'status': 'p.status',
    'views': 'p.views',
    'member_count': 'member_count',
    'balance': 'balance',
    'created_at': 'p.created_at',
    'updated_at': 'p.updated_at',
    'expected_profit': 'p.expected_profit',
    'min_entry_fee': 'p.min_entry_fee',
    'likes': 'likes'
  };

  // Determine the column to sort by. Priority: explicit sortCol > sortBy > default updated_at
  let finalSortCol = 'p.updated_at';
  if (req.query.sortCol && sortMapping[req.query.sortCol]) {
    finalSortCol = sortMapping[req.query.sortCol];
  } else if (sortBy) {
    switch (sortBy) {
      case 'views': finalSortCol = 'p.views'; break;
      case 'members': finalSortCol = 'member_count'; break;
      case 'profit': finalSortCol = 'p.expected_profit'; break;
      case 'threshold': finalSortCol = 'p.min_entry_fee'; break;
      case 'likes': finalSortCol = 'likes'; break;
      case 'newest': finalSortCol = 'p.created_at'; break;
      case 'updated':
      default:
        finalSortCol = 'p.updated_at';
        break;
    }
  }
  const finalSortDir = sortDir.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  let userId = null;
  if (req.cookies.token) {
    try {
      userId = jwt.verify(req.cookies.token, JWT_SECRET).id;
    } catch (err) {
      // Token invalid or expired, proceed as anonymous
    }
  }

  let joinableFilter = 'WHERE p.is_active = 1';
  let filterParams = [];

  // Admins/teachers can see all projects including disabled ones
  let isAdmin = false;
  if (req.cookies.token) {
    try {
      const decoded = jwt.verify(req.cookies.token, JWT_SECRET);
      if (decoded.role === 'admin' || decoded.role === 'teacher') {
        isAdmin = true;
        // For admin dashboard, don't filter by is_active - show all
        if (req.query.showAll === 'true') {
          joinableFilter = 'WHERE 1=1';
        }
      }
    } catch (err) {
      // proceed as regular user
    }
  }

  if (onlyJoinable === 'true') {
    joinableFilter += ` AND (SELECT COUNT(*) FROM memberships WHERE project_id = p.id AND status = 'approved') < p.max_members AND p.status = 'publicizing'`;
  }
  if (favoritedOnly === 'true') {
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });
    joinableFilter += ` AND EXISTS (SELECT 1 FROM favorites WHERE project_id = p.id AND user_id = ?)`;
    filterParams.push(userId);
  }
  if (search) {
    joinableFilter += ` AND p.name LIKE ?`;
    filterParams.push(`%${search}%`);
  }

  try {
    const totalQuery = `SELECT COUNT(*) as count FROM projects p ${joinableFilter}`;
    const total = db.prepare(totalQuery).get(...filterParams).count;

    // Only select columns needed for the list/cards
    const query = `
      SELECT
        p.id, p.owner_id, p.name, p.scenario, p.description, p.status, p.is_active,
        p.views, p.profit, p.max_members, p.image_url, p.created_at, p.updated_at,
        p.expected_profit, p.expected_outcome, p.min_entry_fee,
        u.real_name as owner_name, 
        (SELECT COUNT(*) FROM memberships WHERE project_id = p.id AND status = 'approved') as member_count,
        (SELECT COUNT(*) FROM interactions WHERE project_id = p.id AND type = 'like') as likes,
        (SELECT COUNT(*) FROM interactions WHERE project_id = p.id AND type = 'dislike') as dislikes,
        (SELECT COUNT(*) FROM favorites WHERE project_id = p.id AND user_id = ?) as is_favorited,
        (SELECT COUNT(*) FROM interactions WHERE project_id = p.id AND user_id = ? AND type = 'like') as is_liked,
        (
          COALESCE((SELECT SUM(amount) FROM project_finances WHERE project_id = p.id AND type = 'income'), 0) -
          COALESCE((SELECT SUM(amount) FROM project_finances WHERE project_id = p.id AND type = 'expense'), 0)
        ) as balance
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      ${joinableFilter}
      ORDER BY ${finalSortCol} ${finalSortDir}
      LIMIT ? OFFSET ?
    `;

    const projects = db.prepare(query).all(userId, userId, ...filterParams, parseInt(limit), offset);
    res.json({ projects, total });
  } catch (err) {
    console.error('Fetch Projects Error:', err);
    res.status(500).json({ message: 'Error fetching projects' });
  }
});

// Create Project
router.post('/', authenticate, upload.single('image'), async (req, res) => {
  const { 
    name, scenario, description, monetization, 
    min_entry_fee, max_members,
    feasibility_analysis, risks, key_success_factors,
    expected_profit
  } = req.body;
  let image_url = null;

  try {
    if (req.file) {
      const filename = `project-${Date.now()}-${Math.round(Math.random() * 1E9)}.jpg`;
      const filepath = path.join(__dirname, '../../uploads/projects/', filename);
      const image = await Jimp.read(req.file.buffer);
      await image.scaleToFit(1000, 1000).quality(80).write(filepath);
      image_url = `uploads/projects/${filename}`;
    }

    const final_min_entry_fee = Math.max(50, Math.min(500, parseFloat(min_entry_fee || 100)));
    const final_max_members = Math.max(4, Math.min(12, parseInt(max_members || 6)));

    const info = db.prepare(`
      INSERT INTO projects (
        owner_id, name, scenario, description, monetization, 
        min_entry_fee, max_members, image_url,
        feasibility_analysis, risks, key_success_factors,
        expected_profit, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id, name, scenario, (description || '').substring(0, 1000), monetization,
      final_min_entry_fee, final_max_members, image_url,
      feasibility_analysis, risks, key_success_factors,
      parseFloat(expected_profit || 0), req.user.id, req.user.id
    );

    db.prepare("INSERT INTO memberships (project_id, user_id, status, role) VALUES (?, ?, 'approved', 'leader')")
      .run(info.lastInsertRowid, req.user.id);

    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error creating project' });
  }
});

// Record Member Investment
router.post('/:id/investment', authenticate, (req, res) => {
  const projectId = req.params.id;
  const { userId, amount } = req.body;

  try {
    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
    if (!project || (project.owner_id !== req.user.id && req.user.role !== 'admin')) return res.status(403).json({ message: 'Unauthorized' });

    const member = db.prepare('SELECT real_name FROM users WHERE id = ?').get(userId);
    
    // 1. Add to project_finances
    db.prepare(`
      INSERT INTO project_finances (project_id, type, amount, date, title, created_by, updated_by)
      VALUES (?, 'income', ?, DATE('now'), ?, ?, ?)
    `).run(projectId, amount, `成员投资: ${member.real_name}`, req.user.id, req.user.id);

    // 2. Update membership amount_paid
    db.prepare(`
      UPDATE memberships SET amount_paid = amount_paid + ? WHERE project_id = ? AND user_id = ?
    `).run(amount, projectId, userId);

    res.json({ message: 'Investment recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error' });
  }
});

// Record Member Dividend
router.post('/:id/dividend', authenticate, (req, res) => {
  const projectId = req.params.id;
  const { userId, amount } = req.body;

  try {
    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
    if (!project || (project.owner_id !== req.user.id && req.user.role !== 'admin')) return res.status(403).json({ message: 'Unauthorized' });

    const member = db.prepare('SELECT real_name FROM users WHERE id = ?').get(userId);
    
    // Add to project_finances as expense
    db.prepare(`
      INSERT INTO project_finances (project_id, type, amount, date, title, created_by, updated_by)
      VALUES (?, 'expense', ?, DATE('now'), ?, ?, ?)
    `).run(projectId, amount, `成员分红: ${member.real_name}`, req.user.id, req.user.id);

    res.json({ message: 'Dividend recorded' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error' });
  }
});

// Get Project Details (Must be after specific routes like activity-logs)
router.get('/:id', (req, res) => {
  const userId = req.cookies.token ? jwt.verify(req.cookies.token, JWT_SECRET).id : null;
  try {
    const project = db.prepare(`
      SELECT p.*, u.real_name as owner_name,
      (SELECT COUNT(*) FROM favorites WHERE project_id = p.id AND user_id = ?) as is_favorited
      FROM projects p
      JOIN users u ON p.owner_id = u.id
      WHERE p.id = ? AND p.is_active = 1
    `).get(userId, req.params.id);

    if (!project) return res.status(404).json({ message: 'Project not found' });

    const members = db.prepare(`
      SELECT m.*, u.real_name, u.username, u.avatar_url, u.email, u.bio,
      (SELECT stars FROM member_evaluations WHERE project_id = m.project_id AND member_user_id = m.user_id ORDER BY created_at DESC LIMIT 1) as evaluation_stars,
      (SELECT comment FROM member_evaluations WHERE project_id = m.project_id AND member_user_id = m.user_id ORDER BY created_at DESC LIMIT 1) as evaluation_comment
      FROM memberships m
      JOIN users u ON m.user_id = u.id
      WHERE m.project_id = ?
      AND m.status != 'left' AND m.status != 'removed' AND m.status != 'rejected'
    `).all(req.params.id);

    const interactions = db.prepare(`
      SELECT i.*, u.real_name, u.avatar_url
      FROM interactions i
      JOIN users u ON i.user_id = u.id
      WHERE i.project_id = ?
      ORDER BY i.created_at DESC
    `).all(req.params.id);

    // Record view
    db.prepare('UPDATE projects SET views = views + 1 WHERE id = ?').run(req.params.id);

    res.json({ ...project, members, interactions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error fetching project details' });
  }
});

// Join Request
router.post('/:id/join', authenticate, async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  try {
    const project = db.prepare('SELECT p.max_members, p.name, p.owner_id, u.email as owner_email FROM projects p JOIN users u ON p.owner_id = u.id WHERE p.id = ?').get(projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    // Fetch joining user's name
    const joiningUser = db.prepare('SELECT real_name FROM users WHERE id = ?').get(userId);
    const joiningName = joiningUser?.real_name || req.user.username;

    if (project.owner_id === userId) return res.status(400).json({ message: '不能加入自己创建的项目' });

    const memberCount = db.prepare("SELECT COUNT(*) as count FROM memberships WHERE project_id = ? AND status = 'approved'").get(projectId).count;
    if (memberCount >= project.max_members) return res.status(400).json({ message: 'Project is full' });

    const existing = db.prepare('SELECT id, status FROM memberships WHERE project_id = ? AND user_id = ?').get(projectId, userId);
    if (existing) {
      if (existing.status === 'approved') return res.status(400).json({ message: '已加入该项目' });
      if (existing.status === 'pending') return res.status(400).json({ message: '申请正在审核中' });
      if (existing.status === 'invited') {
        db.prepare("UPDATE memberships SET status = 'approved', joined_at = CURRENT_TIMESTAMP WHERE id = ?").run(existing.id);
        
        // 1. Log Activity
        db.prepare('INSERT INTO member_activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)')
          .run(projectId, userId, 'join', 'Accepted invitation to join project');
        
        // 2. Notify Leader
        db.prepare('INSERT INTO notifications (user_id, type, title, content, link) VALUES (?, ?, ?, ?, ?)')
          .run(project.owner_id, 'member_join', '成员加入提醒', `成员 ${joiningName} 已通过邀请加入项目 ${project.name}`, `/projects/${projectId}/operation?tab=logs`);

        return res.json({ message: '已接受邀请并加入项目' });
      }
      db.prepare("UPDATE memberships SET status = 'pending', joined_at = CURRENT_TIMESTAMP WHERE id = ?").run(existing.id);
    } else {
      db.prepare("INSERT INTO memberships (project_id, user_id, status) VALUES (?, ?, 'pending')").run(projectId, userId);
    }

    // Notify Leader about NEW JOIN REQUEST
    db.prepare('INSERT INTO notifications (user_id, type, title, content, link) VALUES (?, ?, ?, ?, ?)')
      .run(project.owner_id, 'join_request', '新加入申请', `成员 ${joiningName} 申请加入项目 ${project.name}`, `/projects/${projectId}/operation?tab=members`);

    if (project.owner_email) {
      await sendMail({
        to: project.owner_email,
        subject: `新申请：${joiningName} 申请加入你的项目 ${project.name}`,
        text: `你好，有新成员申请加入你的项目，请前往管理后台查看。`
      });
    }

    res.json({ message: 'Join request sent' });
  } catch (err) {
    console.error('Join error:', err);
    res.status(500).json({ message: 'Error joining project' });
  }
});

// Favorites Toggle
router.post('/:id/favorite', authenticate, (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;
  try {
    const existing = db.prepare('SELECT id FROM favorites WHERE user_id = ? AND project_id = ?').get(userId, projectId);
    if (existing) {
      db.prepare('DELETE FROM favorites WHERE id = ?').run(existing.id);
      res.json({ is_favorited: 0 });
    } else {
      db.prepare('INSERT INTO favorites (user_id, project_id) VALUES (?, ?)').run(userId, projectId);
      res.json({ is_favorited: 1 });
    }
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Member Evaluation
router.post('/:id/evaluate/:memberUserId', authenticate, (req, res) => {
  const { id: projectId, memberUserId } = req.params;
  const { stars, comment } = req.body;
  const evaluatorId = req.user.id;

  try {
    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
    if (!project || (project.owner_id !== evaluatorId && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Only owner can evaluate' });
    }

    db.prepare(`
      INSERT INTO member_evaluations (project_id, evaluator_id, member_user_id, stars, comment)
      VALUES (?, ?, ?, ?, ?)
    `).run(projectId, evaluatorId, memberUserId, stars, comment);

    res.json({ message: 'Evaluation submitted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error evaluating' });
  }
});

// Invite Member
router.post('/:id/invite', authenticate, async (req, res) => {
  const projectId = req.params.id;
  const { userId } = req.body;

  try {
    const project = db.prepare('SELECT owner_id, name FROM projects WHERE id = ?').get(projectId);
    if (!project || (project.owner_id !== req.user.id && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const existing = db.prepare('SELECT id FROM memberships WHERE project_id = ? AND user_id = ?').get(projectId, userId);
    if (existing) return res.status(400).json({ message: '该用户已在项目中或已有待处理请求' });

    db.prepare("INSERT INTO memberships (project_id, user_id, status) VALUES (?, ?, 'invited')").run(projectId, userId);

    // Notify the invited user
    db.prepare('INSERT INTO notifications (user_id, type, title, content, link) VALUES (?, ?, ?, ?, ?)')
      .run(userId, 'project_invite', '收到项目邀请', `你被邀请加入项目: ${project.name}`, `/my-projects`);

    res.json({ message: 'Invitation sent' });
  } catch (err) {
    console.error('Invite Error:', err);
    res.status(500).json({ message: 'Error inviting: ' + err.message });
  }
});

// Update Member
router.put('/:id/members/:memberId', authenticate, (req, res) => {
  const { id: projectId, memberId } = req.params;
  const { status, amount_paid, permissions } = req.body;

  try {
    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
    if (!project || (project.owner_id !== req.user.id && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    db.prepare(`
      UPDATE memberships 
      SET 
        status = COALESCE(?, status), 
        amount_paid = COALESCE(?, amount_paid),
        permissions = COALESCE(?, permissions),
        updated_at = CURRENT_TIMESTAMP,
        updated_by = ?
      WHERE id = ? AND project_id = ?
    `).run(
      status, 
      amount_paid, 
      permissions ? JSON.stringify(permissions) : null,
      req.user.id,
      memberId, 
      projectId
    );

    // Logging for approval/rejection
    if (status === 'approved' || status === 'rejected') {
      const membership = db.prepare('SELECT user_id FROM memberships WHERE id = ?').get(memberId);
      if (membership) {
        db.prepare('INSERT INTO member_activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)')
          .run(projectId, membership.user_id, status === 'approved' ? 'join' : 'remove', status === 'approved' ? 'Request approved' : 'Request rejected');
      }
    }

    res.json({ message: 'Member updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating member' });
  }
});

// Remove Member or Leave Project
router.delete('/:id/members/:memberId', authenticate, (req, res) => {
  const { id: projectId, memberId } = req.params;
  const userId = req.user.id;

  try {
    const membership = db.prepare('SELECT * FROM memberships WHERE id = ? AND project_id = ?').get(memberId, projectId);
    if (!membership) return res.status(404).json({ message: 'Membership not found' });

    const project = db.prepare('SELECT owner_id, name FROM projects WHERE id = ?').get(projectId);
    
    // Authorization: Admin, Project Owner, or the Member themselves
    const isOwner = project.owner_id === userId;
    const isSelf = membership.user_id === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isSelf && !isAdmin) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // 1. Log the activity
    const action = isSelf ? 'leave' : 'remove';
    const memberInfo = db.prepare('SELECT real_name FROM users WHERE id = ?').get(membership.user_id);
    db.prepare('INSERT INTO member_activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)')
      .run(projectId, membership.user_id, action, isSelf ? 'Member left the project voluntarily' : `Member removed by ${req.user.real_name || 'admin'}`);

    // 2. Notify the owner if member leaves
    if (isSelf && !isOwner) {
      db.prepare('INSERT INTO notifications (user_id, type, title, content, link) VALUES (?, ?, ?, ?, ?)')
        .run(project.owner_id, 'member_leave', '成员退出提醒', `成员 ${memberInfo.real_name} 已退出项目 ${project.name}`, `/projects/${projectId}/operation?tab=logs`);
    }

    // 3. Clean up positions
    const positions = db.prepare('SELECT id, user_ids FROM project_positions WHERE project_id = ?').all(projectId);
    for (const pos of positions) {
      let userIds = JSON.parse(pos.user_ids || '[]');
      if (userIds.includes(membership.user_id)) {
        userIds = userIds.filter(id => id !== membership.user_id);
        db.prepare('UPDATE project_positions SET user_ids = ? WHERE id = ?').run(JSON.stringify(userIds), pos.id);
      }
    }

    // 4. Delete membership
    db.prepare('DELETE FROM memberships WHERE id = ?').run(memberId);

    res.json({ message: isSelf ? 'Successfully left project' : 'Member removed' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error removing member' });
  }
});

// Mark Notification as Read
router.post('/notifications/:id/read', authenticate, (req, res) => {
  try {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ message: 'Success' });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Delete single notification
router.delete('/notifications/:id', authenticate, (req, res) => {
  try {
    const notification = db.prepare('SELECT id, user_id FROM notifications WHERE id = ?').get(req.params.id);
    if (!notification) return res.status(404).json({ message: 'Notification not found' });
    // Only owner can delete their notification
    if (notification.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Cannot delete another user\'s notification' });
    }
    db.prepare('DELETE FROM notifications WHERE id = ?').run(req.params.id);
    res.json({ message: 'Success' });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Batch delete notifications
router.post('/notifications/batch-delete', authenticate, (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ message: 'Invalid ids' });
  }
  try {
    const placeholders = ids.map(() => '?').join(',');
    db.prepare(`DELETE FROM notifications WHERE id IN (${placeholders}) AND user_id = ?`).run(...ids, req.user.id);
    res.json({ message: 'Success', deleted: ids.length });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Interaction
router.post('/:id/interact', authenticate, (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;
  const { type, content } = req.body;

  if (!['like', 'dislike', 'comment'].includes(type)) {
    return res.status(400).json({ message: 'Invalid interaction type' });
  }

  try {
    if (type === 'comment') {
      if (!content || content.trim().length < 2) {
        return res.status(400).json({ message: '评论内容太短了' });
      }
      
      const commenter = db.prepare('SELECT real_name FROM users WHERE id = ?').get(userId);
      const project = db.prepare('SELECT owner_id, name FROM projects WHERE id = ?').get(projectId);
      
      if (!project) return res.status(404).json({ message: 'Project not found' });
      const commenterName = commenter?.real_name || '某位用户';

      db.prepare('INSERT INTO interactions (project_id, user_id, type, content) VALUES (?, ?, ?, ?)')
        .run(projectId, userId, type, content);

      // 1. Notify Project Owner
      if (project.owner_id !== userId) {
        db.prepare(`
          INSERT INTO notifications (user_id, type, title, content, link)
          VALUES (?, 'comment', ?, ?, ?)
        `).run(
          project.owner_id,
          `${commenterName} 发表了评论`,
          escapeHtml(content),
          `/projects/${projectId}`
        );
      }

      // 2. Notify replied user (if any, format: @RealName )
      const mentionMatch = content.match(/^@([^\s]+)/);
      if (mentionMatch) {
        const targetName = mentionMatch[1];
        const targetUser = db.prepare('SELECT id FROM users WHERE real_name = ?').get(targetName);

        // Don't notify if target is commenter themselves or project owner (already notified)
        if (targetUser && targetUser.id !== userId && targetUser.id !== project.owner_id) {
          db.prepare(`
            INSERT INTO notifications (user_id, type, title, content, link)
            VALUES (?, 'reply', ?, ?, ?)
          `).run(
            targetUser.id,
            `${commenterName} 发表了评论`,
            escapeHtml(content),
            `/projects/${projectId}`
          );
        }
      }
    } else {
      const existing = db.prepare('SELECT id FROM interactions WHERE project_id = ? AND user_id = ? AND type = ?').get(projectId, userId, type);
      if (existing) {
        db.prepare('DELETE FROM interactions WHERE id = ?').run(existing.id);
      } else {
        const opposing = type === 'like' ? 'dislike' : 'like';
        db.prepare('DELETE FROM interactions WHERE project_id = ? AND user_id = ? AND type = ?').run(projectId, userId, opposing);
        db.prepare('INSERT INTO interactions (project_id, user_id, type) VALUES (?, ?, ?)')
          .run(projectId, userId, type);
      }
    }
    res.json({ message: 'Success' });
  } catch (err) {
    res.status(500).json({ message: 'Error interacting' });
  }
});

// Delete Comment
router.delete('/interactions/:interactionId', authenticate, (req, res) => {
  const { interactionId } = req.params;
  try {
    const interaction = db.prepare('SELECT * FROM interactions WHERE id = ?').get(interactionId);
    if (!interaction) return res.status(404).json({ message: 'Interaction not found' });

    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(interaction.project_id);

    // Only author or project owner or admin can delete
    if (interaction.user_id !== req.user.id && project.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    db.prepare('DELETE FROM interactions WHERE id = ?').run(interactionId);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error deleting' });
  }
});

// Batch delete comments
router.post('/comments/batch-delete', authenticate, (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ message: 'Invalid ids' });
  }
  try {
    const placeholders = ids.map(() => '?').join(',');
    // Delete only comments that user has permission to delete (author, project owner, or admin)
    const interactions = db.prepare(`SELECT * FROM interactions WHERE id IN (${placeholders}) AND type = 'comment'`).all(...ids);

    const deletableIds = interactions.filter(i => {
      const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(i.project_id);
      return i.user_id === req.user.id || project.owner_id === req.user.id || req.user.role === 'admin';
    }).map(i => i.id);

    if (deletableIds.length > 0) {
      const delPlaceholders = deletableIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM interactions WHERE id IN (${delPlaceholders})`).run(...deletableIds);
    }
    res.json({ message: 'Success', deleted: deletableIds.length });
  } catch (err) {
    res.status(500).json({ message: 'Error' });
  }
});

// Delete Project
router.delete('/:id', authenticate, async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  try {
    const project = db.prepare('SELECT owner_id, image_url, wechat_qr_url FROM projects WHERE id = ?').get(projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    // Authorization: Admin or Project Owner
    if (project.owner_id !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Use a transaction for deletion
    const deleteTransaction = db.transaction(() => {
      // 1. Delete related records in other tables
      db.prepare('DELETE FROM memberships WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM project_finances WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM interactions WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM favorites WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM member_evaluations WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM member_activity_logs WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM project_positions WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM project_work_logs WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM project_milestones WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM project_experiences WHERE project_id = ?').run(projectId);
      db.prepare('DELETE FROM view_logs WHERE project_id = ?').run(projectId);

      // 2. Delete the project itself
      db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    });

    deleteTransaction();

    // 3. Delete physical image files (Optional but recommended)
    [project.image_url, project.wechat_qr_url].forEach(imgUrl => {
      if (imgUrl && imgUrl.startsWith('uploads/')) {
        const fullPath = path.join(__dirname, '../../', imgUrl);
        if (fs.existsSync(fullPath)) {
          try { fs.unlinkSync(fullPath); } catch (e) { console.error('File unlink error:', e); }
        }
      }
    });

    res.json({ message: 'Project and all related data deleted successfully' });
  } catch (err) {
    console.error('Delete Project Error:', err);
    res.status(500).json({ message: 'Error deleting project: ' + err.message });
  }
});

// Update Project (PATCH)
router.patch('/:id', authenticate, upload.single('image'), async (req, res) => {
  const projectId = req.params.id;
  const userId = req.user.id;

  try {
    const project = db.prepare('SELECT owner_id FROM projects WHERE id = ?').get(projectId);
    if (!project || (project.owner_id !== userId && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    let query = 'UPDATE projects SET updated_at = CURRENT_TIMESTAMP';
    let params = [];

    // Handle Image Upload (could be project image or WeChat QR)
    if (req.file) {
      const filename = `project-${Date.now()}.jpg`;
      const filepath = path.join(__dirname, '../../uploads/projects/', filename);
      const image = await Jimp.read(req.file.buffer);
      await image.scaleToFit(1000, 1000).quality(80).write(filepath);
      
      // If it's coming from ProjectOperation, it's likely wechat_qr_url
      // We'll use a simple heuristic or check body. field
      if (req.body.type === 'wechat_qr' || req.headers.referer?.includes('operation')) {
        query += ', wechat_qr_url = ?';
      } else {
        query += ', image_url = ?';
      }
      params.push(`uploads/projects/${filename}`);
    }

    // Other fields if any
    const fields = ['name', 'scenario', 'description', 'monetization', 'min_entry_fee', 'max_members', 'status', 'important_principles', 'feasibility_analysis', 'risks', 'key_success_factors', 'expected_profit'];
    fields.forEach(f => {
      if (req.body[f] !== undefined) {
        let val = req.body[f];
        if (f === 'min_entry_fee') val = Math.max(50, Math.min(500, parseFloat(val)));
        if (f === 'max_members') val = Math.max(4, Math.min(12, parseInt(val)));
        
        query += `, ${f} = ?`;
        params.push(val);
      }
    });

    query += ' WHERE id = ?';
    params.push(projectId);

    db.prepare(query).run(...params);
    res.json({ message: 'Project updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error updating project' });
  }
});

module.exports = router;
