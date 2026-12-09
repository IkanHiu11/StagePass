import type { ApiPaginationMeta, ApiSuccessResponse } from '../types/api';
import type { User } from '../types/models';
import { api } from './api';

export interface ManagedUser extends User {
  _count?: {
    transactions: number;
    paymentVerifications: number;
    checkedInTickets: number;
  };
}

export interface ManagedUsersResponse {
  users: User[];
  meta: ApiPaginationMeta;
}

export async function fetchManagedUsers(params: { search?: string; page?: number; limit?: number } = {}) {
  const response = await api.get<ApiSuccessResponse<{ users: User[] }>>('/admin/users', { params });
  return {
    users: response.data.data.users,
    meta: response.data.meta ?? { page: 1, limit: 10, total: response.data.data.users.length, totalPages: 1 },
  } satisfies ManagedUsersResponse;
}

export async function fetchManagedUser(id: string): Promise<ManagedUser> {
  const response = await api.get<ApiSuccessResponse<{ user: ManagedUser }>>(`/admin/users/${id}`);
  return response.data.data.user;
}

export async function updateManagedUser(id: string, payload: { name: string; email: string }): Promise<User> {
  const response = await api.patch<ApiSuccessResponse<{ user: User }>>(`/admin/users/${id}`, payload);
  return response.data.data.user;
}

export async function deleteManagedUser(id: string): Promise<void> {
  await api.delete<ApiSuccessResponse<{ deleted: true; id: string }>>(`/admin/users/${id}`);
}
