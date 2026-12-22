const VALID_CATEGORIES = [
  'ID Cards',
  'Mobile Phones',
  'Wallets',
  'Books',
  'Bags',
  'Keys',
  'Electronic Devices',
  'Accessories',
  'Other',
];

const VALID_ITEM_STATUSES = [
  'Reported',
  'Under Review',
  'Available',
  'Claim Pending',
  'Approved',
  'Returned',
  'Closed',
];

const VALID_CLAIM_STATUSES = ['Pending', 'Approved', 'Rejected', 'Returned'];

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidPhone(phone) {
  return typeof phone === 'string' && /^[+\d\s()-]{7,20}$/.test(phone.trim());
}

function isValidDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const d = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
}

function sanitizeText(value, maxLen = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

module.exports = {
  VALID_CATEGORIES,
  VALID_ITEM_STATUSES,
  VALID_CLAIM_STATUSES,
  isValidEmail,
  isValidPhone,
  isValidDate,
  sanitizeText,
};
