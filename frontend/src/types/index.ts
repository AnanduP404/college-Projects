export type UserRole = 'student' | 'staff' | 'admin';
export type AccountStatus = 'active' | 'inactive';

export type ItemCategory =
  | 'ID Cards'
  | 'Mobile Phones'
  | 'Wallets'
  | 'Books'
  | 'Bags'
  | 'Keys'
  | 'Electronic Devices'
  | 'Accessories'
  | 'Other';

export type ItemStatus =
  | 'Reported'
  | 'Under Review'
  | 'Available'
  | 'Claim Pending'
  | 'Approved'
  | 'Returned'
  | 'Closed';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type ClaimStatus = 'Pending' | 'Approved' | 'Rejected' | 'Returned';

export interface User {
  id: string;
  full_name: string;
  email: string;
  campus_id: string;
  department: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  created_at?: string;
}

export interface UserSummary {
  lost_reported: number;
  found_reported: number;
  items_recovered: number;
  pending_claims: number;
  total_claims: number;
  unread_notifications: number;
}

export interface PortalItem {
  id: number;
  type: 'lost' | 'found';
  user_id: string;
  item_name: string;
  category: ItemCategory;
  description: string;
  colour: string;
  date: string;
  location: string;
  lost_date?: string;
  found_date?: string;
  lost_location?: string;
  found_location?: string;
  image_path: string | null;
  approval_status: ApprovalStatus;
  item_status: ItemStatus;
  reporter_name: string;
  reporter_role: UserRole;
  reporter_department: string;
  reporter_campus_id?: string | null;
  identifying_info?: string | null;
  additional_details?: string | null;
  admin_remarks?: string | null;
  reporter_email?: string | null;
  reporter_phone?: string | null;
  is_owner?: boolean;
  created_at: string;
  updated_at?: string;
  match_score?: number;
  match_reasons?: string[];
}

export interface ItemHistoryEntry {
  id: number;
  item_type: 'lost' | 'found';
  item_id: number;
  status: ItemStatus;
  remarks: string | null;
  changed_by_name?: string | null;
  created_at: string;
}

export interface Claim {
  id: number;
  found_item_id: number;
  lost_item_id: number | null;
  claimant_id: string;
  identifying_details: string;
  proof_description: string;
  proof_image_path: string | null;
  status: ClaimStatus;
  verification_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  found_item_name?: string;
  found_category?: string;
  found_colour?: string;
  found_date?: string;
  found_location?: string;
  found_image_path?: string | null;
  found_item_status?: ItemStatus;
  found_description?: string;
  found_additional_details?: string | null;
  lost_item_name?: string | null;
  lost_identifying_info?: string | null;
  claimant_name?: string;
  claimant_email?: string;
  claimant_campus_id?: string;
  claimant_department?: string;
  claimant_phone?: string;
  claimant_role?: UserRole;
  finder_name?: string;
  finder_campus_id?: string;
}

export interface NotificationItem {
  id: number;
  user_id: string;
  title: string;
  message: string;
  type: 'match' | 'claim' | 'approval' | 'rejection' | 'returned' | 'announcement' | 'system';
  related_item_type: 'lost' | 'found' | 'claim' | 'announcement' | null;
  related_item_id: number | null;
  is_read: boolean | number;
  created_at: string;
}

export interface FeedbackEntry {
  id: number;
  user_id?: string;
  rating: number;
  category: string;
  comment: string;
  is_visible?: boolean | number;
  admin_response: string | null;
  author_name?: string;
  author_email?: string;
  author_role?: UserRole;
  author_department?: string;
  created_at: string;
}

export interface AnalyticsData {
  lost_by_category: { category: string; total: number }[];
  found_by_category: { category: string; total: number }[];
  monthly_reports: { month: string; lost: number; found: number }[];
  total_recovered: number;
  claims_breakdown: Record<ClaimStatus, number>;
}

export interface PublicStats {
  total_lost: number;
  total_found: number;
  total_recovered: number;
  active_members: number;
  recovery_rate: number;
}

export interface AdminOverview {
  stats: {
    total_users: number;
    total_lost_items: number;
    total_found_items: number;
    total_recovered_items: number;
    pending_claims: number;
    total_reports: number;
    pending_lost_approvals: number;
    pending_found_approvals: number;
  };
  recent_logs: {
    id: number;
    admin_name: string;
    action: string;
    target_type: string;
    details: string;
    created_at: string;
  }[];
  recent_reports: {
    id: number;
    report_type: string;
    title: string;
    summary: string;
    status: string;
    created_at: string;
  }[];
}
