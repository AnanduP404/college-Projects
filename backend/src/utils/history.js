const pool = require('../config/db');

async function addItemHistory({ itemType, itemId, status, remarks, changedBy }) {
  await pool.query(
    `INSERT INTO item_history (item_type, item_id, status, remarks, changed_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [itemType, itemId, status, remarks || null, changedBy || null]
  );
}

async function createNotification({ userId, title, message, type = 'system', relatedItemType = null, relatedItemId = null }) {
  await pool.query(
    `INSERT INTO notifications (user_id, title, message, type, related_item_type, related_item_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, title, message, type, relatedItemType, relatedItemId]
  );
}

async function createReportEntry({ reportType, referenceItemType = null, referenceItemId = null, generatedBy = null, title, summary, status = 'open' }) {
  await pool.query(
    `INSERT INTO reports (report_type, reference_item_type, reference_item_id, generated_by, title, summary, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [reportType, referenceItemType, referenceItemId, generatedBy, title, summary, status]
  );
}

async function logAdminAction({ adminId, action, targetType, targetId = null, details = null }) {
  await pool.query(
    `INSERT INTO admin_logs (admin_id, action, target_type, target_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [adminId, action, targetType, targetId, details]
  );
}

module.exports = {
  addItemHistory,
  createNotification,
  createReportEntry,
  logAdminAction,
};
