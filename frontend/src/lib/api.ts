import {
  AdminOverview,
  AnalyticsData,
  ApprovalStatus,
  Claim,
  ClaimStatus,
  FeedbackEntry,
  ItemCategory,
  ItemHistoryEntry,
  ItemStatus,
  NotificationItem,
  PortalItem,
  PublicStats,
  User,
  UserRole,
} from '@/types';
import { getSupabase } from './supabase';
import { deleteImageFromSupabase, getImageUrl, uploadImageToSupabase } from './storage';
import { findMatchesForFoundItem, findMatchesForLostItem } from './matching';

export { getImageUrl };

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

function sanitizeFilterToken(val: string): string {
  return val.replace(/[,()]/g, ' ').trim();
}

// ==================== PUBLIC & ANALYTICS ====================

export async function fetchRecentItems(): Promise<{
  lost_items: PortalItem[];
  found_items: PortalItem[];
}> {
  const supabase = getSupabase();
  const [lostRes, foundRes] = await Promise.all([
    supabase
      .from('public_lost_items')
      .select('*')
      .eq('approval_status', 'approved')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('public_found_items')
      .select('*')
      .eq('approval_status', 'approved')
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  if (lostRes.error) throw new Error(lostRes.error.message);
  if (foundRes.error) throw new Error(foundRes.error.message);

  return {
    lost_items: (lostRes.data || []) as PortalItem[],
    found_items: (foundRes.data || []) as PortalItem[],
  };
}

export async function fetchPublicStats(): Promise<PublicStats> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc('get_public_stats');
  if (error) throw new Error(error.message);
  return data as PublicStats;
}

export async function fetchDashboardAnalytics(): Promise<AnalyticsData> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc('get_dashboard_analytics');
  if (error) throw new Error(error.message);
  return data as AnalyticsData;
}

// ==================== ITEMS SEARCH, DETAILS & MATCHING ====================

export interface SearchFilters {
  type?: string;
  q?: string;
  category?: string;
  colour?: string;
  location?: string;
  date?: string;
  status?: string;
  sort?: string;
}

export async function searchPortalItems(filters: SearchFilters): Promise<PortalItem[]> {
  const supabase = getSupabase();
  const type = filters.type === 'lost' || filters.type === 'found' ? filters.type : 'all';
  const q = sanitizeFilterToken(filters.q || '');
  const category = (filters.category || '').trim();
  const colour = (filters.colour || '').trim();
  const location = (filters.location || '').trim();
  const date = (filters.date || '').trim();
  const status = (filters.status || '').trim();
  const ascending = filters.sort === 'oldest';

  const results: PortalItem[] = [];

  if (type === 'all' || type === 'lost') {
    let query = supabase.from('public_lost_items').select('*');
    if (q) {
      query = query.or(`item_name.ilike.%${q}%,description.ilike.%${q}%`);
    }
    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (colour) {
      query = query.ilike('colour', `%${colour}%`);
    }
    if (location) {
      query = query.ilike('location', `%${location}%`);
    }
    if (date) {
      query = query.eq('date', date);
    }
    if (status && status !== 'All') {
      query = query.eq('item_status', status);
    }
    query = query
      .order('date', { ascending })
      .order('created_at', { ascending });

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    results.push(...((data || []) as PortalItem[]));
  }

  if (type === 'all' || type === 'found') {
    let query = supabase.from('public_found_items').select('*');
    if (q) {
      query = query.or(`item_name.ilike.%${q}%,description.ilike.%${q}%`);
    }
    if (category && category !== 'All') {
      query = query.eq('category', category);
    }
    if (colour) {
      query = query.ilike('colour', `%${colour}%`);
    }
    if (location) {
      query = query.ilike('location', `%${location}%`);
    }
    if (date) {
      query = query.eq('date', date);
    }
    if (status && status !== 'All') {
      query = query.eq('item_status', status);
    }
    query = query
      .order('date', { ascending })
      .order('created_at', { ascending });

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    results.push(...((data || []) as PortalItem[]));
  }

  results.sort((a, b) => {
    const da = new Date(a.date).getTime();
    const db = new Date(b.date).getTime();
    return ascending ? da - db : db - da;
  });

  return results;
}

export async function fetchMyItems(userId: string): Promise<{
  lost_items: PortalItem[];
  found_items: PortalItem[];
}> {
  const supabase = getSupabase();
  const [lostRes, foundRes] = await Promise.all([
    supabase
      .from('public_lost_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('public_found_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ]);

  if (lostRes.error) throw new Error(lostRes.error.message);
  if (foundRes.error) throw new Error(foundRes.error.message);

  return {
    lost_items: (lostRes.data || []) as PortalItem[],
    found_items: (foundRes.data || []) as PortalItem[],
  };
}

export async function fetchItemDetail(
  type: 'lost' | 'found',
  id: number
): Promise<{ item: PortalItem; history: ItemHistoryEntry[] }> {
  const supabase = getSupabase();
  const viewName = type === 'lost' ? 'public_lost_items' : 'public_found_items';

  const [itemRes, histRes] = await Promise.all([
    supabase.from(viewName).select('*').eq('id', id).maybeSingle(),
    supabase
      .from('public_item_history')
      .select('*')
      .eq('item_type', type)
      .eq('item_id', id)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }),
  ]);

  if (itemRes.error) throw new Error(itemRes.error.message);
  if (!itemRes.data) {
    throw new Error('Item report not found or is currently under review.');
  }
  if (histRes.error) throw new Error(histRes.error.message);

  return {
    item: itemRes.data as PortalItem,
    history: (histRes.data || []) as ItemHistoryEntry[],
  };
}

export async function fetchItemMatches(
  type: 'lost' | 'found',
  id: number
): Promise<PortalItem[]> {
  const supabase = getSupabase();

  if (type === 'lost') {
    const { data: lostItem, error: lostErr } = await supabase
      .from('public_lost_items')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (lostErr) throw new Error(lostErr.message);
    if (!lostItem) return [];

    const { data: foundItems, error: foundErr } = await supabase
      .from('public_found_items')
      .select('*')
      .eq('approval_status', 'approved')
      .in('item_status', ['Available', 'Claim Pending']);
    if (foundErr) throw new Error(foundErr.message);

    return findMatchesForLostItem(
      lostItem as PortalItem,
      (foundItems || []) as PortalItem[]
    );
  }

  const { data: foundItem, error: foundErr } = await supabase
    .from('public_found_items')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (foundErr) throw new Error(foundErr.message);
  if (!foundItem) return [];

  const { data: lostItems, error: lostErr } = await supabase
    .from('public_lost_items')
    .select('*')
    .eq('approval_status', 'approved')
    .in('item_status', ['Reported', 'Under Review', 'Available']);
  if (lostErr) throw new Error(lostErr.message);

  return findMatchesForFoundItem(
    foundItem as PortalItem,
    (lostItems || []) as PortalItem[]
  );
}

export async function fetchMyMatches(
  userId: string
): Promise<{ lost_item: PortalItem; matches: PortalItem[] }[]> {
  const supabase = getSupabase();

  const [myLostRes, approvedFoundRes] = await Promise.all([
    supabase
      .from('public_lost_items')
      .select('*')
      .eq('user_id', userId)
      .in('item_status', ['Reported', 'Under Review', 'Available', 'Claim Pending', 'Approved'])
      .order('created_at', { ascending: false }),
    supabase
      .from('public_found_items')
      .select('*')
      .eq('approval_status', 'approved')
      .in('item_status', ['Available', 'Claim Pending', 'Under Review']),
  ]);

  if (myLostRes.error) throw new Error(myLostRes.error.message);
  if (approvedFoundRes.error) throw new Error(approvedFoundRes.error.message);

  const myLost = (myLostRes.data || []) as PortalItem[];
  const approvedFound = (approvedFoundRes.data || []) as PortalItem[];

  return myLost.map((lostItem) => ({
    lost_item: lostItem,
    matches: findMatchesForLostItem(lostItem, approvedFound),
  }));
}

// ==================== REPORT / EDIT / DELETE ITEMS ====================

export async function reportLostItem(
  payload: {
    item_name: string;
    category: string;
    description: string;
    colour: string;
    lost_date: string;
    lost_location: string;
    identifying_info?: string;
  },
  imageFile: File | null
): Promise<{ id: number; matches_found: number }> {
  const supabase = getSupabase();
  const imagePath = imageFile ? await uploadImageToSupabase(imageFile, 'lost') : null;

  let lostId: unknown;
  try {
    const { data, error } = await supabase.rpc('report_lost_item', {
      p_item_name: payload.item_name,
      p_category: payload.category,
      p_description: payload.description,
      p_colour: payload.colour,
      p_lost_date: payload.lost_date,
      p_lost_location: payload.lost_location,
      p_image_path: imagePath,
      p_identifying_info: payload.identifying_info || null,
    });
    if (error) throw new Error(error.message);
    lostId = data;
  } catch (err) {
    if (imagePath) await deleteImageFromSupabase(imagePath);
    throw err;
  }

  let matchCount = 0;
  try {
    const { data: approvedFound } = await supabase
      .from('public_found_items')
      .select('*')
      .eq('approval_status', 'approved')
      .in('item_status', ['Available', 'Claim Pending']);

    const matches = findMatchesForLostItem(
      {
        item_name: payload.item_name,
        category: payload.category,
        description: payload.description,
        colour: payload.colour,
        location: payload.lost_location,
        date: payload.lost_date,
      },
      (approvedFound || []) as PortalItem[]
    );
    matchCount = matches.length;

    if (matches.length > 0) {
      await supabase.rpc('create_self_match_notification', {
        p_title: `${matches.length} Possible Match${matches.length > 1 ? 'es' : ''} Found!`,
        p_message: `Your lost report "${payload.item_name}" matches "${matches[0].item_name}" found near ${matches[0].location}.`,
        p_related_item_type: 'found',
        p_related_item_id: matches[0].id,
      });
    }
  } catch {
    // Non-fatal: lost report was already saved
  }

  return { id: Number(lostId), matches_found: matchCount };
}

export async function reportFoundItem(
  payload: {
    item_name: string;
    category: string;
    description: string;
    colour: string;
    found_date: string;
    found_location: string;
    additional_details?: string;
  },
  imageFile: File | null
): Promise<{ id: number }> {
  const supabase = getSupabase();
  const imagePath = imageFile ? await uploadImageToSupabase(imageFile, 'found') : null;

  try {
    const { data: foundId, error } = await supabase.rpc('report_found_item', {
      p_item_name: payload.item_name,
      p_category: payload.category,
      p_description: payload.description,
      p_colour: payload.colour,
      p_found_date: payload.found_date,
      p_found_location: payload.found_location,
      p_image_path: imagePath,
      p_additional_details: payload.additional_details || null,
    });

    if (error) throw new Error(error.message);
    return { id: Number(foundId) };
  } catch (err) {
    if (imagePath) await deleteImageFromSupabase(imagePath);
    throw err;
  }
}

export async function updateMyItem(
  type: 'lost' | 'found',
  id: number,
  payload: {
    item_name: string;
    category: string;
    colour: string;
    location: string;
    date: string;
    description: string;
  }
): Promise<void> {
  const supabase = getSupabase();
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const updateBody =
    type === 'lost'
      ? {
          item_name: payload.item_name,
          category: payload.category,
          colour: payload.colour,
          lost_location: payload.location,
          lost_date: payload.date,
          description: payload.description,
        }
      : {
          item_name: payload.item_name,
          category: payload.category,
          colour: payload.colour,
          found_location: payload.location,
          found_date: payload.date,
          description: payload.description,
        };

  const { error } = await supabase.from(table).update(updateBody).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteMyItem(
  type: 'lost' | 'found',
  id: number,
  imagePath: string | null
): Promise<void> {
  const supabase = getSupabase();
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw new Error(error.message);

  if (imagePath) {
    await deleteImageFromSupabase(imagePath);
  }
}

// ==================== CLAIMS ====================

export async function submitClaim(
  payload: {
    found_item_id: number;
    lost_item_id?: number | null;
    identifying_details: string;
    proof_description: string;
  },
  proofFile: File | null
): Promise<number> {
  const supabase = getSupabase();
  const proofImagePath = proofFile
    ? await uploadImageToSupabase(proofFile, 'claims')
    : null;

  try {
    const { data: claimId, error } = await supabase.rpc('submit_claim', {
      p_found_item_id: payload.found_item_id,
      p_lost_item_id: payload.lost_item_id || null,
      p_identifying_details: payload.identifying_details,
      p_proof_description: payload.proof_description,
      p_proof_image_path: proofImagePath,
    });

    if (error) throw new Error(error.message);
    return Number(claimId);
  } catch (err) {
    if (proofImagePath) await deleteImageFromSupabase(proofImagePath);
    throw err;
  }
}

export async function fetchMyClaims(): Promise<Claim[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('my_claims_view')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []) as Claim[];
}

// ==================== NOTIFICATIONS ====================

export async function fetchNotifications(): Promise<NotificationItem[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(100);

  if (error) throw new Error(error.message);
  return (data || []) as NotificationItem[];
}

export async function markNotificationRead(id: number): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
}

// ==================== FEEDBACK ====================

export async function fetchPublicFeedback(): Promise<{
  feedback: FeedbackEntry[];
  average_rating: number;
  total_count: number;
}> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('public_feedback')
    .select('*')
    .eq('is_visible', true)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  const rows = (data || []) as FeedbackEntry[];
  const avgRating =
    rows.length > 0
      ? Number((rows.reduce((sum, r) => sum + Number(r.rating), 0) / rows.length).toFixed(1))
      : 0;

  return {
    feedback: rows,
    average_rating: avgRating,
    total_count: rows.length,
  };
}

export async function submitFeedback(
  userId: string,
  payload: { rating: number; category: string; comment: string }
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('feedback').insert({
    user_id: userId,
    rating: payload.rating,
    category: payload.category || 'General',
    comment: payload.comment.trim(),
    is_visible: true,
  });
  if (error) throw new Error(error.message);
}

// ==================== PROFILE & PASSWORD ====================

export async function updateMyProfile(
  userId: string,
  payload: {
    full_name: string;
    campus_id: string;
    department: string;
    phone: string;
  }
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: payload.full_name.trim(),
      campus_id: payload.campus_id.trim(),
      department: payload.department.trim(),
      phone: payload.phone.trim(),
    })
    .eq('id', userId);

  if (error) throw new Error(error.message);
}

export async function changeMyPassword(
  email: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const supabase = getSupabase();

  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (verifyErr) {
    throw new Error('Current password is incorrect.');
  }

  const { error: updateErr } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (updateErr) throw new Error(updateErr.message);
}

// ==================== ADMIN OPERATIONS ====================

export async function adminFetchOverview(): Promise<AdminOverview> {
  const supabase = getSupabase();
  const [statsRes, logsRes, reportsRes] = await Promise.all([
    supabase.rpc('admin_get_overview_stats'),
    supabase
      .from('admin_logs_view')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(10),
    supabase
      .from('admin_reports_view')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(10),
  ]);

  if (statsRes.error) throw new Error(statsRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);
  if (reportsRes.error) throw new Error(reportsRes.error.message);

  return {
    stats: statsRes.data as AdminOverview['stats'],
    recent_logs: logsRes.data || [],
    recent_reports: reportsRes.data || [],
  };
}

export async function adminFetchUsers(filters?: {
  q?: string;
  role?: string;
  status?: string;
}): Promise<User[]> {
  const supabase = getSupabase();
  let query = supabase
    .from('profiles')
    .select('id, full_name, email, campus_id, department, phone, role, status, created_at');

  const q = sanitizeFilterToken(filters?.q || '');
  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,email.ilike.%${q}%,campus_id.ilike.%${q}%,department.ilike.%${q}%`
    );
  }
  if (filters?.role && ['student', 'staff', 'admin'].includes(filters.role)) {
    query = query.eq('role', filters.role);
  }
  if (filters?.status && ['active', 'inactive'].includes(filters.status)) {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as User[];
}

export async function adminUpdateUser(
  userId: string,
  payload: {
    full_name?: string;
    department?: string;
    campus_id?: string;
    phone?: string;
    role?: UserRole | string;
    status?: 'active' | 'inactive';
  }
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('admin_update_user', {
    p_user_id: userId,
    p_full_name: payload.full_name || null,
    p_department: payload.department || null,
    p_campus_id: payload.campus_id || null,
    p_phone: payload.phone || null,
    p_role: payload.role || null,
    p_status: payload.status || null,
  });
  if (error) throw new Error(error.message);
}

export async function adminFetchLostItems(approvalStatus?: string): Promise<PortalItem[]> {
  const supabase = getSupabase();
  let query = supabase.from('public_lost_items').select('*');
  if (approvalStatus && ['pending', 'approved', 'rejected'].includes(approvalStatus)) {
    query = query.eq('approval_status', approvalStatus);
  }
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as PortalItem[];
}

export async function adminModerateLostItem(
  itemId: number,
  payload: {
    item_name?: string;
    category?: string;
    colour?: string;
    lost_location?: string;
    description?: string;
    approval_status?: ApprovalStatus;
    item_status?: ItemStatus | string;
    admin_remarks?: string;
  }
): Promise<void> {
  const supabase = getSupabase();
  const { data: result, error } = await supabase.rpc('admin_moderate_lost_item', {
    p_item_id: itemId,
    p_item_name: payload.item_name ?? null,
    p_category: payload.category ?? null,
    p_colour: payload.colour ?? null,
    p_lost_location: payload.lost_location ?? null,
    p_description: payload.description ?? null,
    p_approval_status: payload.approval_status ?? null,
    p_item_status: payload.item_status ?? null,
    p_admin_remarks: payload.admin_remarks ?? null,
  });
  if (error) throw new Error(error.message);

  if (result?.newly_approved) {
    try {
      const { data: foundList } = await supabase
        .from('public_found_items')
        .select('*')
        .eq('approval_status', 'approved')
        .in('item_status', ['Available', 'Claim Pending']);

      const matches = findMatchesForLostItem(
        {
          item_name: result.item_name,
          category: result.category,
          description: result.description || '',
          colour: result.colour,
          location: result.lost_location,
          date: result.lost_date,
        },
        (foundList || []) as PortalItem[]
      );

      if (matches.length > 0) {
        await supabase.rpc('admin_notify_match', {
          p_user_id: result.user_id,
          p_title: 'Possible Match Found!',
          p_message: `Found item "${matches[0].item_name}" at ${matches[0].location} matches your lost "${result.item_name}".`,
          p_related_item_type: 'found',
          p_related_item_id: matches[0].id,
        });
      }
    } catch {
      // Non-fatal: moderation already succeeded
    }
  }
}

export async function adminFetchFoundItems(approvalStatus?: string): Promise<PortalItem[]> {
  const supabase = getSupabase();
  let query = supabase.from('public_found_items').select('*');
  if (approvalStatus && ['pending', 'approved', 'rejected'].includes(approvalStatus)) {
    query = query.eq('approval_status', approvalStatus);
  }
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as PortalItem[];
}

export async function adminModerateFoundItem(
  itemId: number,
  payload: {
    item_name?: string;
    category?: string;
    colour?: string;
    found_location?: string;
    description?: string;
    approval_status?: ApprovalStatus;
    item_status?: ItemStatus | string;
    admin_remarks?: string;
  }
): Promise<void> {
  const supabase = getSupabase();
  const { data: result, error } = await supabase.rpc('admin_moderate_found_item', {
    p_item_id: itemId,
    p_item_name: payload.item_name ?? null,
    p_category: payload.category ?? null,
    p_colour: payload.colour ?? null,
    p_found_location: payload.found_location ?? null,
    p_description: payload.description ?? null,
    p_approval_status: payload.approval_status ?? null,
    p_item_status: payload.item_status ?? null,
    p_admin_remarks: payload.admin_remarks ?? null,
  });
  if (error) throw new Error(error.message);

  if (result?.newly_approved) {
    try {
      const { data: lostList } = await supabase
        .from('public_lost_items')
        .select('*')
        .in('item_status', ['Reported', 'Under Review', 'Available']);

      const matches = findMatchesForFoundItem(
        {
          item_name: result.item_name,
          category: result.category,
          description: result.description || '',
          colour: result.colour,
          location: result.found_location,
          date: result.found_date,
        },
        (lostList || []) as PortalItem[]
      );

      for (const m of matches.slice(0, 5)) {
        await supabase.rpc('admin_notify_match', {
          p_user_id: m.user_id,
          p_title: 'Possible Match Found!',
          p_message: `A found item "${result.item_name}" at ${result.found_location} matches your lost report "${m.item_name}".`,
          p_related_item_type: 'found',
          p_related_item_id: itemId,
        });
      }
    } catch {
      // Non-fatal: moderation already succeeded
    }
  }
}

export async function adminDeleteItem(
  type: 'lost' | 'found',
  id: number
): Promise<void> {
  const supabase = getSupabase();
  const { data: imagePath, error } = await supabase.rpc('admin_delete_item', {
    p_item_type: type,
    p_item_id: id,
  });
  if (error) throw new Error(error.message);
  if (imagePath) {
    await deleteImageFromSupabase(String(imagePath));
  }
}

export async function adminFetchClaims(status?: string): Promise<Claim[]> {
  const supabase = getSupabase();
  let query = supabase.from('admin_claims_view').select('*');
  if (status && ['Pending', 'Approved', 'Rejected', 'Returned'].includes(status)) {
    query = query.eq('status', status);
  }
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  const priority: Record<string, number> = {
    Pending: 1,
    Approved: 2,
    Returned: 3,
    Rejected: 4,
  };
  return ((data || []) as Claim[]).sort(
    (a, b) => (priority[a.status] || 5) - (priority[b.status] || 5)
  );
}

export async function adminProcessClaim(
  claimId: number,
  status: ClaimStatus,
  verificationNotes: string
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('admin_process_claim', {
    p_claim_id: claimId,
    p_status: status,
    p_verification_notes: verificationNotes || null,
  });
  if (error) throw new Error(error.message);
}

export async function adminFetchFeedback(): Promise<FeedbackEntry[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('admin_feedback_view')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as FeedbackEntry[];
}

export async function adminModerateFeedback(
  feedbackId: number,
  payload: { is_visible?: boolean; admin_response?: string }
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('admin_moderate_feedback', {
    p_feedback_id: feedbackId,
    p_is_visible: typeof payload.is_visible === 'boolean' ? payload.is_visible : null,
    p_admin_response:
      payload.admin_response !== undefined ? payload.admin_response : null,
  });
  if (error) throw new Error(error.message);
}

export async function adminDeleteFeedback(feedbackId: number): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('admin_delete_feedback', {
    p_feedback_id: feedbackId,
  });
  if (error) throw new Error(error.message);
}

export async function adminBroadcastAnnouncement(
  title: string,
  message: string
): Promise<number> {
  const supabase = getSupabase();
  const { data, error } = await supabase.rpc('admin_broadcast_announcement', {
    p_title: title,
    p_message: message,
  });
  if (error) throw new Error(error.message);
  return Number(data || 0);
}
