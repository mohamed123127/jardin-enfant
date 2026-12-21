import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teamApi, type AdminInput } from './team.api';

export const useAdmins = () => useQuery({ queryKey: ['admins'], queryFn: teamApi.list });

function useTeamMutation<TVars>(fn: (vars: TVars) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admins'] }),
  });
}

export const useCreateAdmin = () => useTeamMutation((data: AdminInput) => teamApi.create(data));
export const useUpdateAdmin = () =>
  useTeamMutation(({ id, data }: { id: number; data: Partial<AdminInput> }) => teamApi.update(id, data));
export const useDeleteAdmin = () => useTeamMutation((id: number) => teamApi.remove(id));
