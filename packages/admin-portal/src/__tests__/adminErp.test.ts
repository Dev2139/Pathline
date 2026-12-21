import { describe, expect, it } from 'vitest';
import {
  ADMIN_NAV_GROUPS,
  buildSuperAdminNavGroups,
  escapeCsvCell,
  resolveSuperAdminActiveKey,
} from '../utils/formatters.js';

describe('@pathline/admin-portal formatters & navigation helpers', () => {
  it('neutralizes spreadsheet formula triggers in CSV cells', () => {
    expect(escapeCsvCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('-100')).toBe('"\'-100"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Medcom, West')).toBe('"Medcom, West"');
  });

  it('keeps State Admin and Super Admin sidebar navigation keys consistent', () => {
    const adminKeys = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.key));
    expect(adminKeys).toContain('patients');
    expect(adminKeys).toContain('rewards');
    expect(adminKeys).toContain('troubleshooting');

    const superKeys = buildSuperAdminNavGroups({ escalations: 1 }).flatMap((g) =>
      g.items.map((i) => i.key),
    );
    expect(superKeys).toContain('super-admin/website-sliders');
    expect(superKeys).toContain('super-admin/blogs');

    expect(resolveSuperAdminActiveKey('/super-admin/tests?new=1')).toBe('super/tests');
    expect(resolveSuperAdminActiveKey('/packages?new=1')).toBe('super/packages');
  });
});
