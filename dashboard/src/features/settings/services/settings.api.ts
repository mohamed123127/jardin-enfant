import { apiClient } from '@/lib/api-client';
import type { AppSettings, Category, Color, Group, Size } from '@/lib/types';

export type ColorInput = Pick<Color, 'nameAr' | 'nameFr' | 'hex' | 'family'>;
export type CategoryInput = Pick<Category, 'nameAr' | 'nameFr'>;
export type GroupInput = Pick<Group, 'nameAr' | 'nameFr'>;
export type SizeInput = Pick<Size, 'name' | 'maxName' | 'unitName' | 'order'>;

export const categoriesApi = {
  list: async () => (await apiClient.get<Category[]>('/categories')).data,
  create: async (data: CategoryInput) => (await apiClient.post<Category>('/categories', data)).data,
  update: async (id: number, data: Partial<CategoryInput>) =>
    (await apiClient.patch<Category>(`/categories/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/categories/${id}`);
  },
};

export const groupsApi = {
  list: async () => (await apiClient.get<Group[]>('/groups')).data,
  create: async (data: GroupInput) => (await apiClient.post<Group>('/groups', data)).data,
  update: async (id: number, data: Partial<GroupInput>) =>
    (await apiClient.patch<Group>(`/groups/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/groups/${id}`);
  },
};

export const colorsApi = {
  list: async () => (await apiClient.get<Color[]>('/colors')).data,
  create: async (data: ColorInput) => (await apiClient.post<Color>('/colors', data)).data,
  update: async (id: number, data: Partial<ColorInput>) =>
    (await apiClient.patch<Color>(`/colors/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/colors/${id}`);
  },
};

export const sizesApi = {
  list: async () => (await apiClient.get<Size[]>('/sizes')).data,
  create: async (data: SizeInput) => (await apiClient.post<Size>('/sizes', data)).data,
  update: async (id: number, data: Partial<SizeInput>) =>
    (await apiClient.patch<Size>(`/sizes/${id}`, data)).data,
  remove: async (id: number) => {
    await apiClient.delete(`/sizes/${id}`);
  },
};

import type { Wilaya } from '@/lib/types';

export const wilayasApi = {
  list: async () => (await apiClient.get<Wilaya[]>('/wilayas')).data,
  update: async (id: number, data: { homeFee?: number; deskFee?: number }) =>
    (await apiClient.patch<Wilaya>(`/wilayas/${id}`, data)).data,
};

export const appSettingsApi = {
  get: async () => (await apiClient.get<AppSettings>('/settings')).data,
  update: async (data: Partial<AppSettings>) =>
    (await apiClient.patch<AppSettings>('/settings', data)).data,
};
