import { expect, it, vi } from 'vitest';
import { trackingRefresh } from './trackingRefresh';

it('polls active bookings, pauses when hidden, reconnects and stops on completion', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('window', new EventTarget());
  const { QueryClient, QueryObserver, focusManager, onlineManager } =
    await import('@tanstack/react-query');
  const client = new QueryClient();
  client.mount();
  const fetchBooking = vi.fn(async () => ({ status: 'AGENT_ASSIGNED' }));
  const observer = new QueryObserver(client, {
    ...trackingRefresh,
    queryKey: ['booking', 'test'],
    queryFn: fetchBooking,
  });
  const stop = observer.subscribe(() => {});
  try {
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchBooking).toHaveBeenCalledTimes(1);
    fetchBooking.mockResolvedValue({ status: 'SAMPLE_RECEIVED' });
    await vi.advanceTimersByTimeAsync(10000);
    expect(observer.getCurrentResult().data?.status).toBe('SAMPLE_RECEIVED');
    focusManager.setFocused(false);
    await vi.advanceTimersByTimeAsync(20000);
    expect(fetchBooking).toHaveBeenCalledTimes(2);
    focusManager.setFocused(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchBooking).toHaveBeenCalledTimes(3);
    onlineManager.setOnline(false);
    fetchBooking.mockResolvedValue({ status: 'COMPLETED' });
    onlineManager.setOnline(true);
    await vi.advanceTimersByTimeAsync(60000);
    expect(fetchBooking).toHaveBeenCalledTimes(4);
    expect(observer.getCurrentResult().data?.status).toBe('COMPLETED');
  } finally {
    stop();
    client.unmount();
    client.clear();
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
