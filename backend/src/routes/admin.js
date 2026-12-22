const express = require('express');
const pool = require('../config/db');
const { deleteImageFromSupabase } = require('../config/storage');
const { authenticate, requireRole } = require('../middleware/auth');
const { VALID_CATEGORIES, VALID_ITEM_STATUSES, VALID_CLAIM_STATUSES, sanitizeText } = require('../middleware/validate');
const { findMatchesForLostItem, findMatchesForFoundItem } = require('../utils/matching');
const { addItemHistory, createNotification, createReportEntry, logAdminAction } = require('../utils/history');

const router = express.Router();

router.use(authenticate, requireRole('admin'));

// GET /api/admin/overview - Admin Dashboard KPIs, logs, and reports
router.get('/overview', async (_req, res, next) => {
  try {
    const { rows: [users] } = await pool.query('SELECT COUNT(*) AS total FROM users');
    const { rows: [lost] } = await pool.query('SELECT COUNT(*) AS total FROM lost_items');
    const { rows: [found] } = await pool.query('SELECT COUNT(*) AS total FROM found_items');
    const { rows: [recovered] } = await pool.query(`SELECT COUNT(*) AS total FROM found_items WHERE item_status = 'Returned'`);
    const { rows: [pendingClaims] } = await pool.query(`SELECT COUNT(*) AS total FROM claims WHERE status = 'Pending'`);
    const { rows: [reportsCount] } = await pool.query('SELECT COUNT(*) AS total FROM reports');
    const { rows: [pendingLost] } = await pool.query(`SELECT COUNT(*) AS total FROM lost_items WHERE approval_status = 'pending'`);
    const { rows: [pendingFound] } = await pool.query(`SELECT COUNT(*) AS total FROM found_items WHERE approval_status = 'pending'`);

    const { rows: recentLogs } = await pool.query(
      `SELECT al.*, u.full_name AS admin_name
       FROM admin_logs al
       JOIN users u ON al.admin_id = u.id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT 10`
    );

    const { rows: recentReports } = await pool.query(
      `SELECT r.*, u.full_name AS generated_by_name
       FROM reports r
       LEFT JOIN users u ON r.generated_by = u.id
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 10`
    );

    res.json({
      stats: {
        total_users: Number(users.total),
        total_lost_items: Number(lost.total),
        total_found_items: Number(found.total),
        total_recovered_items: Number(recovered.total),
        pending_claims: Number(pendingClaims.total),
        total_reports: Number(reportsCount.total),
        pending_lost_approvals: Number(pendingLost.total),
        pending_found_approvals: Number(pendingFound.total),
      },
      recent_logs: recentLogs,
      recent_reports: recentReports,
    });
  } catch (err) {
    next(err);
  }
});

// ==================== USER MANAGEMENT ====================

// GET /api/admin/users
router.get('/users', async (req, res, next) => {
  try {
    const q = sanitizeText(req.query.q || '', 120);
    const role = sanitizeText(req.query.role || '', 20);
    const status = sanitizeText(req.query.status || '', 20);

    const conditions = [];
    const params = [];
    const pushParam = (val) => {
      params.push(val);
      return `$${params.length}`;
    };

    if (q) {
      const p = pushParam(`%${q}%`);
      conditions.push(`(full_name ILIKE ${p} OR email ILIKE ${p} OR campus_id ILIKE ${p} OR department ILIKE ${p})`);
    }
    if (role && ['student', 'staff', 'admin'].includes(role)) {
      const p = pushParam(role);
      conditions.push(`role = ${p}`);
    }
    if (status && ['active', 'inactive'].includes(status)) {
      const p = pushParam(status);
      conditions.push(`status = ${p}`);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT id, full_name, email, campus_id, department, phone, role, status, created_at
       FROM users ${whereSql} ORDER BY created_at DESC`,
      params
    );
    res.json({ users: rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id
router.patch('/users/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [targetId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const existing = rows[0];

    const newStatus = req.body.status && ['active', 'inactive'].includes(req.body.status) ? req.body.status : existing.status;
    if (targetId === req.user.id && newStatus === 'inactive') {
      return res.status(400).json({ error: 'You cannot deactivate your own administrator account.' });
    }

    const newRole = req.body.role && ['student', 'staff', 'admin'].includes(req.body.role) ? req.body.role : existing.role;
    const fullName = sanitizeText(req.body.full_name || existing.full_name, 120);
    const department = sanitizeText(req.body.department || existing.department, 100);
    const campusId = sanitizeText(req.body.campus_id || existing.campus_id, 50);
    const phone = sanitizeText(req.body.phone || existing.phone, 25);

    await pool.query(
      `UPDATE users SET full_name = $1, department = $2, campus_id = $3, phone = $4, role = $5, status = $6 WHERE id = $7`,
      [fullName, department, campusId, phone, newRole, newStatus, targetId]
    );

    await logAdminAction({
      adminId: req.user.id,
      action: newStatus !== existing.status ? `USER_${newStatus.toUpperCase()}` : 'UPDATE_USER',
      targetType: 'user',
      targetId,
      details: `Updated user ${existing.email} (status=${newStatus}, role=${newRole}).`,
    });

    res.json({ message: 'User updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// ==================== LOST ITEM MANAGEMENT ====================

// GET /api/admin/lost-items
router.get('/lost-items', async (req, res, next) => {
  try {
    const approval = sanitizeText(req.query.approval_status || '', 20);
    const conditions = [];
    const params = [];
    if (approval && ['pending', 'approved', 'rejected'].includes(approval)) {
      conditions.push('l.approval_status = $1');
      params.push(approval);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT l.*, u.full_name AS reporter_name, u.email AS reporter_email, u.campus_id AS reporter_campus_id,
              u.department AS reporter_department, u.phone AS reporter_phone, u.role AS reporter_role
       FROM lost_items l
       JOIN users u ON l.user_id = u.id
       ${whereSql}
       ORDER BY l.created_at DESC`,
      params
    );
    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/lost-items/:id
router.patch('/lost-items/:id', async (req, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const { rows } = await pool.query('SELECT * FROM lost_items WHERE id = $1', [itemId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Lost item not found.' });
    }
    const existing = rows[0];

    const approvalStatus = ['pending', 'approved', 'rejected'].includes(req.body.approval_status)
      ? req.body.approval_status
      : existing.approval_status;

    let itemStatus = VALID_ITEM_STATUSES.includes(req.body.item_status)
      ? req.body.item_status
      : existing.item_status;

    if (req.body.approval_status === 'approved' && existing.item_status === 'Under Review' && !req.body.item_status) {
      itemStatus = 'Available';
    } else if (req.body.approval_status === 'rejected' && !req.body.item_status) {
      itemStatus = 'Closed';
    }

    const itemName = sanitizeText(req.body.item_name || existing.item_name, 150);
    const category = VALID_CATEGORIES.includes(req.body.category) ? req.body.category : existing.category;
    const colour = sanitizeText(req.body.colour || existing.colour, 60);
    const lostLocation = sanitizeText(req.body.lost_location || existing.lost_location, 180);
    const description = sanitizeText(req.body.description || existing.description, 2000);
    const adminRemarks = sanitizeText(req.body.admin_remarks ?? existing.admin_remarks ?? '', 1000);

    await pool.query(
      `UPDATE lost_items
       SET item_name = $1, category = $2, colour = $3, lost_location = $4, description = $5,
           approval_status = $6, item_status = $7, admin_remarks = $8
       WHERE id = $9`,
      [itemName, category, colour, lostLocation, description, approvalStatus, itemStatus, adminRemarks || null, itemId]
    );

    await addItemHistory({
      itemType: 'lost',
      itemId,
      status: itemStatus,
      remarks: adminRemarks || `Admin updated approval=${approvalStatus}, status=${itemStatus}.`,
      changedBy: req.user.id,
    });

    await logAdminAction({
      adminId: req.user.id,
      action: `LOST_ITEM_${approvalStatus.toUpperCase()}`,
      targetType: 'lost_item',
      targetId: itemId,
      details: `Lost item "${itemName}" marked approval=${approvalStatus}, status=${itemStatus}.`,
    });

    if (approvalStatus === 'approved' && existing.approval_status !== 'approved') {
      await createNotification({
        userId: existing.user_id,
        title: 'Lost Report Approved',
        message: `Your lost item report "${itemName}" has been approved and listed on CampusFind.`,
        type: 'approval',
        relatedItemType: 'lost',
        relatedItemId: itemId,
      });

      const { rows: foundList } = await pool.query(
        `SELECT * FROM found_items WHERE approval_status = 'approved' AND item_status IN ('Available', 'Claim Pending')`
      );
      const matches = findMatchesForLostItem({ ...existing, item_name: itemName, category, colour, lost_location: lostLocation }, foundList);
      if (matches.length > 0) {
        await createNotification({
          userId: existing.user_id,
          title: 'Possible Match Found!',
          message: `Found item "${matches[0].item_name}" at ${matches[0].found_location} matches your lost "${itemName}".`,
          type: 'match',
          relatedItemType: 'found',
          relatedItemId: matches[0].id,
        });
      }
    } else if (approvalStatus === 'rejected' && existing.approval_status !== 'rejected') {
      await createNotification({
        userId: existing.user_id,
        title: 'Lost Report Rejected',
        message: `Your lost report "${itemName}" was rejected. ${adminRemarks ? `Reason: ${adminRemarks}` : ''}`,
        type: 'rejection',
        relatedItemType: 'lost',
        relatedItemId: itemId,
      });
    }

    res.json({ message: 'Lost item updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/lost-items/:id
router.delete('/lost-items/:id', async (req, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const { rows } = await pool.query('SELECT item_name, image_path FROM lost_items WHERE id = $1', [itemId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Lost item not found.' });
    }
    await pool.query('DELETE FROM lost_items WHERE id = $1', [itemId]);
    if (rows[0].image_path) {
      await deleteImageFromSupabase(rows[0].image_path);
    }
    await logAdminAction({
      adminId: req.user.id,
      action: 'DELETE_LOST_ITEM',
      targetType: 'lost_item',
      targetId: itemId,
      details: `Removed lost item report "${rows[0].item_name}".`,
    });
    res.json({ message: 'Lost item report removed.' });
  } catch (err) {
    next(err);
  }
});

// ==================== FOUND ITEM MANAGEMENT ====================

// GET /api/admin/found-items
router.get('/found-items', async (req, res, next) => {
  try {
    const approval = sanitizeText(req.query.approval_status || '', 20);
    const conditions = [];
    const params = [];
    if (approval && ['pending', 'approved', 'rejected'].includes(approval)) {
      conditions.push('f.approval_status = $1');
      params.push(approval);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT f.*, u.full_name AS reporter_name, u.email AS reporter_email, u.campus_id AS reporter_campus_id,
              u.department AS reporter_department, u.phone AS reporter_phone, u.role AS reporter_role
       FROM found_items f
       JOIN users u ON f.user_id = u.id
       ${whereSql}
       ORDER BY f.created_at DESC`,
      params
    );
    res.json({ items: rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/found-items/:id
router.patch('/found-items/:id', async (req, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const { rows } = await pool.query('SELECT * FROM found_items WHERE id = $1', [itemId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Found item not found.' });
    }
    const existing = rows[0];

    const approvalStatus = ['pending', 'approved', 'rejected'].includes(req.body.approval_status)
      ? req.body.approval_status
      : existing.approval_status;

    let itemStatus = VALID_ITEM_STATUSES.includes(req.body.item_status)
      ? req.body.item_status
      : existing.item_status;

    if (req.body.approval_status === 'approved' && existing.item_status === 'Under Review' && !req.body.item_status) {
      itemStatus = 'Available';
    } else if (req.body.approval_status === 'rejected' && !req.body.item_status) {
      itemStatus = 'Closed';
    }

    const itemName = sanitizeText(req.body.item_name || existing.item_name, 150);
    const category = VALID_CATEGORIES.includes(req.body.category) ? req.body.category : existing.category;
    const colour = sanitizeText(req.body.colour || existing.colour, 60);
    const foundLocation = sanitizeText(req.body.found_location || existing.found_location, 180);
    const description = sanitizeText(req.body.description || existing.description, 2000);
    const adminRemarks = sanitizeText(req.body.admin_remarks ?? existing.admin_remarks ?? '', 1000);

    await pool.query(
      `UPDATE found_items
       SET item_name = $1, category = $2, colour = $3, found_location = $4, description = $5,
           approval_status = $6, item_status = $7, admin_remarks = $8
       WHERE id = $9`,
      [itemName, category, colour, foundLocation, description, approvalStatus, itemStatus, adminRemarks || null, itemId]
    );

    await addItemHistory({
      itemType: 'found',
      itemId,
      status: itemStatus,
      remarks: adminRemarks || `Admin updated approval=${approvalStatus}, status=${itemStatus}.`,
      changedBy: req.user.id,
    });

    await logAdminAction({
      adminId: req.user.id,
      action: `FOUND_ITEM_${approvalStatus.toUpperCase()}`,
      targetType: 'found_item',
      targetId: itemId,
      details: `Found item "${itemName}" marked approval=${approvalStatus}, status=${itemStatus}.`,
    });

    if (approvalStatus === 'approved' && existing.approval_status !== 'approved') {
      await createNotification({
        userId: existing.user_id,
        title: 'Found Report Approved',
        message: `Your found item report "${itemName}" has been approved and is now visible to campus members.`,
        type: 'approval',
        relatedItemType: 'found',
        relatedItemId: itemId,
      });

      // Notify any matching lost-item reporters!
      const { rows: lostList } = await pool.query(
        `SELECT * FROM lost_items WHERE item_status IN ('Reported', 'Under Review', 'Available')`
      );
      const matches = findMatchesForFoundItem(
        { ...existing, item_name: itemName, category, colour, found_location: foundLocation },
        lostList
      );
      for (const m of matches.slice(0, 5)) {
        await createNotification({
          userId: m.user_id,
          title: 'Possible Match Found!',
          message: `A found item "${itemName}" at ${foundLocation} matches your lost report "${m.item_name}".`,
          type: 'match',
          relatedItemType: 'found',
          relatedItemId: itemId,
        });
      }
    } else if (approvalStatus === 'rejected' && existing.approval_status !== 'rejected') {
      await createNotification({
        userId: existing.user_id,
        title: 'Found Report Rejected',
        message: `Your found report "${itemName}" was rejected. ${adminRemarks ? `Reason: ${adminRemarks}` : ''}`,
        type: 'rejection',
        relatedItemType: 'found',
        relatedItemId: itemId,
      });
    }

    res.json({ message: 'Found item updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/found-items/:id
router.delete('/found-items/:id', async (req, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const { rows } = await pool.query('SELECT item_name, image_path FROM found_items WHERE id = $1', [itemId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Found item not found.' });
    }
    await pool.query('DELETE FROM found_items WHERE id = $1', [itemId]);
    if (rows[0].image_path) {
      await deleteImageFromSupabase(rows[0].image_path);
    }
    await logAdminAction({
      adminId: req.user.id,
      action: 'DELETE_FOUND_ITEM',
      targetType: 'found_item',
      targetId: itemId,
      details: `Removed found item report "${rows[0].item_name}".`,
    });
    res.json({ message: 'Found item report removed.' });
  } catch (err) {
    next(err);
  }
});

// ==================== CLAIM & OWNERSHIP VERIFICATION MANAGEMENT ====================

// GET /api/admin/claims
router.get('/claims', async (req, res, next) => {
  try {
    const status = sanitizeText(req.query.status || '', 20);
    const conditions = [];
    const params = [];
    if (status && VALID_CLAIM_STATUSES.includes(status)) {
      conditions.push('c.status = $1');
      params.push(status);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT c.*,
              claimant.full_name AS claimant_name, claimant.email AS claimant_email,
              claimant.campus_id AS claimant_campus_id, claimant.department AS claimant_department,
              claimant.phone AS claimant_phone, claimant.role AS claimant_role,
              f.item_name AS found_item_name, f.category AS found_category, f.colour AS found_colour,
              f.found_date, f.found_location, f.description AS found_description,
              f.additional_details AS found_additional_details, f.image_path AS found_image_path,
              f.item_status AS found_item_status,
              finder.full_name AS finder_name, finder.campus_id AS finder_campus_id,
              l.item_name AS lost_item_name, l.identifying_info AS lost_identifying_info
       FROM claims c
       JOIN users claimant ON c.claimant_id = claimant.id
       JOIN found_items f ON c.found_item_id = f.id
       JOIN users finder ON f.user_id = finder.id
       LEFT JOIN lost_items l ON c.lost_item_id = l.id
       ${whereSql}
       ORDER BY CASE c.status
         WHEN 'Pending' THEN 1
         WHEN 'Approved' THEN 2
         WHEN 'Returned' THEN 3
         WHEN 'Rejected' THEN 4
         ELSE 5
       END, c.created_at DESC`,
      params
    );
    res.json({ claims: rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/claims/:id
router.patch('/claims/:id', async (req, res, next) => {
  try {
    const claimId = Number(req.params.id);
    const newStatus = sanitizeText(req.body.status, 20);
    const verificationNotes = sanitizeText(req.body.verification_notes || '', 1500);

    if (!VALID_CLAIM_STATUSES.includes(newStatus)) {
      return res.status(400).json({ error: 'Invalid claim status.' });
    }

    const { rows } = await pool.query(
      `SELECT c.*, f.item_name AS found_item_name
       FROM claims c
       JOIN found_items f ON c.found_item_id = f.id
       WHERE c.id = $1`,
      [claimId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Claim not found.' });
    }
    const claim = rows[0];

    await pool.query(
      `UPDATE claims SET status = $1, verification_notes = $2, reviewed_by = $3, reviewed_at = NOW() WHERE id = $4`,
      [newStatus, verificationNotes || null, req.user.id, claimId]
    );

    let nextFoundStatus = 'Claim Pending';
    let notifType = 'claim';
    let notifTitle = 'Claim Status Updated';
    let notifMsg = `Your claim for "${claim.found_item_name}" was updated to ${newStatus}.`;

    if (newStatus === 'Approved') {
      nextFoundStatus = 'Approved';
      notifType = 'approval';
      notifTitle = 'Ownership Claim Approved';
      notifMsg = `Your claim for "${claim.found_item_name}" has been approved! Visit the Campus Security / Student Affairs Desk with your college ID to collect it.`;
    } else if (newStatus === 'Rejected') {
      // If no other pending/approved claims exist for this found item, return it to Available
      const { rows: otherActive } = await pool.query(
        `SELECT id FROM claims WHERE found_item_id = $1 AND id != $2 AND status IN ('Pending', 'Approved')`,
        [claim.found_item_id, claimId]
      );
      nextFoundStatus = otherActive.length > 0 ? 'Claim Pending' : 'Available';
      notifType = 'rejection';
      notifTitle = 'Ownership Claim Rejected';
      notifMsg = `Your claim for "${claim.found_item_name}" could not be verified. ${verificationNotes ? `Note: ${verificationNotes}` : ''}`;
    } else if (newStatus === 'Returned') {
      nextFoundStatus = 'Returned';
      notifType = 'returned';
      notifTitle = 'Item Marked as Returned';
      notifMsg = `Your claim for "${claim.found_item_name}" is complete and the item has been marked as Returned.`;
    }

    await pool.query(`UPDATE found_items SET item_status = $1 WHERE id = $2`, [nextFoundStatus, claim.found_item_id]);
    await addItemHistory({
      itemType: 'found',
      itemId: claim.found_item_id,
      status: nextFoundStatus,
      remarks: verificationNotes || `Claim #${claimId} marked ${newStatus} by administrator.`,
      changedBy: req.user.id,
    });

    if (claim.lost_item_id) {
      const nextLostStatus =
        newStatus === 'Rejected' ? 'Available' : newStatus === 'Returned' ? 'Returned' : newStatus === 'Approved' ? 'Approved' : 'Claim Pending';
      await pool.query(`UPDATE lost_items SET item_status = $1 WHERE id = $2`, [nextLostStatus, claim.lost_item_id]);
      await addItemHistory({
        itemType: 'lost',
        itemId: claim.lost_item_id,
        status: nextLostStatus,
        remarks: verificationNotes || `Linked claim #${claimId} marked ${newStatus}.`,
        changedBy: req.user.id,
      });
    }

    if (newStatus === 'Returned') {
      await createReportEntry({
        reportType: 'recovery',
        referenceItemType: 'found',
        referenceItemId: claim.found_item_id,
        generatedBy: req.user.id,
        title: `Recovered: ${claim.found_item_name}`,
        summary: `Claim #${claimId} verified and item successfully returned to owner.`,
        status: 'resolved',
      });
    }

    await createNotification({
      userId: claim.claimant_id,
      title: notifTitle,
      message: notifMsg,
      type: notifType,
      relatedItemType: 'claim',
      relatedItemId: claimId,
    });

    await logAdminAction({
      adminId: req.user.id,
      action: `CLAIM_${newStatus.toUpperCase()}`,
      targetType: 'claim',
      targetId: claimId,
      details: `Processed claim #${claimId} for "${claim.found_item_name}" -> ${newStatus}.`,
    });

    res.json({ message: `Claim status updated to ${newStatus}.` });
  } catch (err) {
    next(err);
  }
});

// ==================== FEEDBACK MANAGEMENT ====================

// GET /api/admin/feedback
router.get('/feedback', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT f.*, u.full_name AS author_name, u.email AS author_email, u.role AS author_role, u.department AS author_department
       FROM feedback f
       JOIN users u ON f.user_id = u.id
       ORDER BY f.created_at DESC`
    );
    res.json({ feedback: rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/feedback/:id
router.patch('/feedback/:id', async (req, res, next) => {
  try {
    const feedbackId = Number(req.params.id);
    const { rows } = await pool.query('SELECT * FROM feedback WHERE id = $1', [feedbackId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Feedback entry not found.' });
    }
    const existing = rows[0];
    const isVisible = typeof req.body.is_visible === 'boolean' ? req.body.is_visible : existing.is_visible;
    const adminResponse = sanitizeText(req.body.admin_response ?? existing.admin_response ?? '', 1000);

    await pool.query(
      `UPDATE feedback SET is_visible = $1, admin_response = $2 WHERE id = $3`,
      [isVisible, adminResponse || null, feedbackId]
    );

    await logAdminAction({
      adminId: req.user.id,
      action: 'MODERATE_FEEDBACK',
      targetType: 'feedback',
      targetId: feedbackId,
      details: `Updated feedback #${feedbackId} (visible=${isVisible}).`,
    });

    res.json({ message: 'Feedback updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/feedback/:id
router.delete('/feedback/:id', async (req, res, next) => {
  try {
    const feedbackId = Number(req.params.id);
    const result = await pool.query('DELETE FROM feedback WHERE id = $1', [feedbackId]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Feedback entry not found.' });
    }
    await logAdminAction({
      adminId: req.user.id,
      action: 'DELETE_FEEDBACK',
      targetType: 'feedback',
      targetId: feedbackId,
      details: `Deleted feedback #${feedbackId}.`,
    });
    res.json({ message: 'Feedback removed.' });
  } catch (err) {
    next(err);
  }
});

// ==================== ANNOUNCEMENTS ====================

// POST /api/admin/announcements
router.post('/announcements', async (req, res, next) => {
  try {
    const title = sanitizeText(req.body.title, 180);
    const message = sanitizeText(req.body.message, 1500);
    if (!title || !message) {
      return res.status(400).json({ error: 'Announcement title and message are required.' });
    }

    const { rows: activeUsers } = await pool.query(`SELECT id FROM users WHERE status = 'active'`);
    for (const u of activeUsers) {
      await createNotification({
        userId: u.id,
        title,
        message,
        type: 'announcement',
        relatedItemType: 'announcement',
        relatedItemId: null,
      });
    }

    await logAdminAction({
      adminId: req.user.id,
      action: 'PUBLISH_ANNOUNCEMENT',
      targetType: 'notification',
      targetId: null,
      details: `Broadcasted announcement "${title}" to ${activeUsers.length} active users.`,
    });

    res.status(201).json({
      message: `Announcement sent to ${activeUsers.length} active campus users.`,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
