import apiClient from './client';
import { User } from '../types';

export interface Token {
  access_token: string;
  token_type: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export const login = async (email: string, password: string): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>('/auth/login', { email, password });
  return response.data;
};

export const register = async (
  email: string,
  password: string,
  full_name: string,
  phone?: string
): Promise<User> => {
  const response = await apiClient.post<User>('/auth/register', {
    email,
    password,
    full_name,
    phone,
  });
  return response.data;
};

export const getMe = async (): Promise<User> => {
  const response = await apiClient.get<User>('/auth/me');
  return response.data;
};
