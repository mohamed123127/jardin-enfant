import { apiClient } from '@/lib/api-client';
import type { FinanceSummary, Page, SaleLine, Transaction } from '@/lib/types';

export interface Period {
  from?: string;
  to?: string;
}

export type TransactionInput = Omit<Transaction, 'id'>;

export const financeApi = {
  summary: async (period: Period) =>
    (await apiClient.get<FinanceSummary>('/finance/summary', { params: period })).data,
  list: async (params: Period & { page: number; pageSize: number; type?: 'income' | 'expense' }) =>
    (await apiClient.get<Page<Transaction>>('/finance/transactions', { params })).data,
  sales: async (params: Period & { page: number; pageSize: number }) =>
    (await apiClient.get<Page<SaleLine>>('/finance/sales', { params })).data,
  create: async (data: Partial<TransactionInput>) =>
    (await apiClient.post<Transaction>('/finance/transactions', data)).data,
  update: async (id: number, data: Partial<TransactionInput>) =>
    (await apiClient.patch<Transaction>(`/finance/transactions/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/finance/transactions/${id}`);
  },
};
