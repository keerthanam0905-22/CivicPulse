import apiClient from './client';
import { User, Department } from '../types';

export interface UserFilters {
  role?: string;
  department_id?: string;
  search?: string;
}

export const getUsers = async (params: UserFilters = {}): Promise<User[]> => {
  const response = await apiClient.get<User[]>('/users/', { params });
  return Array.isArray(response.data) ? response.data : [];
};

export interface UpdateUserData {
  role?: string;
  department_id?: string | null;
  is_active?: boolean;
}

export const updateUser = async (id: string, data: UpdateUserData): Promise<User> => {
  const response = await apiClient.put<User>(`/users/${id}`, data);
  return response.data;
};

export const getDepartments = async (): Promise<Department[]> => {
  const response = await apiClient.get<Department[]>('/departments/');
  return response.data;
};

export const getDepartmentStaff = async (departmentId: string): Promise<User[]> => {
  const response = await apiClient.get<User[]>(`/users/?department_id=${departmentId}`);
  return response.data;
};
