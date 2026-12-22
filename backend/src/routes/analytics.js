const express = require('express');
const pool = require('../config/db');

const router = express.Router();

// GET /api/analytics/public - Summary statistics for landing page
router.get('/public', async (_req, res, next) => {
  try {
    const { rows: [lostCount] } = await pool.query(
      `SELECT COUNT(*) AS total FROM lost_items WHERE approval_status = 'approved'`
    );
    const { rows: [foundCount] } = await pool.query(
      `SELECT COUNT(*) AS total FROM found_items WHERE approval_status = 'approved'`
    );
    const { rows: [recoveredCount] } = await pool.query(
      `SELECT COUNT(*) AS total FROM found_items WHERE item_status = 'Returned'`
    );
    const { rows: [usersCount] } = await pool.query(
      `SELECT COUNT(*) AS total FROM users WHERE status = 'active'`
    );

    const totalFound = Number(foundCount.total || 0);
    const totalRecovered = Number(recoveredCount.total || 0);

    res.json({
      total_lost: Number(lostCount.total || 0),
      total_found: totalFound,
      total_recovered: totalRecovered,
      active_members: Number(usersCount.total || 0),
      recovery_rate: totalFound > 0 ? Math.round((totalRecovered / totalFound) * 100) : 0,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/analytics/dashboard - Chart.js data backed by live Supabase PostgreSQL queries
router.get('/dashboard', async (_req, res, next) => {
  try {
    const { rows: lostByCat } = await pool.query(
      `SELECT category, COUNT(*) AS total FROM lost_items GROUP BY category ORDER BY total DESC`
    );
    const { rows: foundByCat } = await pool.query(
      `SELECT category, COUNT(*) AS total FROM found_items GROUP BY category ORDER BY total DESC`
    );
    const { rows: monthlyLost } = await pool.query(
      `SELECT TO_CHAR(lost_date, 'YYYY-MM') AS month, COUNT(*) AS total
       FROM lost_items
       GROUP BY TO_CHAR(lost_date, 'YYYY-MM')
       ORDER BY month ASC`
    );
    const { rows: monthlyFound } = await pool.query(
      `SELECT TO_CHAR(found_date, 'YYYY-MM') AS month, COUNT(*) AS total
       FROM found_items
       GROUP BY TO_CHAR(found_date, 'YYYY-MM')
       ORDER BY month ASC`
    );
    const { rows: claimStatusRows } = await pool.query(
      `SELECT status, COUNT(*) AS total FROM claims GROUP BY status`
    );
    const { rows: [recoveredItems] } = await pool.query(
      `SELECT COUNT(*) AS total FROM found_items WHERE item_status = 'Returned'`
    );

    // Merge monthly lost and found into unified sorted timeline
    const monthMap = new Map();
    for (const row of monthlyLost) {
      monthMap.set(row.month, { month: row.month, lost: Number(row.total), found: 0 });
    }
    for (const row of monthlyFound) {
      const entry = monthMap.get(row.month) || { month: row.month, lost: 0, found: 0 };
      entry.found = Number(row.total);
      monthMap.set(row.month, entry);
    }
    const monthlyReports = Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month));

    const claimBreakdown = { Pending: 0, Approved: 0, Rejected: 0, Returned: 0 };
    for (const row of claimStatusRows) {
      claimBreakdown[row.status] = Number(row.total);
    }

    res.json({
      lost_by_category: lostByCat.map((r) => ({ category: r.category, total: Number(r.total) })),
      found_by_category: foundByCat.map((r) => ({ category: r.category, total: Number(r.total) })),
      monthly_reports: monthlyReports,
      total_recovered: Number(recoveredItems.total || 0),
      claims_breakdown: claimBreakdown,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
