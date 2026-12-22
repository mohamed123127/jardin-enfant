import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi, type EventInput } from './notifications.api';

const KEY = 'notifications';

export const useNotifyEvents = () =>
  useQuery({ queryKey: [KEY, 'events'], queryFn: notificationsApi.events, refetchInterval: 30_000 });

export const useNotifySignups = (eventId: number | null, page: number) =>
  useQuery({
    queryKey: [KEY, 'signups', eventId, page],
    queryFn: () => notificationsApi.signups(eventId!, { page, pageSize: 15 }),
    enabled: eventId != null,
    placeholderData: keepPreviousData,
  });

export const useNotifySubscribers = (page: number) =>
  useQuery({
    queryKey: [KEY, 'subscribers', page],
    queryFn: () => notificationsApi.subscribers({ page, pageSize: 15 }),
    placeholderData: keepPreviousData,
  });

function useNotifyMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  });
}

export const useCreateEvent = () => useNotifyMutation((data: EventInput) => notificationsApi.create(data));
export const useUpdateEvent = () =>
  useNotifyMutation(({ id, data }: { id: number; data: Partial<EventInput> }) =>
    notificationsApi.update(id, data),
  );
export const useDeleteEvent = () => useNotifyMutation((id: number) => notificationsApi.remove(id));
export const useRetryEvent = () => useNotifyMutation((id: number) => notificationsApi.retry(id));
export const useDeleteSignup = () => useNotifyMutation((id: number) => notificationsApi.removeSignup(id));
export const useDeleteSubscriber = () => useNotifyMutation((id: number) => notificationsApi.removeSubscriber(id));
