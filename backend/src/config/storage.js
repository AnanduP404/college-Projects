const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const DEFAULT_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'campusfind-uploads';

let cachedClient = null;

function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    const err = new Error(
      'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
    );
    err.statusCode = 500;
    throw err;
  }

  if (!cachedClient) {
    cachedClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

function getBucketName() {
  return process.env.SUPABASE_STORAGE_BUCKET || DEFAULT_BUCKET;
}

/**
 * Uploads a Multer memory-buffer file to Supabase Storage and returns its public URL.
 */
async function uploadImageToSupabase(file, folder = 'items') {
  if (!file) return null;

  const supabase = getSupabaseClient();
  const bucket = getBucketName();

  const ext = path.extname(file.originalname).toLowerCase() || '.png';
  const safeBase = path
    .basename(file.originalname, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  const objectPath = `${folder}/${safeBase || 'image'}-${uniqueSuffix}${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(objectPath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (uploadError) {
    const err = new Error(`Failed to upload image to Supabase Storage: ${uploadError.message}`);
    err.statusCode = 500;
    throw err;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}

/**
 * Extracts the object path within our Supabase Storage bucket from a public URL.
 */
function extractObjectPath(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') return null;
  const bucket = getBucketName();
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

/**
 * Best-effort deletion of an image from Supabase Storage when an item is updated or deleted.
 */
async function deleteImageFromSupabase(imageUrl) {
  const objectPath = extractObjectPath(imageUrl);
  if (!objectPath) return;

  try {
    const supabase = getSupabaseClient();
    const bucket = getBucketName();
    await supabase.storage.from(bucket).remove([objectPath]);
  } catch (err) {
    console.warn('[Supabase Storage] Cleanup warning:', err.message);
  }
}

module.exports = {
  getSupabaseClient,
  getBucketName,
  uploadImageToSupabase,
  deleteImageFromSupabase,
  extractObjectPath,
};
