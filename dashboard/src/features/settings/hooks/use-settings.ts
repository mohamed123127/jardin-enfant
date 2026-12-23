import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  appSettingsApi,
  categoriesApi,
  colorsApi,
  sizesApi,
  wilayasApi,
  type CategoryInput,
  type ColorInput,
  type SizeInput,
} from '../services/settings.api';

export const useColors = () => useQuery({ queryKey: ['colors'], queryFn: colorsApi.list });
export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: categoriesApi.list });
export const useSizes = () => useQuery({ queryKey: ['sizes'], queryFn: sizesApi.list });

function useMasterMutation<TVars, TData>(
  key: 'colors' | 'sizes' | 'categories',
  fn: (vars: TVars) => Promise<TData>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [key] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export const useCreateColor = () =>
  useMasterMutation('colors', (data: ColorInput) => colorsApi.create(data));
export const useUpdateColor = () =>
  useMasterMutation('colors', ({ id, data }: { id: number; data: Partial<ColorInput> }) =>
    colorsApi.update(id, data),
  );
export const useDeleteColor = () =>
  useMasterMutation('colors', (id: number) => colorsApi.remove(id));

export const useCreateCategory = () =>
  useMasterMutation('categories', (data: CategoryInput) => categoriesApi.create(data));
export const useUpdateCategory = () =>
  useMasterMutation('categories', ({ id, data }: { id: number; data: Partial<CategoryInput> }) =>
    categoriesApi.update(id, data),
  );
export const useDeleteCategory = () =>
  useMasterMutation('categories', (id: number) => categoriesApi.remove(id));

export const useCreateSize = () =>
  useMasterMutation('sizes', (data: SizeInput) => sizesApi.create(data));
export const useUpdateSize = () =>
  useMasterMutation('sizes', ({ id, data }: { id: number; data: Partial<SizeInput> }) =>
    sizesApi.update(id, data),
  );
export const useDeleteSize = () =>
  useMasterMutation('sizes', (id: number) => sizesApi.remove(id));

export const useWilayas = () => useQuery({ queryKey: ['wilayas'], queryFn: wilayasApi.list });

export function useUpdateWilaya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: { homeFee?: number; deskFee?: number } }) =>
      wilayasApi.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wilayas'] }),
  });
}

export const useAppSettings = () => useQuery({ queryKey: ['app-settings'], queryFn: appSettingsApi.get });

export function useUpdateAppSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: appSettingsApi.update,
    onSuccess: (data) => queryClient.setQueryData(['app-settings'], data),
  });
}
