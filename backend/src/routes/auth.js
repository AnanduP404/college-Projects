const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate, JWT_SECRET } = require('../middleware/auth');
const { isValidEmail, isValidPhone, sanitizeText } = require('../middleware/validate');
const { createNotification } = require('../utils/history');

const router = express.Router();

function signUserToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const fullName = sanitizeText(req.body.full_name, 120);
    const email = sanitizeText(req.body.email, 180).toLowerCase();
    const campusId = sanitizeText(req.body.campus_id, 50);
    const department = sanitizeText(req.body.department, 100);
    const phone = sanitizeText(req.body.phone, 25);
    const password = String(req.body.password || '');
    const confirmPassword = String(req.body.confirm_password || '');
    const requestedRole = req.body.role === 'staff' ? 'staff' : 'student';

    if (!fullName || !email || !campusId || !department || !phone || !password) {
      return res.status(400).json({ error: 'All registration fields are required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (confirmPassword && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, email, campus_id, department, phone, password_hash, role, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       RETURNING id`,
      [fullName, email, campusId, department, phone, passwordHash, requestedRole]
    );

    const user = {
      id: rows[0].id,
      full_name: fullName,
      email,
      campus_id: campusId,
      department,
      phone,
      role: requestedRole,
      status: 'active',
    };

    await createNotification({
      userId: user.id,
      title: 'Welcome to CampusFind!',
      message: `Hello ${fullName}, your ${requestedRole} account is active. You can now report lost/found items and track matches.`,
      type: 'system',
    });

    const token = signUserToken(user);
    res.status(201).json({
      message: 'Registration successful.',
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = sanitizeText(req.body.email, 180).toLowerCase();
    const password = String(req.body.password || '');
    const loginPortal = req.body.portal; // optional: 'admin' to restrict admin login page

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const { rows } = await pool.query(
      'SELECT id, full_name, email, campus_id, department, phone, password_hash, role, status FROM users WHERE email = $1',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const dbUser = rows[0];
    if (dbUser.status !== 'active') {
      return res.status(403).json({ error: 'Account is deactivated. Please contact the administrator.' });
    }

    if (loginPortal === 'admin' && dbUser.role !== 'admin') {
      return res.status(403).json({ error: 'Access restricted. Administrator credentials are required.' });
    }

    const isMatch = await bcrypt.compare(password, dbUser.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = {
      id: dbUser.id,
      full_name: dbUser.full_name,
      email: dbUser.email,
      campus_id: dbUser.campus_id,
      department: dbUser.department,
      phone: dbUser.phone,
      role: dbUser.role,
      status: dbUser.status,
    };

    const token = signUserToken(user);
    res.json({
      message: 'Login successful.',
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  // JWT is stateless; client clears stored token
  res.json({ message: 'Logged out successfully.' });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = sanitizeText(req.body.email, 180).toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid registered email address.' });
    }

    const { rows } = await pool.query('SELECT id, full_name FROM users WHERE email = $1', [email]);
    if (rows.length === 0) {
      // Do not reveal user existence strictly, or return helpful academic demo response
      return res.json({
        message: 'If this email is registered, a password reset code has been generated.',
      });
    }

    const resetCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await pool.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3',
      [resetCode, expiresAt, rows[0].id]
    );

    res.json({
      message: 'Password reset code generated. Use the verification code below to reset your password (academic demo mode).',
      demo_reset_code: resetCode,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res, next) => {
  try {
    const email = sanitizeText(req.body.email, 180).toLowerCase();
    const resetCode = sanitizeText(req.body.reset_code, 32).toUpperCase();
    const newPassword = String(req.body.new_password || '');

    if (!email || !resetCode || newPassword.length < 6) {
      return res.status(400).json({ error: 'Email, valid reset code, and a password of at least 6 characters are required.' });
    }

    const { rows } = await pool.query(
      'SELECT id, reset_token, reset_token_expires FROM users WHERE email = $1',
      [email]
    );
    if (rows.length === 0 || rows[0].reset_token !== resetCode) {
      return res.status(400).json({ error: 'Invalid email or reset code.' });
    }

    if (rows[0].reset_token_expires && new Date(rows[0].reset_token_expires) < new Date()) {
      return res.status(400).json({ error: 'Reset code has expired. Please request a new one.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query(
      'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2',
      [newHash, rows[0].id]
    );

    res.json({ message: 'Password updated successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { rows: lostStats } = await pool.query(
      'SELECT COUNT(*) AS total FROM lost_items WHERE user_id = $1',
      [req.user.id]
    );
    const { rows: foundStats } = await pool.query(
      'SELECT COUNT(*) AS total FROM found_items WHERE user_id = $1',
      [req.user.id]
    );
    const { rows: claimStats } = await pool.query(
      `SELECT
         SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_claims,
         SUM(CASE WHEN status = 'Returned' THEN 1 ELSE 0 END) AS returned_claims,
         COUNT(*) AS total_claims
       FROM claims WHERE claimant_id = $1`,
      [req.user.id]
    );
    const { rows: unreadNotifs } = await pool.query(
      'SELECT COUNT(*) AS unread_count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [req.user.id]
    );

    res.json({
      user: req.user,
      summary: {
        lost_reported: Number(lostStats[0]?.total || 0),
        found_reported: Number(foundStats[0]?.total || 0),
        items_recovered: Number(claimStats[0]?.returned_claims || 0),
        pending_claims: Number(claimStats[0]?.pending_claims || 0),
        total_claims: Number(claimStats[0]?.total_claims || 0),
        unread_notifications: Number(unreadNotifs[0]?.unread_count || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const fullName = sanitizeText(req.body.full_name, 120);
    const campusId = sanitizeText(req.body.campus_id, 50);
    const department = sanitizeText(req.body.department, 100);
    const phone = sanitizeText(req.body.phone, 25);

    if (!fullName || !campusId || !department || !phone) {
      return res.status(400).json({ error: 'All profile fields are required.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }

    await pool.query(
      'UPDATE users SET full_name = $1, campus_id = $2, department = $3, phone = $4 WHERE id = $5',
      [fullName, campusId, department, phone, req.user.id]
    );

    const { rows } = await pool.query(
      'SELECT id, full_name, email, campus_id, department, phone, role, status FROM users WHERE id = $1',
      [req.user.id]
    );
    res.json({ message: 'Profile updated successfully.', user: rows[0] });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/change-password
router.put('/change-password', authenticate, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.current_password || '');
    const newPassword = String(req.body.new_password || '');

    if (!currentPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Current password and a new password (min 6 chars) are required.' });
    }

    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const isMatch = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
