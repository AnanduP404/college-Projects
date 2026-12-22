const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const pool = require('../src/config/db');
const { deleteImageFromSupabase } = require('../src/config/storage');

let server;
let baseUrl;

async function req(reqPath, options = {}) {
  const res = await fetch(`${baseUrl}${reqPath}`, options);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  await pool.query('SELECT 1');

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('1. Testing health & public endpoints...');
    const health = await req('/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.status, 'ok');

    const recent = await req('/api/items/recent');
    assert.strictEqual(recent.status, 200);
    assert.ok(Array.isArray(recent.data.lost_items));
    assert.ok(Array.isArray(recent.data.found_items));

    const publicStats = await req('/api/analytics/public');
    assert.strictEqual(publicStats.status, 200);
    assert.ok(typeof publicStats.data.total_found === 'number');

    console.log('2. Testing registration, duplicate email check & login...');
    const testEmail = `test.student.${Date.now()}@college.edu`;
    const reg = await req('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Test Student',
        email: testEmail,
        campus_id: 'BCA2026-999',
        department: 'Computer Applications (BCA)',
        phone: '+91 98450 99999',
        role: 'student',
        password: 'TestUser@123',
        confirm_password: 'TestUser@123',
      }),
    });
    assert.strictEqual(reg.status, 201);
    assert.ok(reg.data.token);
    const studentToken = reg.data.token;
    const studentId = reg.data.user.id;

    const dupReg = await req('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Duplicate',
        email: testEmail,
        campus_id: 'BCA2026-999',
        department: 'BCA',
        phone: '+91 98450 99999',
        password: 'TestUser@123',
        confirm_password: 'TestUser@123',
      }),
    });
    assert.strictEqual(dupReg.status, 409);

    console.log('3. Testing RBAC (student blocked from admin routes) & admin login...');
    const blockedAdmin = await req('/api/admin/overview', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(blockedAdmin.status, 403);

    const adminPortalBlocked = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'TestUser@123',
        portal: 'admin',
      }),
    });
    assert.strictEqual(adminPortalBlocked.status, 403);

    const adminLogin = await req('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@campusfind.edu',
        password: 'Admin@123',
        portal: 'admin',
      }),
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    console.log('4. Testing lost item reporting, search, & rule-based matching...');
    const lostRes = await req('/api/items/lost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        item_name: 'Black Leather Wallet',
        category: 'Wallets',
        colour: 'Black',
        lost_date: '2026-12-16',
        lost_location: 'College Library',
        description: 'Lost a black wallet near the college library desk.',
        identifying_info: 'Blue sticker inside coin pocket',
      }),
    });
    assert.strictEqual(lostRes.status, 201);
    assert.ok(lostRes.data.matches_found >= 1, 'Expected rule-based match against found wallet');
    const newLostId = lostRes.data.id;

    const searchRes = await req('/api/items/search?type=found&q=Wallet&category=Wallets');
    assert.strictEqual(searchRes.status, 200);
    assert.ok(searchRes.data.items.length >= 1);

    const matchesRes = await req('/api/items/matches/my', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(matchesRes.status, 200);
    assert.ok(matchesRes.data.match_groups[0].matches.length >= 1);

    console.log('5. Testing found item report, admin approval, claim & verification...');
    const foundRes = await req('/api/items/found', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        item_name: 'Test Blue USB Drive',
        category: 'Electronic Devices',
        colour: 'Blue',
        found_date: '2026-12-20',
        found_location: 'Computer Lab 1',
        description: '64GB blue USB flash drive found near PC 5.',
        additional_details: 'Kept at Admin Desk',
      }),
    });
    assert.strictEqual(foundRes.status, 201);
    const newFoundId = foundRes.data.id;

    const approveFound = await req(`/api/admin/found-items/${newFoundId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ approval_status: 'approved', admin_remarks: 'Verified by test' }),
    });
    assert.strictEqual(approveFound.status, 200);

    const claimRes = await req('/api/claims', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({
        found_item_id: newFoundId,
        identifying_details: 'Contains BCA project folder on root directory.',
        proof_description: 'Can list exact file names inside the drive.',
      }),
    });
    assert.strictEqual(claimRes.status, 201);
    const claimId = claimRes.data.claim_id;

    const returnClaim = await req(`/api/admin/claims/${claimId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'Returned', verification_notes: 'Verified file list.' }),
    });
    assert.strictEqual(returnClaim.status, 200);

    console.log('6. Testing notifications, feedback, and analytics...');
    const notifs = await req('/api/notifications', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(notifs.status, 200);
    assert.ok(notifs.data.notifications.length >= 2);

    const fb = await req('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ rating: 5, category: 'General', comment: 'Great lost & found system!' }),
    });
    assert.strictEqual(fb.status, 201);

    const analytics = await req('/api/analytics/dashboard');
    assert.strictEqual(analytics.status, 200);
    assert.ok(Array.isArray(analytics.data.lost_by_category));

    console.log('7. Testing Supabase Storage image upload, edit/delete restrictions & forgot password...');
    const sampleImgPath = path.resolve(__dirname, '../uploads/sample-wallet.png');
    const imgBuf = fs.readFileSync(sampleImgPath);
    const fd = new FormData();
    fd.append('item_name', 'Uploaded Test Bag');
    fd.append('category', 'Bags');
    fd.append('colour', 'Blue');
    fd.append('lost_date', '2026-12-20');
    fd.append('lost_location', 'Block A');
    fd.append('description', 'Testing multipart Supabase Storage image upload.');
    fd.append('image', new Blob([imgBuf], { type: 'image/png' }), 'test-bag.png');

    const uploadRes = await req('/api/items/lost', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: fd,
    });
    assert.strictEqual(uploadRes.status, 201);
    const uploadedLostId = uploadRes.data.id;

    // Verify uploaded file public URL is stored and accessible over HTTPS
    const detailRes = await req(`/api/items/lost/${uploadedLostId}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(detailRes.status, 200);
    const uploadedUrl = detailRes.data.item.image_path;
    assert.ok(uploadedUrl && uploadedUrl.startsWith('https://'), 'Expected Supabase Storage public URL');
    const storageCheck = await fetch(uploadedUrl);
    assert.strictEqual(storageCheck.status, 200);

    // Verify owner can edit & delete while Under Review
    const editRes = await req(`/api/items/lost/${uploadedLostId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ item_name: 'Updated Test Bag' }),
    });
    assert.strictEqual(editRes.status, 200);

    const delRes = await req(`/api/items/lost/${uploadedLostId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(delRes.status, 200);
    await deleteImageFromSupabase(uploadedUrl);

    // Verify forgot & reset password flow
    const forgotRes = await req('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail }),
    });
    assert.strictEqual(forgotRes.status, 200);
    assert.ok(forgotRes.data.demo_reset_code);

    const resetRes = await req('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        reset_code: forgotRes.data.demo_reset_code,
        new_password: 'NewPassword@456',
      }),
    });
    assert.strictEqual(resetRes.status, 200);

    // Cleanup test records so sample DB stays clean
    await pool.query('DELETE FROM found_items WHERE id = $1', [newFoundId]);
    await pool.query('DELETE FROM lost_items WHERE id = $1', [newLostId]);
    await pool.query('DELETE FROM users WHERE id = $1', [studentId]);

    console.log('ALL CAMPUSFIND API TESTS PASSED!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
