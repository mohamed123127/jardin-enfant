import { apiClient } from '@/lib/api-client';
import type { Admin } from '@/lib/types';

export const authApi = {
  login: async (email: string, password: string) =>
    (await apiClient.post<Admin>('/auth/login', { email, password })).data,
  me: async () => (await apiClient.get<Admin>('/auth/me')).data,
  logout: async () => {
    await apiClient.post('/auth/logout');
  },
};
