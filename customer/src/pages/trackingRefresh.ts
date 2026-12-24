export function trackingInterval({
  state,
}: {
  state: { data?: { status: string }; error: unknown };
}) {
  if (
    [400, 401, 403, 404, 410].includes((state.error as { status?: number } | null)?.status ?? 0) ||
    ['COMPLETED', 'CANCELLED'].includes(state.data?.status ?? '')
  )
    return false;
  return state.data && !state.error ? 10000 : 30000;
}
export const trackingRefresh = {
  gcTime: 0,
  refetchOnMount: 'always',
  refetchOnReconnect: 'always',
  refetchOnWindowFocus: 'always',
  refetchIntervalInBackground: false,
  refetchInterval: trackingInterval,
} as const;
