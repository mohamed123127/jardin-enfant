import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { financeApi, type Period, type TransactionInput } from './finance.api';

export const useFinanceSummary = (period: Period) =>
  useQuery({ queryKey: ['finance', 'summary', period], queryFn: () => financeApi.summary(period) });

export const useTransactions = (params: Period & { page: number; pageSize: number; type?: 'income' | 'expense' }) =>
  useQuery({
    queryKey: ['finance', 'list', params],
    queryFn: () => financeApi.list(params),
    placeholderData: keepPreviousData,
  });

export const useSales = (params: Period & { page: number; pageSize: number }) =>
  useQuery({
    queryKey: ['finance', 'sales', params],
    queryFn: () => financeApi.sales(params),
    placeholderData: keepPreviousData,
  });

function useTransactionMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance'] }),
  });
}

export const useCreateTransaction = () =>
  useTransactionMutation((data: Partial<TransactionInput>) => financeApi.create(data));
export const useUpdateTransaction = () =>
  useTransactionMutation(({ id, data }: { id: number; data: Partial<TransactionInput> }) =>
    financeApi.update(id, data),
  );
export const useDeleteTransaction = () =>
  useTransactionMutation((id: number) => financeApi.remove(id));
