import { describe, expect, it } from 'vitest';
import { BOOKING_STATES, canTransitionBookingState } from './states.js';

describe('Booking state machine', () => {
  it('allows valid forward transition from CONFIRMED to AGENT_ASSIGNMENT_PENDING', () => {
    expect(
      canTransitionBookingState(BOOKING_STATES.CONFIRMED, BOOKING_STATES.AGENT_ASSIGNMENT_PENDING),
    ).toBe(true);
  });

  it('rejects invalid transition from DRAFT directly to REPORT_PUBLISHED', () => {
    expect(
      canTransitionBookingState(BOOKING_STATES.DRAFT, BOOKING_STATES.REPORT_PUBLISHED),
    ).toBe(false);
  });
});
