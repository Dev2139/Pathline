import { describe, expect, it } from 'vitest';
import { bookingProgress } from './bookingProgress';

describe('booking progress', () => {
  it('tracks the latest assignment without marking later steps complete', () => {
    const progress = bookingProgress({
      status: 'AGENT_ASSIGNED',
      statusHistory: [
        { to: 'AGENT_ASSIGNED', timestamp: '2026-01-01T10:00:00Z' },
        { to: 'AGENT_ASSIGNED', timestamp: '2026-01-02T11:00:00Z' },
      ],
    });
    expect(progress.completed).toBe(0);
    expect(progress.next).toBe('AGENT_EN_ROUTE');
    expect(progress.timestamps.get('AGENT_ASSIGNED')).toBe('2026-01-02T11:00:00Z');
    expect(progress.ready).toBe(false);
  });
  it('excludes home collection stages for a laboratory visit', () => {
    const progress = bookingProgress({ status: 'CONFIRMED', collectionMethod: 'LAB_VISIT' });
    expect(progress.next).toBe('PATIENT_VERIFIED');
    expect(progress.timeline).not.toContain('SAMPLE_IN_TRANSIT');
  });
  it('shows only recorded progress when cancelled', () => {
    const progress = bookingProgress({
      status: 'CANCELLED',
      statusHistory: [{ to: 'CONFIRMED', timestamp: '2026-01-01T10:00:00Z' }],
    });
    expect(progress.timeline).toEqual(['CONFIRMED', 'CANCELLED']);
    expect(progress.next).toBeUndefined();
    expect(progress.completed).toBe(1);
  });
  it('distinguishes publication from completion', () => {
    const published = bookingProgress({ status: 'REPORT_PUBLISHED' });
    expect(published.ready).toBe(true);
    expect(published.next).toBe('COMPLETED');
    const finished = bookingProgress({
      status: 'COMPLETED',
      statusHistory: [{ to: 'COMPLETED', timestamp: '2026-01-02T11:00:00Z' }],
    });
    expect(finished.completed).toBe(1);
    expect(finished.done.has('AGENT_EN_ROUTE')).toBe(false);
  });
  it('handles rescheduling and recollection', () => {
    expect(bookingProgress({ status: 'RESCHEDULED' }).next).toBe('AGENT_ASSIGNMENT_PENDING');
    expect(bookingProgress({ status: 'SAMPLE_REJECTED' }).next).toBe('RECOLLECTION_REQUIRED');
  });
});
