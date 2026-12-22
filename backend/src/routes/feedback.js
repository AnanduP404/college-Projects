const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sanitizeText } = require('../middleware/validate');

const router = express.Router();

// GET /api/feedback - Public visible community feedback
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT f.id, f.rating, f.category, f.comment, f.admin_response, f.created_at,
              u.full_name AS author_name, u.role AS author_role, u.department AS author_department
       FROM feedback f
       JOIN users u ON f.user_id = u.id
       WHERE f.is_visible = TRUE
       ORDER BY f.created_at DESC`
    );

    const avgRating =
      rows.length > 0
        ? Number((rows.reduce((sum, r) => sum + Number(r.rating), 0) / rows.length).toFixed(1))
        : 0;

    res.json({
      feedback: rows,
      average_rating: avgRating,
      total_count: rows.length,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/feedback/my - Current user's submitted feedback
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM feedback WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ feedback: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/feedback - Submit rating & feedback
router.post('/', authenticate, async (req, res, next) => {
  try {
    const rating = Number(req.body.rating);
    const category = sanitizeText(req.body.category || 'General', 60) || 'General';
    const comment = sanitizeText(req.body.comment, 1500);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be a whole number between 1 and 5.' });
    }
    if (!comment || comment.length < 5) {
      return res.status(400).json({ error: 'Please write at least 5 characters of feedback.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO feedback (user_id, rating, category, comment, is_visible)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id`,
      [req.user.id, rating, category, comment]
    );

    res.status(201).json({
      message: 'Thank you for your feedback!',
      id: rows[0].id,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
