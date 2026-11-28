import apiClient from './client';
import { Complaint, MapPoint, ComplaintAssignment, MasterIssue, DuplicateCheckResult } from '../types';

export interface ComplaintFilters {
  status?: string;
  category?: string;
  department_id?: string;
  priority?: string;
  search?: string;
  my_complaints?: boolean;
  is_escalated?: boolean;
  is_duplicate?: boolean;
  master_issue_id?: string;
  skip?: number;
  limit?: number;
}

export interface ComplaintsResponse {
  items: Complaint[];
  total: number;
  skip: number;
  limit: number;
}

export const createComplaint = async (
  formData: FormData,
  onUploadProgress?: (progressEvent: any) => void
): Promise<Complaint> => {
  const response = await apiClient.post<Complaint>('/complaints/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
  return response.data;
};

export const checkDuplicate = async (data: {
  title: string;
  description: string;
  category: string;
  location_lat?: number | null;
  location_lng?: number | null;
}): Promise<DuplicateCheckResult> => {
  const response = await apiClient.post<DuplicateCheckResult>('/complaints/check-duplicate', data);
  return response.data;
};

export const getComplaints = async (params: ComplaintFilters = {}): Promise<ComplaintsResponse> => {
  const response = await apiClient.get<any>('/complaints/', { params });
  if (Array.isArray(response.data)) {
    return {
      items: response.data,
      total: response.data.length,
      skip: params.skip || 0,
      limit: params.limit || response.data.length,
    };
  }
  return {
    items: Array.isArray(response.data?.items) ? response.data.items : [],
    total: typeof response.data?.total === 'number' ? response.data.total : (response.data?.items?.length || 0),
    skip: response.data?.skip || 0,
    limit: response.data?.limit || 10,
  };
};

export const getComplaint = async (id: string): Promise<Complaint> => {
  const response = await apiClient.get<Complaint>(`/complaints/${id}`);
  return response.data;
};

export const claimComplaint = async (id: string): Promise<Complaint> => {
  const response = await apiClient.post<Complaint>(`/complaints/${id}/claim`);
  return response.data;
};

export const getComplaintAssignments = async (id: string): Promise<ComplaintAssignment[]> => {
  const response = await apiClient.get<ComplaintAssignment[]>(`/complaints/${id}/assignments`);
  return response.data;
};

export const mergeComplaints = async (
  primaryId: string,
  secondaryIds: string[],
  reason?: string
): Promise<Complaint> => {
  const response = await apiClient.post<Complaint>(`/complaints/${primaryId}/merge`, {
    secondary_complaint_ids: secondaryIds,
    reason: reason || 'Identified as duplicate physical issue',
  });
  return response.data;
};

export const unmergeComplaint = async (id: string, reason?: string): Promise<Complaint> => {
  const response = await apiClient.post<Complaint>(`/complaints/${id}/unmerge`, {
    reason: reason || 'Separated from Master Issue',
  });
  return response.data;
};

export const getMasterIssue = async (masterIssueId: string): Promise<MasterIssue> => {
  const response = await apiClient.get<MasterIssue>(`/complaints/master-issues/${masterIssueId}`);
  return response.data;
};

export interface AssignData {
  department_id: string;
  assigned_to?: string;
}

export const assignComplaint = async (id: string, data: AssignData): Promise<Complaint> => {
  const response = await apiClient.put<Complaint>(`/complaints/${id}/assign`, data);
  return response.data;
};

export interface StatusUpdate {
  status: string;
  comment: string;
}

export const updateStatus = async (id: string, data: StatusUpdate): Promise<Complaint> => {
  const response = await apiClient.put<Complaint>(`/complaints/${id}/status`, data);
  return response.data;
};

export const upvoteComplaint = async (id: string): Promise<Complaint> => {
  const response = await apiClient.post<Complaint>(`/complaints/${id}/upvote`);
  return response.data;
};

export const getMapPoints = async (params: { status?: string; category?: string } = {}): Promise<MapPoint[]> => {
  const response = await apiClient.get<MapPoint[]>('/complaints/map/points', { params });
  return response.data;
};

export const deleteComplaint = async (id: string): Promise<void> => {
  await apiClient.delete(`/complaints/${id}`);
};

export const getComplaintUpdates = async (id: string): Promise<import('../types').ComplaintUpdate[]> => {
  const response = await apiClient.get(`/complaints/${id}/updates`);
  return response.data;
};

export interface EscalateData {
  reason: string;
  note?: string;
}

export const escalateComplaint = async (id: string, data: EscalateData): Promise<Complaint> => {
  const response = await apiClient.post<Complaint>(`/complaints/${id}/escalate`, data);
  return response.data;
};

export const getComplaintEscalations = async (id: string): Promise<import('../types').Escalation[]> => {
  const response = await apiClient.get<import('../types').Escalation[]>(`/complaints/${id}/escalations`);
  return response.data;
};
