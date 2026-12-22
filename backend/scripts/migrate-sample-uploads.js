/**
 * One-time helper script to upload the sample PNGs from backend/uploads/
 * into Supabase Storage and update sample rows in lost_items & found_items
 * to use the Supabase public URLs.
 *
 * Usage: npm run seed:storage
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');
const { getSupabaseClient, getBucketName } = require('../src/config/storage');

async function main() {
  const supabase = getSupabaseClient();
  const bucket = getBucketName();
  const uploadsDir = path.resolve(__dirname, '../uploads');

  if (!fs.existsSync(uploadsDir)) {
    console.log('No local uploads directory found. Skipping.');
    return;
  }

  // Ensure the public bucket exists
  const { data: buckets, error: listError } = await supabase.storage.listBuckets();
  if (listError) {
    throw new Error(`Unable to list Supabase buckets: ${listError.message}`);
  }
  const exists = (buckets || []).some((b) => b.name === bucket);
  if (!exists) {
    const { error: createErr } = await supabase.storage.createBucket(bucket, { public: true });
    if (createErr) {
      throw new Error(`Unable to create bucket "${bucket}": ${createErr.message}`);
    }
    console.log(`Created public Supabase Storage bucket: ${bucket}`);
  }

  const files = fs.readdirSync(uploadsDir).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));

  for (const filename of files) {
    const filePath = path.join(uploadsDir, filename);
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
      .from(bucket)
      .upload(objectPath, buffer, { contentType, upsert: true });

    if (uploadErr) {
      throw new Error(`Failed uploading ${filename}: ${uploadErr.message}`);
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
    const publicUrl = data.publicUrl;
    const legacyPath = `/uploads/${filename}`;

    await pool.query('UPDATE lost_items SET image_path = $1 WHERE image_path = $2', [publicUrl, legacyPath]);
    await pool.query('UPDATE found_items SET image_path = $1 WHERE image_path = $2', [publicUrl, legacyPath]);
    console.log(`Migrated ${legacyPath} -> ${publicUrl}`);
  }

  console.log('Sample image migration to Supabase Storage complete.');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
