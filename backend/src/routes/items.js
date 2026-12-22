const express = require('express');
const pool = require('../config/db');
const { upload } = require('../config/upload');
const { uploadImageToSupabase, deleteImageFromSupabase } = require('../config/storage');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { VALID_CATEGORIES, isValidDate, sanitizeText } = require('../middleware/validate');
const { findMatchesForLostItem, findMatchesForFoundItem } = require('../utils/matching');
const { addItemHistory, createNotification, createReportEntry } = require('../utils/history');

const router = express.Router();

const LOCKED_STATUSES = new Set(['Claim Pending', 'Approved', 'Returned', 'Closed']);

function formatPublicItem(row, type, viewer) {
  const isOwner = viewer && viewer.id === row.user_id;
  const isAdmin = viewer && viewer.role === 'admin';

  const base = {
    id: row.id,
    type,
    user_id: row.user_id,
    item_name: row.item_name,
    category: row.category,
    description: row.description,
    colour: row.colour,
    date: type === 'lost' ? row.lost_date : row.found_date,
    location: type === 'lost' ? row.lost_location : row.found_location,
    image_path: row.image_path,
    approval_status: row.approval_status,
    item_status: row.item_status,
    reporter_name: row.reporter_name,
    reporter_role: row.reporter_role,
    reporter_department: row.reporter_department,
    created_at: row.created_at,
    updated_at: row.updated_at,
    is_owner: Boolean(isOwner),
  };

  // Only reveal sensitive identifying details or contact info to owner/admin
  if (isOwner || isAdmin) {
    base.identifying_info = type === 'lost' ? row.identifying_info : row.additional_details;
    base.admin_remarks = row.admin_remarks;
    base.reporter_email = row.reporter_email;
    base.reporter_phone = row.reporter_phone;
  } else if (type === 'found') {
    // Publicly safe pickup/additional note for found items, without private reporter contact
    base.additional_details = row.additional_details;
  }

  return base;
}

// GET /api/items/recent - Public landing page recent lost & found items
router.get('/recent', async (_req, res, next) => {
  try {
    const { rows: lostRows } = await pool.query(
      `SELECT l.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department
       FROM lost_items l
       JOIN users u ON l.user_id = u.id
       WHERE l.approval_status = 'approved'
       ORDER BY l.created_at DESC
       LIMIT 6`
    );

    const { rows: foundRows } = await pool.query(
      `SELECT f.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department
       FROM found_items f
       JOIN users u ON f.user_id = u.id
       WHERE f.approval_status = 'approved'
       ORDER BY f.created_at DESC
       LIMIT 6`
    );

    res.json({
      lost_items: lostRows.map((r) => formatPublicItem(r, 'lost', null)),
      found_items: foundRows.map((r) => formatPublicItem(r, 'found', null)),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/my - Current user's reported lost & found items
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const { rows: lostRows } = await pool.query(
      `SELECT l.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department,
              u.email AS reporter_email, u.phone AS reporter_phone
       FROM lost_items l
       JOIN users u ON l.user_id = u.id
       WHERE l.user_id = $1
       ORDER BY l.created_at DESC`,
      [req.user.id]
    );

    const { rows: foundRows } = await pool.query(
      `SELECT f.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department,
              u.email AS reporter_email, u.phone AS reporter_phone
       FROM found_items f
       JOIN users u ON f.user_id = u.id
       WHERE f.user_id = $1
       ORDER BY f.created_at DESC`,
      [req.user.id]
    );

    res.json({
      lost_items: lostRows.map((r) => formatPublicItem(r, 'lost', req.user)),
      found_items: foundRows.map((r) => formatPublicItem(r, 'found', req.user)),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/search - Parameterized PostgreSQL search & filtering
router.get('/search', optionalAuth, async (req, res, next) => {
  try {
    const type = req.query.type === 'lost' || req.query.type === 'found' ? req.query.type : 'all';
    const q = sanitizeText(req.query.q || '', 120);
    const category = sanitizeText(req.query.category || '', 60);
    const colour = sanitizeText(req.query.colour || '', 60);
    const location = sanitizeText(req.query.location || '', 120);
    const date = sanitizeText(req.query.date || '', 20);
    const status = sanitizeText(req.query.status || '', 30);
    const sort = req.query.sort === 'oldest' ? 'ASC' : 'DESC';

    const results = [];

    if (type === 'all' || type === 'lost') {
      const conditions = [];
      const params = [];
      const pushParam = (val) => {
        params.push(val);
        return `$${params.length}`;
      };

      // Non-admins only see approved lost items (or their own reports)
      if (!req.user || req.user.role !== 'admin') {
        if (req.user) {
          const p = pushParam(req.user.id);
          conditions.push(`(l.approval_status = 'approved' OR l.user_id = ${p})`);
        } else {
          conditions.push("l.approval_status = 'approved'");
        }
      }

      if (q) {
        const p = pushParam(`%${q}%`);
        conditions.push(`(l.item_name ILIKE ${p} OR l.description ILIKE ${p})`);
      }
      if (category && category !== 'All') {
        const p = pushParam(category);
        conditions.push(`l.category = ${p}`);
      }
      if (colour) {
        const p = pushParam(`%${colour}%`);
        conditions.push(`l.colour ILIKE ${p}`);
      }
      if (location) {
        const p = pushParam(`%${location}%`);
        conditions.push(`l.lost_location ILIKE ${p}`);
      }
      if (date && isValidDate(date)) {
        const p = pushParam(date);
        conditions.push(`l.lost_date = ${p}`);
      }
      if (status && status !== 'All') {
        const p = pushParam(status);
        conditions.push(`l.item_status = ${p}`);
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT l.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department,
                u.email AS reporter_email, u.phone AS reporter_phone
         FROM lost_items l
         JOIN users u ON l.user_id = u.id
         ${whereSql}
         ORDER BY l.lost_date ${sort}, l.created_at ${sort}`,
        params
      );
      results.push(...rows.map((r) => formatPublicItem(r, 'lost', req.user)));
    }

    if (type === 'all' || type === 'found') {
      const conditions = [];
      const params = [];
      const pushParam = (val) => {
        params.push(val);
        return `$${params.length}`;
      };

      if (!req.user || req.user.role !== 'admin') {
        if (req.user) {
          const p = pushParam(req.user.id);
          conditions.push(`(f.approval_status = 'approved' OR f.user_id = ${p})`);
        } else {
          conditions.push("f.approval_status = 'approved'");
        }
      }

      if (q) {
        const p = pushParam(`%${q}%`);
        conditions.push(`(f.item_name ILIKE ${p} OR f.description ILIKE ${p})`);
      }
      if (category && category !== 'All') {
        const p = pushParam(category);
        conditions.push(`f.category = ${p}`);
      }
      if (colour) {
        const p = pushParam(`%${colour}%`);
        conditions.push(`f.colour ILIKE ${p}`);
      }
      if (location) {
        const p = pushParam(`%${location}%`);
        conditions.push(`f.found_location ILIKE ${p}`);
      }
      if (date && isValidDate(date)) {
        const p = pushParam(date);
        conditions.push(`f.found_date = ${p}`);
      }
      if (status && status !== 'All') {
        const p = pushParam(status);
        conditions.push(`f.item_status = ${p}`);
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT f.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department,
                u.email AS reporter_email, u.phone AS reporter_phone
         FROM found_items f
         JOIN users u ON f.user_id = u.id
         ${whereSql}
         ORDER BY f.found_date ${sort}, f.created_at ${sort}`,
        params
      );
      results.push(...rows.map((r) => formatPublicItem(r, 'found', req.user)));
    }

    results.sort((a, b) => {
      const da = new Date(a.date).getTime();
      const db = new Date(b.date).getTime();
      return sort === 'ASC' ? da - db : db - da;
    });

    res.json({ items: results, total: results.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/matches/my - Rule-based matching across all of the current user's active lost items
router.get('/matches/my', authenticate, async (req, res, next) => {
  try {
    const { rows: myLost } = await pool.query(
      `SELECT * FROM lost_items
       WHERE user_id = $1 AND item_status NOT IN ('Returned', 'Closed')
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    const { rows: approvedFound } = await pool.query(
      `SELECT f.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department
       FROM found_items f
       JOIN users u ON f.user_id = u.id
       WHERE f.approval_status = 'approved' AND f.item_status IN ('Available', 'Claim Pending', 'Under Review')`
    );

    const matchGroups = myLost.map((lostItem) => {
      const matches = findMatchesForLostItem(lostItem, approvedFound).map((m) => ({
        ...formatPublicItem(m, 'found', req.user),
        match_score: m.match_score,
        match_reasons: m.match_reasons,
      }));
      return {
        lost_item: formatPublicItem(lostItem, 'lost', req.user),
        matches,
      };
    });

    res.json({ match_groups: matchGroups });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:type/:id/matches - Rule-based matches for a specific lost or found item
router.get('/:type/:id/matches', optionalAuth, async (req, res, next) => {
  try {
    const { type, id } = req.params;
    if (type !== 'lost' && type !== 'found') {
      return res.status(400).json({ error: 'Invalid item type. Must be lost or found.' });
    }

    if (type === 'lost') {
      const { rows: lostRows } = await pool.query('SELECT * FROM lost_items WHERE id = $1', [id]);
      if (lostRows.length === 0) {
        return res.status(404).json({ error: 'Lost item not found.' });
      }
      const { rows: foundRows } = await pool.query(
        `SELECT f.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department
         FROM found_items f
         JOIN users u ON f.user_id = u.id
         WHERE f.approval_status = 'approved' AND f.item_status IN ('Available', 'Claim Pending')`
      );
      const matches = findMatchesForLostItem(lostRows[0], foundRows).map((m) => ({
        ...formatPublicItem(m, 'found', req.user),
        match_score: m.match_score,
        match_reasons: m.match_reasons,
      }));
      return res.json({ matches });
    }

    const { rows: foundRows } = await pool.query('SELECT * FROM found_items WHERE id = $1', [id]);
    if (foundRows.length === 0) {
      return res.status(404).json({ error: 'Found item not found.' });
    }
    const { rows: lostRows } = await pool.query(
      `SELECT l.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department
       FROM lost_items l
       JOIN users u ON l.user_id = u.id
       WHERE l.approval_status = 'approved' AND l.item_status IN ('Reported', 'Under Review', 'Available')`
    );
    const matches = findMatchesForFoundItem(foundRows[0], lostRows).map((m) => ({
      ...formatPublicItem(m, 'lost', req.user),
      match_score: m.match_score,
      match_reasons: m.match_reasons,
    }));
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

// POST /api/items/lost - Report a lost item
router.post('/lost', authenticate, upload.single('image'), async (req, res, next) => {
  try {
    const itemName = sanitizeText(req.body.item_name, 150);
    const category = sanitizeText(req.body.category, 60);
    const description = sanitizeText(req.body.description, 2000);
    const colour = sanitizeText(req.body.colour, 60);
    const lostDate = sanitizeText(req.body.lost_date, 20);
    const lostLocation = sanitizeText(req.body.lost_location, 180);
    const identifyingInfo = sanitizeText(req.body.identifying_info, 1500);

    if (!itemName || !category || !description || !colour || !lostDate || !lostLocation) {
      return res.status(400).json({ error: 'All required lost item fields must be completed.' });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid item category selected.' });
    }
    if (!isValidDate(lostDate)) {
      return res.status(400).json({ error: 'Invalid lost date format (expected YYYY-MM-DD).' });
    }

    const imagePath = req.file ? await uploadImageToSupabase(req.file, 'lost') : null;

    const { rows } = await pool.query(
      `INSERT INTO lost_items
       (user_id, item_name, category, description, colour, lost_date, lost_location, image_path, identifying_info, approval_status, item_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', 'Under Review')
       RETURNING id`,
      [req.user.id, itemName, category, description, colour, lostDate, lostLocation, imagePath, identifyingInfo || null]
    );

    const lostId = rows[0].id;

    await addItemHistory({
      itemType: 'lost',
      itemId: lostId,
      status: 'Reported',
      remarks: 'Lost item report submitted by user.',
      changedBy: req.user.id,
    });

    await createReportEntry({
      reportType: 'lost',
      referenceItemType: 'lost',
      referenceItemId: lostId,
      generatedBy: req.user.id,
      title: `Lost: ${itemName}`,
      summary: `Reported lost at ${lostLocation} on ${lostDate}.`,
    });

    // Run rule-based matching against approved available found items immediately
    const { rows: approvedFound } = await pool.query(
      `SELECT * FROM found_items
       WHERE approval_status = 'approved' AND item_status IN ('Available', 'Claim Pending')`
    );
    const newLostItem = {
      id: lostId,
      user_id: req.user.id,
      item_name: itemName,
      category,
      description,
      colour,
      lost_date: lostDate,
      lost_location: lostLocation,
    };
    const matches = findMatchesForLostItem(newLostItem, approvedFound);

    if (matches.length > 0) {
      await createNotification({
        userId: req.user.id,
        title: `${matches.length} Possible Match${matches.length > 1 ? 'es' : ''} Found!`,
        message: `Your lost report "${itemName}" matches "${matches[0].item_name}" found near ${matches[0].found_location}.`,
        type: 'match',
        relatedItemType: 'found',
        relatedItemId: matches[0].id,
      });
    }

    res.status(201).json({
      message: 'Lost item report submitted for review.',
      id: lostId,
      matches_found: matches.length,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/items/found - Report a found item
router.post('/found', authenticate, upload.single('image'), async (req, res, next) => {
  try {
    const itemName = sanitizeText(req.body.item_name, 150);
    const category = sanitizeText(req.body.category, 60);
    const description = sanitizeText(req.body.description, 2000);
    const colour = sanitizeText(req.body.colour, 60);
    const foundDate = sanitizeText(req.body.found_date, 20);
    const foundLocation = sanitizeText(req.body.found_location, 180);
    const additionalDetails = sanitizeText(req.body.additional_details, 1500);

    if (!itemName || !category || !description || !colour || !foundDate || !foundLocation) {
      return res.status(400).json({ error: 'All required found item fields must be completed.' });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid item category selected.' });
    }
    if (!isValidDate(foundDate)) {
      return res.status(400).json({ error: 'Invalid found date format (expected YYYY-MM-DD).' });
    }

    const imagePath = req.file ? await uploadImageToSupabase(req.file, 'found') : null;

    const { rows } = await pool.query(
      `INSERT INTO found_items
       (user_id, item_name, category, description, colour, found_date, found_location, image_path, additional_details, approval_status, item_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', 'Under Review')
       RETURNING id`,
      [req.user.id, itemName, category, description, colour, foundDate, foundLocation, imagePath, additionalDetails || null]
    );

    const foundId = rows[0].id;

    await addItemHistory({
      itemType: 'found',
      itemId: foundId,
      status: 'Reported',
      remarks: 'Found item report submitted and awaiting administrator approval.',
      changedBy: req.user.id,
    });

    await createReportEntry({
      reportType: 'found',
      referenceItemType: 'found',
      referenceItemId: foundId,
      generatedBy: req.user.id,
      title: `Found: ${itemName}`,
      summary: `Reported found at ${foundLocation} on ${foundDate}.`,
    });

    res.status(201).json({
      message: 'Found item report submitted. It will be visible to all users once approved by an administrator.',
      id: foundId,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:type/:id - View single item details + history
router.get('/:type/:id', optionalAuth, async (req, res, next) => {
  try {
    const { type, id } = req.params;
    if (type !== 'lost' && type !== 'found') {
      return res.status(400).json({ error: 'Invalid item type.' });
    }

    const table = type === 'lost' ? 'lost_items' : 'found_items';
    const { rows } = await pool.query(
      `SELECT t.*, u.full_name AS reporter_name, u.role AS reporter_role, u.department AS reporter_department,
              u.email AS reporter_email, u.phone AS reporter_phone
       FROM ${table} t
       JOIN users u ON t.user_id = u.id
       WHERE t.id = $1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Item report not found.' });
    }

    const row = rows[0];
    const isOwner = req.user && req.user.id === row.user_id;
    const isAdmin = req.user && req.user.role === 'admin';

    if (row.approval_status !== 'approved' && !isOwner && !isAdmin) {
      return res.status(403).json({ error: 'This report is currently under review and not publicly listed.' });
    }

    const { rows: historyRows } = await pool.query(
      `SELECT ih.*, u.full_name AS changed_by_name
       FROM item_history ih
       LEFT JOIN users u ON ih.changed_by = u.id
       WHERE ih.item_type = $1 AND ih.item_id = $2
       ORDER BY ih.created_at ASC, ih.id ASC`,
      [type, id]
    );

    res.json({
      item: formatPublicItem(row, type, req.user),
      history: historyRows,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/items/:type/:id - Owner (with status restrictions) or Admin updates an item
router.put('/:type/:id', authenticate, upload.single('image'), async (req, res, next) => {
  try {
    const { type, id } = req.params;
    if (type !== 'lost' && type !== 'found') {
      return res.status(400).json({ error: 'Invalid item type.' });
    }

    const table = type === 'lost' ? 'lost_items' : 'found_items';
    const { rows } = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Item report not found.' });
    }

    const existing = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = existing.user_id === req.user.id;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You are not authorized to edit this item report.' });
    }

    if (!isAdmin && LOCKED_STATUSES.has(existing.item_status)) {
      return res.status(400).json({
        error: `Cannot edit report while status is "${existing.item_status}".`,
      });
    }

    const itemName = sanitizeText(req.body.item_name || existing.item_name, 150);
    const category = sanitizeText(req.body.category || existing.category, 60);
    const description = sanitizeText(req.body.description || existing.description, 2000);
    const colour = sanitizeText(req.body.colour || existing.colour, 60);
    const dateVal = sanitizeText(
      (type === 'lost' ? req.body.lost_date : req.body.found_date) ||
        (type === 'lost' ? existing.lost_date : existing.found_date),
      20
    );
    const locationVal = sanitizeText(
      (type === 'lost' ? req.body.lost_location : req.body.found_location) ||
        (type === 'lost' ? existing.lost_location : existing.found_location),
      180
    );
    const extraVal = sanitizeText(
      (type === 'lost' ? req.body.identifying_info : req.body.additional_details) ??
        (type === 'lost' ? existing.identifying_info : existing.additional_details) ??
        '',
      1500
    );

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid item category.' });
    }
    if (!isValidDate(dateVal)) {
      return res.status(400).json({ error: 'Invalid date format.' });
    }

    let imagePath = existing.image_path;
    if (req.file) {
      imagePath = await uploadImageToSupabase(req.file, type);
      if (existing.image_path) {
        await deleteImageFromSupabase(existing.image_path);
      }
    }

    if (type === 'lost') {
      await pool.query(
        `UPDATE lost_items
         SET item_name = $1, category = $2, description = $3, colour = $4, lost_date = $5, lost_location = $6, identifying_info = $7, image_path = $8
         WHERE id = $9`,
        [itemName, category, description, colour, dateVal, locationVal, extraVal || null, imagePath, id]
      );
    } else {
      await pool.query(
        `UPDATE found_items
         SET item_name = $1, category = $2, description = $3, colour = $4, found_date = $5, found_location = $6, additional_details = $7, image_path = $8
         WHERE id = $9`,
        [itemName, category, description, colour, dateVal, locationVal, extraVal || null, imagePath, id]
      );
    }

    res.json({ message: 'Item report updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/items/:type/:id - Owner (with status restrictions) or Admin deletes an item
router.delete('/:type/:id', authenticate, async (req, res, next) => {
  try {
    const { type, id } = req.params;
    if (type !== 'lost' && type !== 'found') {
      return res.status(400).json({ error: 'Invalid item type.' });
    }

    const table = type === 'lost' ? 'lost_items' : 'found_items';
    const { rows } = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Item report not found.' });
    }

    const existing = rows[0];
    const isAdmin = req.user.role === 'admin';
    const isOwner = existing.user_id === req.user.id;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'You are not authorized to delete this item report.' });
    }

    if (!isAdmin && LOCKED_STATUSES.has(existing.item_status)) {
      return res.status(400).json({
        error: `Cannot delete report once status is "${existing.item_status}".`,
      });
    }

    await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    if (existing.image_path) {
      await deleteImageFromSupabase(existing.image_path);
    }

    res.json({ message: 'Item report deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
