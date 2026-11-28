export type Role = 'citizen' | 'admin' | 'staff';
export type ComplaintStatus = 'pending' | 'assigned' | 'in_progress' | 'resolved' | 'closed' | 'rejected';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type Category = 'road_damage' | 'water_supply' | 'electricity' | 'sanitation' | 'public_safety' | 'parks_recreation' | 'noise_complaint' | 'illegal_construction' | 'animal_control' | 'other';

export interface User {
  id: string;
  citizen_id?: string;
  email: string;
  full_name: string;
  role: Role;
  department_id: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ComplaintMedia {
  id: string;
  complaint_id: string;
  media_type: 'image' | 'video';
  file_url: string;
  thumbnail_url?: string | null;
  storage_key?: string | null;
  original_filename?: string | null;
  file_size?: number | null;
  mime_type?: string | null;
  duration_seconds?: number | null;
  status: 'pending' | 'ready' | 'failed';
  error_message?: string | null;
  created_at: string;
}

export interface ComplaintAssignment {
  id: string;
  complaint_id: string;
  assigned_by?: string | null;
  assigned_by_name?: string | null;
  previous_department_id?: string | null;
  previous_department_name?: string | null;
  new_department_id: string;
  new_department_name?: string | null;
  previous_assigned_to?: string | null;
  previous_assigned_to_name?: string | null;
  new_assigned_to?: string | null;
  new_assigned_to_name?: string | null;
  action_type: 'auto_routed' | 'admin_assigned' | 'staff_claimed' | 'reassigned';
  notes?: string | null;
  created_at: string;
}

export interface MasterIssue {
  master_issue_id: string;
  primary_complaint_id: string;
  title: string;
  category: Category;
  status: ComplaintStatus;
  total_reports: number;
  reports: Complaint[];
}

export interface DuplicateCheckResult {
  is_duplicate: boolean;
  duplicate_of?: string | null;
  duplicate_confidence?: number | null;
  matching_complaint?: Complaint | null;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  head_name: string;
  sla_days: number;
  created_at: string;
}

export interface Complaint {
  id: string;
  complaint_id: string;
  report_id?: string;
  master_issue_id?: string | null;
  citizen_unique_id?: string | null;
  title: string;
  description: string;
  category: Category;
  status: ComplaintStatus;
  priority: Priority;
  citizen_id: string;
  citizen_name: string;
  assigned_to: string | null;
  assigned_to_name: string | null;
  department_id: string | null;
  department_name: string | null;
  location_lat: number | null;
  location_lng: number | null;
  location_address: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  sla_deadline: string | null;
  is_duplicate: boolean;
  duplicate_of: string | null;
  duplicate_confidence?: number | null;
  is_escalated?: boolean;
  upvotes: number;
  views: number;
  updates_history?: ComplaintUpdate[];
  escalations?: Escalation[];
  media_attachments?: ComplaintMedia[];
  assignment_history?: ComplaintAssignment[];
  merged_reports_count?: number;
}

export interface Escalation {
  id: string;
  complaint_id: string;
  staff_id: string;
  staff_name?: string;
  reason: string;
  note?: string;
  status: string;
  created_at: string;
}

export interface ComplaintUpdate {
  id: string;
  complaint_id: string;
  user_id: string;
  status: ComplaintStatus;
  comment: string;
  created_at: string;
}

export interface DepartmentStat {
  name?: string;
  department?: string;
  count?: number;
  total?: number;
  resolved?: number;
}

export interface AnalyticsSummary {
  total: number;
  total_complaints?: number;
  resolved_complaints?: number;
  pending_complaints?: number;
  in_progress_complaints?: number;
  by_status: Record<string, number> | { status: string; count: number }[];
  by_category: Record<string, number> | { category: string; count: number }[];
  by_department: DepartmentStat[];
  resolution_rate: number;
  avg_resolution_hours: number;
}

export interface MapPoint {
  id: string;
  complaint_id: string;
  lat: number;
  lng: number;
  status: ComplaintStatus;
  category: Category;
  title: string;
  priority?: Priority | string;
  location_address?: string;
  description?: string;
}

export interface TrendData {
  date: string;
  count: number;
  resolved?: number;
}

export interface SlaDeptItem {
  name?: string;
  department?: string;
  overdue: number;
  on_track: number;
  total: number;
  resolved?: number;
}

export interface SlaReport {
  total_active?: number;
  overdue: number;
  on_track: number;
  by_department: SlaDeptItem[];
}
