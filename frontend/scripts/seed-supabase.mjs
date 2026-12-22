/**
 * Seeds Supabase Auth demo users, sample images in Supabase Storage, and sample records.
 *
 * Usage:
 *   cd frontend
 *   npm run seed
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in frontend/.env.local
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '..');
const sampleUploadsDir = path.resolve(frontendDir, '../database/sample-uploads');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(frontendDir, '.env.local'));
loadEnvFile(path.join(frontendDir, '.env'));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucketName = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'campusfind-uploads';

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in frontend/.env.local'
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_USERS = [
  {
    key: 'admin',
    full_name: 'Dr. Meera Nair',
    email: 'admin@campusfind.edu',
    password: 'Admin@123',
    campus_id: 'ADM-001',
    department: 'Student Affairs & Security',
    phone: '+91 98450 10001',
    role: 'admin',
  },
  {
    key: 'aarav',
    full_name: 'Aarav Sharma',
    email: 'aarav.sharma@college.edu',
    password: 'Student@123',
    campus_id: 'BCA2024-014',
    department: 'Computer Applications (BCA)',
    phone: '+91 98450 20014',
    role: 'student',
  },
  {
    key: 'priya',
    full_name: 'Priya Menon',
    email: 'priya.menon@college.edu',
    password: 'Student@123',
    campus_id: 'BCA2024-029',
    department: 'Computer Applications (BCA)',
    phone: '+91 98450 20029',
    role: 'student',
  },
  {
    key: 'rohan',
    full_name: 'Rohan Verma',
    email: 'rohan.verma@college.edu',
    password: 'Student@123',
    campus_id: 'BBA2023-042',
    department: 'Business Administration',
    phone: '+91 98450 20042',
    role: 'student',
  },
  {
    key: 'kavitha',
    full_name: 'Prof. Kavitha Rao',
    email: 'kavitha.rao@college.edu',
    password: 'Staff@123',
    campus_id: 'STF-CS-108',
    department: 'Computer Science Department',
    phone: '+91 98450 30108',
    role: 'staff',
  },
  {
    key: 'suresh',
    full_name: 'Suresh Pillai',
    email: 'suresh.pillai@college.edu',
    password: 'Staff@123',
    campus_id: 'STF-LIB-012',
    department: 'Central Library',
    phone: '+91 98450 30012',
    role: 'staff',
  },
];

async function ensureStorageAndUploadSamples() {
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    throw new Error(`Unable to list storage buckets: ${listError.message}`);
  }
  const exists = (buckets || []).some((b) => b.name === bucketName);
  if (!exists) {
    const { error: createError } = await supabase.storage.createBucket(bucketName, {
      public: true,
    });
    if (createError) {
      throw new Error(`Unable to create bucket "${bucketName}": ${createError.message}`);
    }
    console.log(`Created public Supabase Storage bucket: ${bucketName}`);
  }

  const imageMap = {};
  if (!fs.existsSync(sampleUploadsDir)) {
    console.log('No database/sample-uploads directory found; skipping sample image uploads.');
    return imageMap;
  }

  const files = fs.readdirSync(sampleUploadsDir).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));
  for (const filename of files) {
    const filePath = path.join(sampleUploadsDir, filename);
    const buffer = fs.readFileSync(filePath);
    const ext = path.extname(filename).toLowerCase();
    const contentType =
      ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/png';

    const objectPath = `samples/${filename}`;
    const { error: uploadErr } = await supabase.storage
      .from(bucketName)
      .upload(objectPath, buffer, { contentType, upsert: true });

    if (uploadErr) {
      throw new Error(`Failed uploading ${filename}: ${uploadErr.message}`);
    }

    const { data } = supabase.storage.from(bucketName).getPublicUrl(objectPath);
    imageMap[filename] = data.publicUrl;
    console.log(`Uploaded ${filename} -> ${data.publicUrl}`);
  }

  return imageMap;
}

async function ensureDemoUsers() {
  const { data: existingList, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) {
    throw new Error(`Failed listing Auth users: ${listErr.message}`);
  }

  const existingByEmail = new Map(
    (existingList?.users || []).map((u) => [String(u.email || '').toLowerCase(), u])
  );

  const userIds = {};

  for (const u of DEMO_USERS) {
    let authUser = existingByEmail.get(u.email.toLowerCase());
    if (!authUser) {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
        user_metadata: {
          full_name: u.full_name,
          campus_id: u.campus_id,
          department: u.department,
          phone: u.phone,
          role: u.role === 'staff' ? 'staff' : 'student',
        },
      });
      if (createErr) {
        throw new Error(`Failed creating auth user ${u.email}: ${createErr.message}`);
      }
      authUser = created.user;
      console.log(`Created Supabase Auth user: ${u.email}`);
    } else {
      console.log(`Found existing Supabase Auth user: ${u.email}`);
    }

    // Ensure profile has exact role, status, and campus metadata (including admin promotion)
    const { error: profErr } = await supabase.from('profiles').upsert(
      {
        id: authUser.id,
        full_name: u.full_name,
        email: u.email,
        campus_id: u.campus_id,
        department: u.department,
        phone: u.phone,
        role: u.role,
        status: 'active',
      },
      { onConflict: 'id' }
    );
    if (profErr) {
      throw new Error(`Failed upserting profile for ${u.email}: ${profErr.message}`);
    }

    userIds[u.key] = authUser.id;
  }

  return userIds;
}

async function seedSampleRecords(userIds, imageMap) {
  const { count: existingLostCount, error: countErr } = await supabase
    .from('lost_items')
    .select('*', { count: 'exact', head: true });

  if (countErr) {
    throw new Error(`Failed checking lost_items: ${countErr.message}`);
  }

  if ((existingLostCount || 0) > 0) {
    console.log('Sample items already exist in database. Skipping duplicate row insertion.');
    return;
  }

  const lostPayload = [
    {
      user_id: userIds.aarav,
      item_name: 'Black Leather Wallet',
      category: 'Wallets',
      description: 'Bifold leather wallet lost after afternoon reading session near the library entrance.',
      colour: 'Black',
      lost_date: '2026-12-16',
      lost_location: 'College Library - Ground Floor',
      image_path: imageMap['sample-wallet.png'] || null,
      identifying_info: 'Contains a metro pass and a small blue sticker inside the coin flap.',
      approval_status: 'approved',
      item_status: 'Available',
      admin_remarks: 'Approved for portal listing.',
    },
    {
      user_id: userIds.priya,
      item_name: 'Samsung Galaxy S23 Phone',
      category: 'Mobile Phones',
      description: 'Smartphone in a clear silicone case with a cracked corner screen protector.',
      colour: 'Phantom Black',
      lost_date: '2026-12-14',
      lost_location: 'Main Canteen - Outdoor Seating',
      image_path: imageMap['sample-phone.png'] || null,
      identifying_info: 'Lock screen wallpaper shows mountains; IMEI ends in 4829.',
      approval_status: 'approved',
      item_status: 'Claim Pending',
      admin_remarks: 'Verified and listed.',
    },
    {
      user_id: userIds.rohan,
      item_name: 'Blue HP Laptop Backpack',
      category: 'Bags',
      description: 'Medium-sized navy blue backpack containing spiral notebooks and a USB-C charger.',
      colour: 'Navy Blue',
      lost_date: '2026-12-12',
      lost_location: 'Academic Block B - Room 204',
      image_path: imageMap['sample-bag.png'] || null,
      identifying_info: 'Silver keychain attached to the front zipper.',
      approval_status: 'approved',
      item_status: 'Available',
      admin_remarks: 'Approved by campus admin.',
    },
    {
      user_id: userIds.aarav,
      item_name: 'Scientific Calculator fx-991ES',
      category: 'Electronic Devices',
      description: 'Casio scientific calculator used during mathematics lab exam.',
      colour: 'Grey',
      lost_date: '2026-11-28',
      lost_location: 'Computer Lab 2 - Block A',
      image_path: imageMap['sample-calculator.png'] || null,
      identifying_info: 'Initials A.S. written lightly on the back cover.',
      approval_status: 'approved',
      item_status: 'Returned',
      admin_remarks: 'Matched and returned to owner.',
    },
    {
      user_id: userIds.priya,
      item_name: 'College Student ID Card',
      category: 'ID Cards',
      description: 'Official college ID card with blue lanyard dropped near parking gate.',
      colour: 'White & Blue',
      lost_date: '2026-12-18',
      lost_location: 'Main Campus Gate Parking',
      image_path: imageMap['sample-idcard.png'] || null,
      identifying_info: 'Card number BCA2024-029 with blue department ribbon.',
      approval_status: 'pending',
      item_status: 'Under Review',
      admin_remarks: null,
    },
    {
      user_id: userIds.kavitha,
      item_name: 'Data Structures Textbook',
      category: 'Books',
      description: 'Hardcover Data Structures & Algorithms textbook with yellow sticky notes.',
      colour: 'Blue',
      lost_date: '2026-10-22',
      lost_location: 'Seminar Hall 1',
      image_path: imageMap['sample-book.png'] || null,
      identifying_info: 'Faculty stamp on page 3.',
      approval_status: 'approved',
      item_status: 'Available',
      admin_remarks: 'Approved for staff listing.',
    },
  ];

  const { data: lostRows, error: lostErr } = await supabase
    .from('lost_items')
    .insert(lostPayload)
    .select('id, item_name');
  if (lostErr) throw new Error(`Failed inserting lost_items: ${lostErr.message}`);

  const foundPayload = [
    {
      user_id: userIds.suresh,
      item_name: 'Black Bifold Wallet',
      category: 'Wallets',
      description: 'Found a black leather wallet on the reading table near the College Library reference desk.',
      colour: 'Black',
      found_date: '2026-12-16',
      found_location: 'College Library - Reading Room',
      image_path: imageMap['sample-wallet.png'] || null,
      additional_details: 'Kept safely at the Central Library Lost & Found locker.',
      approval_status: 'approved',
      item_status: 'Available',
      admin_remarks: 'Approved and ready for rightful owner claim.',
    },
    {
      user_id: userIds.kavitha,
      item_name: 'Black Samsung Smartphone',
      category: 'Mobile Phones',
      description: 'Found a black smartphone with transparent case left on a bench outside the Main Canteen.',
      colour: 'Black',
      found_date: '2026-12-14',
      found_location: 'Main Canteen Courtyard',
      image_path: imageMap['sample-phone.png'] || null,
      additional_details: 'Battery at 30%; screen protector slightly chipped on top right.',
      approval_status: 'approved',
      item_status: 'Claim Pending',
      admin_remarks: 'Claim submitted and under verification.',
    },
    {
      user_id: userIds.priya,
      item_name: 'Silver Bike Key with Tag',
      category: 'Keys',
      description: 'Set of two keys with a red plastic tag found on the footpath near Sports Complex.',
      colour: 'Silver',
      found_date: '2026-12-15',
      found_location: 'Sports Complex Pathway',
      image_path: imageMap['sample-keys.png'] || null,
      additional_details: 'Submitted to the campus security office.',
      approval_status: 'approved',
      item_status: 'Available',
      admin_remarks: 'Approved by admin.',
    },
    {
      user_id: userIds.suresh,
      item_name: 'Casio Scientific Calculator',
      category: 'Electronic Devices',
      description: 'Grey Casio calculator found under workstation #14 in Computer Lab 2.',
      colour: 'Grey',
      found_date: '2026-11-28',
      found_location: 'Computer Lab 2 - Block A',
      image_path: imageMap['sample-calculator.png'] || null,
      additional_details: 'Returned to student after verification.',
      approval_status: 'approved',
      item_status: 'Returned',
      admin_remarks: 'Successfully handed over.',
    },
    {
      user_id: userIds.rohan,
      item_name: 'Wireless Earbuds Charging Case',
      category: 'Accessories',
      description: 'White wireless earbuds charging case found in Auditorium row C.',
      colour: 'White',
      found_date: '2026-12-17',
      found_location: 'College Auditorium',
      image_path: imageMap['sample-earbuds.png'] || null,
      additional_details: 'Has a tiny scratch near the hinge.',
      approval_status: 'approved',
      item_status: 'Available',
      admin_remarks: 'Approved for portal.',
    },
    {
      user_id: userIds.kavitha,
      item_name: 'Stainless Steel Water Bottle',
      category: 'Other',
      description: 'Matte blue insulated water bottle left after morning lecture.',
      colour: 'Blue',
      found_date: '2026-12-19',
      found_location: 'Block C - Lecture Hall 302',
      image_path: imageMap['sample-bottle.png'] || null,
      additional_details: 'Waiting for admin review.',
      approval_status: 'pending',
      item_status: 'Under Review',
      admin_remarks: null,
    },
  ];

  const { data: foundRows, error: foundErr } = await supabase
    .from('found_items')
    .insert(foundPayload)
    .select('id, item_name');
  if (foundErr) throw new Error(`Failed inserting found_items: ${foundErr.message}`);

  const lostIds = lostRows.map((r) => r.id);
  const foundIds = foundRows.map((r) => r.id);

  const { data: claimRows, error: claimErr } = await supabase
    .from('claims')
    .insert([
      {
        found_item_id: foundIds[3],
        lost_item_id: lostIds[3],
        claimant_id: userIds.aarav,
        identifying_details: 'Initials A.S. scratched lightly on the back battery cover of the Casio fx-991ES.',
        proof_description: 'Provided student ID card and lab seat number 14.',
        proof_image_path: null,
        status: 'Returned',
        verification_notes: 'Owner verified initials and lab attendance record. Item handed over.',
        reviewed_by: userIds.admin,
        reviewed_at: '2026-11-29T10:30:00Z',
      },
      {
        found_item_id: foundIds[1],
        lost_item_id: lostIds[1],
        claimant_id: userIds.priya,
        identifying_details: 'Clear case with chipped top-right screen protector and mountain wallpaper; IMEI ends in 4829.',
        proof_description: 'Can unlock the phone PIN in front of the administrator and show original box receipt.',
        proof_image_path: null,
        status: 'Pending',
      },
    ])
    .select('id');
  if (claimErr) throw new Error(`Failed inserting claims: ${claimErr.message}`);

  const { error: notifErr } = await supabase.from('notifications').insert([
    {
      user_id: userIds.aarav,
      title: 'Possible Match Found!',
      message: 'A found item "Black Bifold Wallet" near College Library matches your lost report "Black Leather Wallet".',
      type: 'match',
      related_item_type: 'found',
      related_item_id: foundIds[0],
      is_read: false,
    },
    {
      user_id: userIds.aarav,
      title: 'Item Successfully Returned',
      message: 'Your claim for "Casio Scientific Calculator" was approved and marked as Returned.',
      type: 'returned',
      related_item_type: 'claim',
      related_item_id: claimRows[0].id,
      is_read: true,
    },
    {
      user_id: userIds.priya,
      title: 'Claim Request Submitted',
      message: 'Your claim for "Black Samsung Smartphone" is pending administrator verification.',
      type: 'claim',
      related_item_type: 'claim',
      related_item_id: claimRows[1].id,
      is_read: false,
    },
    {
      user_id: userIds.priya,
      title: 'Possible Match Found!',
      message: 'A found item "Black Samsung Smartphone" at Main Canteen Courtyard matches your lost report.',
      type: 'match',
      related_item_type: 'found',
      related_item_id: foundIds[1],
      is_read: false,
    },
    {
      user_id: userIds.aarav,
      title: 'Campus Security Notice',
      message: 'Please visit the Student Affairs Desk (Room 102) between 10 AM and 4 PM for verified item pickups.',
      type: 'announcement',
      related_item_type: 'announcement',
      related_item_id: null,
      is_read: false,
    },
    {
      user_id: userIds.priya,
      title: 'Campus Security Notice',
      message: 'Please visit the Student Affairs Desk (Room 102) between 10 AM and 4 PM for verified item pickups.',
      type: 'announcement',
      related_item_type: 'announcement',
      related_item_id: null,
      is_read: false,
    },
  ]);
  if (notifErr) throw new Error(`Failed inserting notifications: ${notifErr.message}`);

  const { error: fbErr } = await supabase.from('feedback').insert([
    {
      user_id: userIds.aarav,
      rating: 5,
      category: 'Recovery Experience',
      comment: 'Recovered my scientific calculator the very next day! The rule-based matching alert saved me hours of searching across labs.',
      is_visible: true,
      admin_response: 'Glad CampusFind helped you recover your calculator quickly!',
    },
    {
      user_id: userIds.priya,
      rating: 4,
      category: 'User Interface',
      comment: 'Very clean interface and easy to upload photos from my phone. Looking forward to verification of my phone claim.',
      is_visible: true,
      admin_response: 'Thank you for the feedback! Your claim is in review.',
    },
    {
      user_id: userIds.kavitha,
      rating: 5,
      category: 'Staff Workflow',
      comment: 'As faculty, reporting items left behind in lecture halls is quick and transparent now.',
      is_visible: true,
      admin_response: null,
    },
  ]);
  if (fbErr) throw new Error(`Failed inserting feedback: ${fbErr.message}`);

  const { error: histErr } = await supabase.from('item_history').insert([
    { item_type: 'lost', item_id: lostIds[0], status: 'Reported', remarks: 'Lost item reported by student.', changed_by: userIds.aarav },
    { item_type: 'lost', item_id: lostIds[0], status: 'Available', remarks: 'Approved by administrator and listed on portal.', changed_by: userIds.admin },
    { item_type: 'found', item_id: foundIds[0], status: 'Reported', remarks: 'Found item submitted by library staff.', changed_by: userIds.suresh },
    { item_type: 'found', item_id: foundIds[0], status: 'Available', remarks: 'Approved by administrator and open for claims.', changed_by: userIds.admin },
    { item_type: 'lost', item_id: lostIds[1], status: 'Reported', remarks: 'Lost item reported by student.', changed_by: userIds.priya },
    { item_type: 'lost', item_id: lostIds[1], status: 'Claim Pending', remarks: 'Ownership claim submitted for matching found item.', changed_by: userIds.priya },
    { item_type: 'found', item_id: foundIds[1], status: 'Reported', remarks: 'Found item submitted by faculty.', changed_by: userIds.kavitha },
    { item_type: 'found', item_id: foundIds[1], status: 'Claim Pending', remarks: 'Claim received from student.', changed_by: userIds.priya },
    { item_type: 'lost', item_id: lostIds[3], status: 'Reported', remarks: 'Lost calculator reported.', changed_by: userIds.aarav },
    { item_type: 'lost', item_id: lostIds[3], status: 'Returned', remarks: 'Matched, verified, and returned to owner.', changed_by: userIds.admin },
    { item_type: 'found', item_id: foundIds[3], status: 'Reported', remarks: 'Found calculator reported by library staff.', changed_by: userIds.suresh },
    { item_type: 'found', item_id: foundIds[3], status: 'Returned', remarks: 'Handed over after verification.', changed_by: userIds.admin },
  ]);
  if (histErr) throw new Error(`Failed inserting item_history: ${histErr.message}`);

  const { error: repErr } = await supabase.from('reports').insert([
    {
      report_type: 'lost',
      reference_item_type: 'lost',
      reference_item_id: lostIds[0],
      generated_by: userIds.aarav,
      title: 'Lost: Black Leather Wallet',
      summary: 'Reported lost at College Library - Ground Floor on 2026-12-16.',
      status: 'open',
    },
    {
      report_type: 'found',
      reference_item_type: 'found',
      reference_item_id: foundIds[0],
      generated_by: userIds.suresh,
      title: 'Found: Black Bifold Wallet',
      summary: 'Reported found at College Library - Reading Room on 2026-12-16.',
      status: 'open',
    },
    {
      report_type: 'recovery',
      reference_item_type: 'found',
      reference_item_id: foundIds[3],
      generated_by: userIds.admin,
      title: 'Recovered: Casio Scientific Calculator',
      summary: `Claim #${claimRows[0].id} verified and item returned to Aarav Sharma.`,
      status: 'resolved',
    },
    {
      report_type: 'monthly_summary',
      reference_item_type: null,
      reference_item_id: null,
      generated_by: userIds.admin,
      title: 'December 2026 Campus Recovery Summary',
      summary: 'Active lost/found listings and pending verification claims tracked for December 2026.',
      status: 'open',
    },
  ]);
  if (repErr) throw new Error(`Failed inserting reports: ${repErr.message}`);

  const { error: logErr } = await supabase.from('admin_logs').insert([
    {
      admin_id: userIds.admin,
      action: 'APPROVE_CLAIM_AND_RETURN',
      target_type: 'claim',
      target_id: claimRows[0].id,
      details: 'Verified ownership for Casio Scientific Calculator and marked as Returned.',
    },
    {
      admin_id: userIds.admin,
      action: 'APPROVE_FOUND_ITEM',
      target_type: 'found_item',
      target_id: foundIds[0],
      details: 'Approved found item Black Bifold Wallet for public listing.',
    },
    {
      admin_id: userIds.admin,
      action: 'PUBLISH_ANNOUNCEMENT',
      target_type: 'notification',
      target_id: null,
      details: 'Published pickup desk hours announcement to all active users.',
    },
  ]);
  if (logErr) throw new Error(`Failed inserting admin_logs: ${logErr.message}`);

  console.log('Seeded all sample items, claims, notifications, feedback, history, reports, and logs.');
}

async function main() {
  console.log('Starting CampusFind Supabase seed...');
  const imageMap = await ensureStorageAndUploadSamples();
  const userIds = await ensureDemoUsers();
  await seedSampleRecords(userIds, imageMap);
  console.log('Supabase seed completed successfully.');
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
