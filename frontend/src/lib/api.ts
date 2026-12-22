import { ItemCategory, ItemStatus } from '@/types';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:5000';

export const ITEM_CATEGORIES: ItemCategory[] = [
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

export const ITEM_STATUSES: ItemStatus[] = [
  'Reported',
  'Under Review',
  'Available',
  'Claim Pending',
  'Approved',
  'Returned',
  'Closed',
];

export function getImageUrl(imagePath: string | null | undefined): string | null {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return `${API_BASE_URL}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('campusfind_token');
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem('campusfind_token', token);
  } else {
    localStorage.removeItem('campusfind_token');
  }
}

interface ApiOptions extends RequestInit {
  isFormData?: boolean;
}

export async function apiFetch<T = any>(path: string, options: ApiOptions = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (!options.isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}
