const express = require('express');
const pool = require('../config/db');
const { upload } = require('../config/upload');
const { uploadImageToSupabase } = require('../config/storage');
const { authenticate } = require('../middleware/auth');
const { sanitizeText } = require('../middleware/validate');
const { addItemHistory, createNotification } = require('../utils/history');

const router = express.Router();

// POST /api/claims - Submit a claim request with ownership verification info
router.post('/', authenticate, upload.single('proof_image'), async (req, res, next) => {
  try {
    const foundItemId = Number(req.body.found_item_id);
    const lostItemId = req.body.lost_item_id ? Number(req.body.lost_item_id) : null;
    const identifyingDetails = sanitizeText(req.body.identifying_details, 2000);
    const proofDescription = sanitizeText(req.body.proof_description, 2000);

    if (!foundItemId || Number.isNaN(foundItemId)) {
      return res.status(400).json({ error: 'Valid found item ID is required.' });
    }
    if (!identifyingDetails || !proofDescription) {
      return res.status(400).json({ error: 'Unique identifying details and proof description are required.' });
    }

    const { rows: foundRows } = await pool.query('SELECT * FROM found_items WHERE id = $1', [foundItemId]);
    if (foundRows.length === 0) {
      return res.status(404).json({ error: 'Found item not found.' });
    }

    const foundItem = foundRows[0];
    if (foundItem.approval_status !== 'approved') {
      return res.status(400).json({ error: 'This found item is not yet approved for claims.' });
    }
    if (['Returned', 'Closed'].includes(foundItem.item_status)) {
      return res.status(400).json({ error: 'This item has already been returned or closed.' });
    }

    if (lostItemId) {
      const { rows: lostRows } = await pool.query('SELECT id, user_id FROM lost_items WHERE id = $1', [lostItemId]);
      if (lostRows.length === 0 || lostRows[0].user_id !== req.user.id) {
        return res.status(403).json({ error: 'Linked lost item must belong to your account.' });
      }
    }

    const { rows: existingClaims } = await pool.query(
      `SELECT id FROM claims WHERE found_item_id = $1 AND claimant_id = $2 AND status = 'Pending'`,
      [foundItemId, req.user.id]
    );
    if (existingClaims.length > 0) {
      return res.status(409).json({ error: 'You already have a pending claim for this item.' });
    }

    const proofImagePath = req.file ? await uploadImageToSupabase(req.file, 'claims') : null;

    const { rows } = await pool.query(
      `INSERT INTO claims (found_item_id, lost_item_id, claimant_id, identifying_details, proof_description, proof_image_path, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Pending')
       RETURNING id`,
      [foundItemId, lostItemId, req.user.id, identifyingDetails, proofDescription, proofImagePath]
    );

    const claimId = rows[0].id;

    await pool.query(
      `UPDATE found_items SET item_status = 'Claim Pending' WHERE id = $1`,
      [foundItemId]
    );
    await addItemHistory({
      itemType: 'found',
      itemId: foundItemId,
      status: 'Claim Pending',
      remarks: `Ownership claim #${claimId} submitted for administrator verification.`,
      changedBy: req.user.id,
    });

    if (lostItemId) {
      await pool.query(`UPDATE lost_items SET item_status = 'Claim Pending' WHERE id = $1`, [lostItemId]);
      await addItemHistory({
        itemType: 'lost',
        itemId: lostItemId,
        status: 'Claim Pending',
        remarks: `Linked to claim #${claimId} on found item #${foundItemId}.`,
        changedBy: req.user.id,
      });
    }

    await createNotification({
      userId: req.user.id,
      title: 'Claim Request Submitted',
      message: `Your claim for "${foundItem.item_name}" has been submitted and is pending ownership verification.`,
      type: 'claim',
      relatedItemType: 'claim',
      relatedItemId: claimId,
    });

    if (foundItem.user_id !== req.user.id) {
      await createNotification({
        userId: foundItem.user_id,
        title: 'Claim Received for Found Item',
        message: `Someone submitted an ownership claim for "${foundItem.item_name}". An administrator is verifying ownership.`,
        type: 'claim',
        relatedItemType: 'found',
        relatedItemId: foundItemId,
      });
    }

    res.status(201).json({
      message: 'Claim request submitted successfully. An administrator will review your ownership verification details.',
      claim_id: claimId,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/my - List current user's submitted claims
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.*,
              f.item_name AS found_item_name,
              f.category AS found_category,
              f.colour AS found_colour,
              f.found_date,
              f.found_location,
              f.image_path AS found_image_path,
              f.item_status AS found_item_status,
              l.item_name AS lost_item_name
       FROM claims c
       JOIN found_items f ON c.found_item_id = f.id
       LEFT JOIN lost_items l ON c.lost_item_id = l.id
       WHERE c.claimant_id = $1
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({ claims: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/:id - View single claim (claimant or admin only)
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.*,
              f.item_name AS found_item_name, f.category AS found_category, f.colour AS found_colour,
              f.found_date, f.found_location, f.image_path AS found_image_path, f.item_status AS found_item_status,
              u.full_name AS claimant_name, u.campus_id AS claimant_campus_id, u.department AS claimant_department
       FROM claims c
       JOIN found_items f ON c.found_item_id = f.id
       JOIN users u ON c.claimant_id = u.id
       WHERE c.id = $1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Claim not found.' });
    }

    const claim = rows[0];
    if (claim.claimant_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized to view this claim.' });
    }

    res.json({ claim });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
