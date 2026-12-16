import { describe, expect, it } from 'vitest';
import {
  canRoleAccessLabSection,
  canRoleSignReports,
  canRoleViewFinance,
  formatDurationMinutes,
  formatInr,
  formatLabStatus,
} from './labFormatters.js';

describe('Laboratory Portal Formatters & Role Isolation', () => {
  it('converts backend enums into human-readable healthcare status labels', () => {
    expect(formatLabStatus('SAMPLE_RECEIVED').label).toBe('Sample Received');
    expect(formatLabStatus('PROCESSING').label).toBe('Processing');
    expect(formatLabStatus('REPORT_PUBLISHED').label).toBe('Report Published');
    expect(formatLabStatus('AWAITING_CLINICAL_REVIEW').label).toBe('Awaiting Signatory Review');
  });

  it('formats INR currency and human-readable SLA durations cleanly', () => {
    expect(formatInr(149900)).toBe('₹1,499');
    expect(formatDurationMinutes(45)).toBe('45 mins');
    expect(formatDurationMinutes(150)).toBe('2 hours 30 mins');
    expect(formatDurationMinutes(2880)).toBe('2 days');
  });

  it('enforces clinical signatory and finance role segregation in UI permissions', () => {
    expect(canRoleSignReports('LAB_SIGNATORY')).toBe(true);
    expect(canRoleSignReports('LAB_OWNER')).toBe(true);
    expect(canRoleSignReports('LAB_TECHNICIAN')).toBe(false);
    expect(canRoleSignReports('LAB_MANAGER')).toBe(false);

    expect(canRoleViewFinance('LAB_OWNER')).toBe(true);
    expect(canRoleViewFinance('LAB_FINANCE')).toBe(true);
    expect(canRoleViewFinance('LAB_TECHNICIAN')).toBe(false);
    expect(canRoleViewFinance('LAB_SIGNATORY')).toBe(false);

    expect(canRoleAccessLabSection('LAB_TECHNICIAN', 'team')).toBe(false);
    expect(canRoleAccessLabSection('LAB_OWNER', 'team')).toBe(true);
    expect(canRoleAccessLabSection('LAB_FINANCE', 'bookings')).toBe(false);
  });
});
