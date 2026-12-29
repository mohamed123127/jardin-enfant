import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrderStatus } from '@/lib/types';
import { ordersApi, type OrderEdit } from './orders.api';

export const ORDERS_KEY = 'orders';

/** New orders arrive while the page is open. react-query pauses the timer while the tab is hidden. */
export const ORDERS_REFRESH_MS = 30_000;

export const useOrders = (params: { page: number; pageSize: number; status?: OrderStatus; search?: string }) =>
  useQuery({
    queryKey: [ORDERS_KEY, 'list', params],
    queryFn: () => ordersApi.list(params),
    placeholderData: keepPreviousData,
    refetchInterval: ORDERS_REFRESH_MS,
  });

export const useOrder = (id: number | null) =>
  useQuery({
    queryKey: [ORDERS_KEY, 'detail', id],
    queryFn: () => ordersApi.get(id as number),
    enabled: id != null,
  });

/** An order change also moves stock, money, coupons and the numbers on the home page. */
function useOrderMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all(
        [ORDERS_KEY, 'products', 'customers', 'finance', 'stats', 'coupons'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });
}

export const useSetOrderStatus = () =>
  useOrderMutation(({ id, status }: { id: number; status: OrderStatus }) => ordersApi.setStatus(id, status));

export const useUpdateOrder = () =>
  useOrderMutation(({ id, data }: { id: number; data: OrderEdit }) => ordersApi.update(id, data));

export const useDeleteOrder = () => useOrderMutation((id: number) => ordersApi.remove(id));

export const useStopDesks = (wilayaId: number | null) =>
  useQuery({
    queryKey: ['stop-desks', wilayaId],
    queryFn: () => ordersApi.stopDesks(wilayaId as number),
    enabled: wilayaId != null,
    staleTime: 5 * 60_000,
  });
