import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { customersApi } from './customers.api';

export const useCustomers = (params: { page: number; pageSize: number; search?: string }) =>
  useQuery({
    queryKey: ['customers', params],
    queryFn: () => customersApi.list(params),
    placeholderData: keepPreviousData,
  });
