import { apiClient } from '@/lib/api-client';
import type { Order, OrderListItem, OrderStatus, Page } from '@/lib/types';

export interface OrderEdit {
  customerName?: string;
  phone?: string;
  commune?: string;
  address?: string | null;
  note?: string | null;
}

export const ordersApi = {
  list: async (params: { page: number; pageSize: number; status?: OrderStatus; search?: string }) =>
    (await apiClient.get<Page<OrderListItem>>('/orders', { params })).data,
  get: async (id: number) => (await apiClient.get<Order>(`/orders/${id}`)).data,
  setStatus: async (id: number, status: OrderStatus) =>
    (await apiClient.patch<Order>(`/orders/${id}/status`, { status })).data,
  update: async (id: number, data: OrderEdit) =>
    (await apiClient.patch<Order>(`/orders/${id}`, data)).data,
};
