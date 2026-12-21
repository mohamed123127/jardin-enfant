import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { StatsOverview } from '@/lib/types';

export const useStats = (period: { from?: string; to?: string }) =>
  useQuery({
    queryKey: ['stats', period],
    queryFn: async () => (await apiClient.get<StatsOverview>('/stats/overview', { params: period })).data,
  });
