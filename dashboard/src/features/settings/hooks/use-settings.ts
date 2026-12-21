import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  appSettingsApi,
  colorsApi,
  sizesApi,
  wilayasApi,
  type ColorInput,
  type SizeInput,
} from '../services/settings.api';

export const useColors = () => useQuery({ queryKey: ['colors'], queryFn: colorsApi.list });
export const useSizes = () => useQuery({ queryKey: ['sizes'], queryFn: sizesApi.list });

function useMasterMutation<TVars, TData>(
  key: 'colors' | 'sizes',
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
