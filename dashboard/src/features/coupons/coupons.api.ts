import { apiClient } from '@/lib/api-client';
import type { Coupon, CouponStats, Page } from '@/lib/types';

export const couponsApi = {
  stats: async () => (await apiClient.get<CouponStats>('/coupons/stats')).data,
  list: async (params: { page: number; pageSize: number; search?: string }) =>
    (await apiClient.get<Page<Coupon>>('/coupons', { params })).data,
  /** `expiresOn` is the last day it works, YYYY-MM-DD. */
  create: async (data: { value: number; expiresOn: string }) =>
    (await apiClient.post<Coupon>('/coupons', data)).data,
  setEnabled: async (id: number, enabled: boolean) =>
    (await apiClient.patch<Coupon>(`/coupons/${id}`, { enabled })).data,
};
