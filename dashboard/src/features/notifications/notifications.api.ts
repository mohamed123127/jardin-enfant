import { apiClient } from '@/lib/api-client';
import type { NotifyEvent, NotifyEventType, NotifySignup, NotifySubscriber, Page } from '@/lib/types';

export interface EventInput {
  type: NotifyEventType;
  title: string;
  subject: string;
  message: string;
  /** ISO time with an offset. */
  sendAt: string;
  active: boolean;
}

export const notificationsApi = {
  events: async () => (await apiClient.get<NotifyEvent[]>('/notifications/events')).data,
  create: async (data: EventInput) =>
    (await apiClient.post<NotifyEvent>('/notifications/events', data)).data,
  update: async (id: number, data: Partial<EventInput>) =>
    (await apiClient.patch<NotifyEvent>(`/notifications/events/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/notifications/events/${id}`);
  },
  retry: async (id: number) =>
    (await apiClient.post<{ retried: number }>(`/notifications/events/${id}/retry`)).data,
  signups: async (id: number, params: { page: number; pageSize: number }) =>
    (await apiClient.get<Page<NotifySignup>>(`/notifications/events/${id}/signups`, { params })).data,
  subscribers: async (params: { page: number; pageSize: number }) =>
    (await apiClient.get<Page<NotifySubscriber>>('/notifications/subscribers', { params })).data,
  removeSubscriber: async (id: number) => {
    await apiClient.delete(`/notifications/subscribers/${id}`);
  },
  removeSignup: async (id: number) => {
    await apiClient.delete(`/notifications/signups/${id}`);
  },
};
