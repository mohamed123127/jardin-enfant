import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORDERS_KEY } from '@/features/orders/use-orders';
import { couponsApi } from './coupons.api';

export const useCouponStats = () =>
  useQuery({ queryKey: ['coupons', 'stats'], queryFn: couponsApi.stats });

export const useCoupons = (params: { page: number; pageSize: number; search?: string }) =>
  useQuery({
    queryKey: ['coupons', 'list', params],
    queryFn: () => couponsApi.list(params),
    placeholderData: keepPreviousData,
  });

/** The order view shows its coupon's status, so orders are read again too. */
function useCouponMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all(
        ['coupons', ORDERS_KEY].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  });
}

export const useCreateCoupon = () => useCouponMutation(couponsApi.create);
export const useSetCouponEnabled = () =>
  useCouponMutation(({ id, enabled }: { id: number; enabled: boolean }) =>
    couponsApi.setEnabled(id, enabled),
  );
