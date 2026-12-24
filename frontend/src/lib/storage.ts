import { getSupabase } from './supabase';

const DEFAULT_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'campusfind-uploads';
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export function getBucketName(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || DEFAULT_BUCKET;
}

export function getImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  if (url && !imagePath.startsWith('/uploads/')) {
    return `${url}/storage/v1/object/public/${getBucketName()}/${imagePath.replace(/^\//, '')}`;
  }
  return imagePath;
}

export async function uploadImageToSupabase(
  file: File,
  folder: 'lost' | 'found' | 'claims' = 'lost'
): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Only JPG, PNG, WEBP, and GIF images are allowed.');
  }
  if (file.size <= 0) {
    throw new Error('Selected image file is empty.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Image size must not exceed 5 MB.');
  }

  const supabase = getSupabase();
  const bucket = getBucketName();

  const lastDot = file.name.lastIndexOf('.');
  const ext = lastDot !== -1 ? file.name.slice(lastDot).toLowerCase() : '.png';
  const base = (lastDot !== -1 ? file.name.slice(0, lastDot) : file.name)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  const objectPath = `${folder}/${base || 'image'}-${uniqueSuffix}${ext}`;

  const { error } = await supabase.storage.from(bucket).upload(objectPath, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(`Failed to upload image to Supabase Storage: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}

export function extractObjectPath(publicUrl: string | null | undefined): string | null {
  if (!publicUrl || typeof publicUrl !== 'string') return null;
  const bucket = getBucketName();
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

export async function deleteImageFromSupabase(imageUrl: string | null | undefined): Promise<void> {
  const objectPath = extractObjectPath(imageUrl);
  if (!objectPath) return;

  try {
    const supabase = getSupabase();
    await supabase.storage.from(getBucketName()).remove([objectPath]);
  } catch {
    // Best-effort cleanup
  }
}
