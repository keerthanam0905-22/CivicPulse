export type Role = 'citizen' | 'admin' | 'staff';
export type ComplaintStatus = 'pending' | 'assigned' | 'in_progress' | 'resolved' | 'closed' | 'rejected';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type Category = 'road_damage' | 'water_supply' | 'electricity' | 'sanitation' | 'public_safety' | 'parks_recreation' | 'noise_complaint' | 'illegal_construction' | 'animal_control' | 'other';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  department_id: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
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
  is_escalated?: boolean;
  upvotes: number;
  views: number;
  updates_history?: ComplaintUpdate[];
  escalations?: Escalation[];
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
