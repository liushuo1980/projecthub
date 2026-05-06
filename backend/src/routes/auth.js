const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { sendMail } = require('../utils/mailer');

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

// Login
router.post('/login', async (req, res) => {
  let { username, password } = req.body;
  username = username?.trim();
  console.log(`[AUTH DEBUG] Login attempt for username: ${username}`);

  try {
    const user = db.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username);
    if (!user) {
      console.log(`[AUTH DEBUG] User not found or inactive: ${username}`);
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      console.log(`[AUTH DEBUG] Password mismatch for: ${username}`);
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    console.log(`[AUTH DEBUG] Login success for: ${username}`);

    // Update last login time
    db.prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: false, // 改为 false 以支持本地 HTTP 测试
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });

    res.json({
      id: user.id,
      username: user.username,
      real_name: user.real_name,
      role: user.role,
      email: user.email,
      avatar_url: user.avatar_url
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully' });
});

// Get current user
router.get('/me', (req, res) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ message: 'Not authenticated' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT id, username, real_name, role, email, avatar_url, bio FROM users WHERE id = ?').get(decoded.id);
    if (!user) return res.status(401).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
});

// Request password reset code
router.post('/forgot-password', async (req, res) => {
  let { username, student_id } = req.body;
  username = username?.toString().trim();
  student_id = student_id?.toString().trim();

  if (!username || !student_id) {
    return res.status(400).json({ message: '请提供用户名和学号' });
  }

  try {
    // Clean up expired codes first
    db.prepare('DELETE FROM password_reset_codes WHERE expires_at <= CURRENT_TIMESTAMP AND is_used = 0').run();

    const user = db.prepare('SELECT id, username, real_name, student_id, email FROM users WHERE username = ? AND is_active = 1').get(username);
    if (!user) return res.status(404).json({ message: '用户不存在' });

    if (String(user.student_id).trim() !== student_id) {
      return res.status(400).json({ message: '学号验证失败' });
    }

    if (!user.email) {
      return res.status(400).json({ message: '账户未绑定邮箱，请联系管理员重置' });
    }

    // Generate a 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes from now

    // Save code in DB
    db.prepare('INSERT INTO password_reset_codes (user_id, code, expires_at) VALUES (?, ?, ?)').run(user.id, code, expiresAt);

    // Send email
    await sendMail({
      to: user.email,
      subject: '【创南墙】重置密码验证码',
      text: `你好 ${user.real_name || username}，你的重置密码验证码是：${code}。验证码10分钟内有效。`,
      html: `
        <div style=”font-family: sans-serif; padding: 20px; color: #334155;”>
          <h2 style=”color: #0f172a;”>验证码重置密码</h2>
          <p>你好 <b>${user.real_name || username}</b>，</p>
          <p>你正在请求重置”创南墙”账户密码。请输入以下验证码完成重置：</p>
          <div style=”background: #f1f5f9; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;”>
            <span style=”font-size: 32px; font-weight: 900; letter-spacing: 5px; color: #3b82f6;”>${code}</span>
          </div>
          <p style=”color: #64748b; font-size: 14px;”>该验证码 <b>10分钟</b> 内有效。如果非本人操作，请忽略此邮件。</p>
        </div>
      `
    });

    res.json({ message: '验证码已发送至您的绑定邮箱' });
  } catch (err) {
    console.error('[AUTH FORGOT PASSWORD ERROR]', err);
    res.status(500).json({ message: '发送失败，请稍后重试' });
  }
});

// Reset password via verification code
router.post('/reset-password', async (req, res) => {
  let { username, code, new_password, confirm_password } = req.body;
  username = username?.toString().trim();
  code = code?.toString().trim();
  
  if (!username || !code || !new_password || !confirm_password) {
    return res.status(400).json({ message: '请填写完整信息' });
  }

  if (new_password !== confirm_password) {
    return res.status(400).json({ message: '两次输入的新密码不一致' });
  }

  try {
    const user = db.prepare('SELECT id, username, email FROM users WHERE username = ?').get(username);
    if (!user) return res.status(404).json({ message: '用户不存在' });

    // Check code in DB
    const codeRecord = db.prepare(`
      SELECT * FROM password_reset_codes 
      WHERE user_id = ? AND code = ? AND is_used = 0 AND expires_at > CURRENT_TIMESTAMP
      ORDER BY created_at DESC LIMIT 1
    `).get(user.id, code);

    if (!codeRecord) {
      return res.status(400).json({ message: '验证码无效或已过期' });
    }

    const passwordHash = await bcrypt.hash(new_password, 10);
    
    // Mark code as used and update password
    db.prepare('UPDATE password_reset_codes SET is_used = 1 WHERE id = ?').run(codeRecord.id);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(passwordHash, user.id);

    res.json({ message: '密码重置成功，请重新登录' });
  } catch (err) {
    console.error('[AUTH RESET ERROR]', err);
    res.status(500).json({ message: '重置失败，服务器内部错误' });
  }
});

module.exports = router;
