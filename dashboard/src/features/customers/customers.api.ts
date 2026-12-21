import { apiClient } from '@/lib/api-client';
import type { Customer, Page } from '@/lib/types';

export const customersApi = {
  list: async (params: { page: number; pageSize: number; search?: string }) =>
    (await apiClient.get<Page<Customer>>('/customers', { params })).data,
};
