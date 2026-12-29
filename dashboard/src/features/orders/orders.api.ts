import { apiClient } from '@/lib/api-client';
import type { Order, OrderListItem, OrderStatus, Page } from '@/lib/types';

export interface OrderEdit {
  customerName?: string;
  phone?: string;
  commune?: string;
  address?: string | null;
  note?: string | null;
  wilayaId?: number;
  deliveryType?: 'home' | 'desk';
  stopDeskId?: string;
  /** The whole list of items: it replaces the old one. */
  items?: { variantId: number; quantity: number }[];
}

export interface StopDesk {
  id: string;
  name: string;
  address: string;
}

export const ordersApi = {
  list: async (params: { page: number; pageSize: number; status?: OrderStatus; search?: string }) =>
    (await apiClient.get<Page<OrderListItem>>('/orders', { params })).data,
  get: async (id: number) => (await apiClient.get<Order>(`/orders/${id}`)).data,
  setStatus: async (id: number, status: OrderStatus) =>
    (await apiClient.patch<Order>(`/orders/${id}/status`, { status })).data,
  update: async (id: number, data: OrderEdit) =>
    (await apiClient.patch<Order>(`/orders/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/orders/${id}`);
  },
  stopDesks: async (wilayaId: number) =>
    (await apiClient.get<StopDesk[]>(`/delivery/wilayas/${wilayaId}/stop-desks`)).data,
};
