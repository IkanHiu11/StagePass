import { api } from './api';
import type { ApiSuccessResponse } from '../types/api';
import type { User } from '../types/models';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

interface AuthUserResponse {
  user: User;
}

export async function registerUser(payload: RegisterPayload): Promise<User> {
  const response = await api.post<ApiSuccessResponse<AuthUserResponse>>('/auth/register', payload);
  return response.data.data.user;
}

export async function loginUser(payload: LoginPayload): Promise<User> {
  const response = await api.post<ApiSuccessResponse<AuthUserResponse>>('/auth/login', payload);
  return response.data.data.user;
}

export async function logoutUser(): Promise<void> {
  await api.post<ApiSuccessResponse<{ loggedOut: boolean }>>('/auth/logout');
}

export async function getCurrentUser(): Promise<User> {
  const response = await api.get<ApiSuccessResponse<AuthUserResponse>>('/auth/me');
  return response.data.data.user;
}
