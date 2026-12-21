import { apiClient } from '@/lib/api-client';
import type { Admin } from '@/lib/types';

export interface AdminInput {
  name: string;
  email: string;
  password: string;
}

export const teamApi = {
  list: async () => (await apiClient.get<Admin[]>('/admins')).data,
  create: async (data: AdminInput) => (await apiClient.post<Admin>('/admins', data)).data,
  update: async (id: number, data: Partial<AdminInput>) =>
    (await apiClient.patch<Admin>(`/admins/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/admins/${id}`);
  },
};
