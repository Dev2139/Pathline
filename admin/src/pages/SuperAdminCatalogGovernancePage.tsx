import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Globe2, ShieldCheck, Sliders } from 'lucide-react';
import { Button, EnterpriseBadge } from '@pathline/shared-ui';
import { adminApi } from '../services/adminApi';
import { superAdminApi } from '../services/superAdminApi';

export const SuperAdminCatalogGovernancePage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'categories' | 'approvals' | 'support' | 'audit'>('approvals');

  const { data: categories = [] } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminApi.getCategories,
  });
  const { data: packages = [] } = useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: adminApi.getPackages,
  });
  const { data: settings = [] } = useQuery({
    queryKey: ['sa', 'settings'],
    queryFn: superAdminApi.getSettings,
  });
  const { data: auditLogs = [] } = useQuery({
    queryKey: ['sa', 'audit-logs'],
    queryFn: superAdminApi.getAuditLogs,
  });

  const [supportPhone, setSupportPhone] = useState('+91 1800-000-2400');
  const [supportWhatsapp, setSupportWhatsapp] = useState('9118000002400');
  const [supportEmail, setSupportEmail] = useState('care@pathlinehealth.in');
  const [showDoctorSection, setShowDoctorSection] = useState(false);

  useEffect(() => {
    const map = new Map(settings.map((s) => [s.key, s.value]));
    if (map.has('support_phone')) setSupportPhone(map.get('support_phone')!);
    if (map.has('support_whatsapp')) setSupportWhatsapp(map.get('support_whatsapp')!);
    if (map.has('support_email')) setSupportEmail(map.get('support_email')!);
    if (map.has('show_doctor_reviewer_section')) {
      setShowDoctorSection(map.get('show_doctor_reviewer_section') === 'true');
    }
  }, [settings]);

  const settingsMutation = useMutation({
    mutationFn: () =>
      superAdminApi.updateSettings([
        { key: 'support_phone', category: 'Support & Booking Assistance', value: supportPhone },
        { key: 'support_whatsapp', category: 'Support & Booking Assistance', value: supportWhatsapp },
        { key: 'support_email', category: 'Support & Booking Assistance', value: supportEmail },
        {
          key: 'show_doctor_reviewer_section',
          category: 'Medical Governance',
          value: String(showDoctorSection),
        },
      ]),
    onSuccess: () => {
      toast.success('Global support & catalog visibility settings updated');
      void qc.invalidateQueries({ queryKey: ['sa', 'settings'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const categoryToggleMutation = useMutation({
    mutationFn: ({ id, isActive, displayOrder }: { id: string; isActive?: boolean; displayOrder?: number }) =>
      adminApi.updateCategory(id, { isActive, displayOrder }),
    onSuccess: () => {
      toast.success('Category updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
  });

  const reviewAndPublishMutation = useMutation({
    mutationFn: async (id: string) => {
      await adminApi.reviewPackage(id, {
        medicalReviewStatus: 'APPROVED',
        approveBlocksAndFaqs: true,
      });
      return adminApi.publishPackage(id, 'PUBLISHED');
    },
    onSuccess: (pkg) => {
      toast.success(`${pkg.name} approved and published`);
      void qc.invalidateQueries({ queryKey: ['admin', 'packages'] });
      void qc.invalidateQueries({ queryKey: ['sa', 'audit-logs'] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Action failed'),
  });

  const catalogAuditLogs = auditLogs.filter((l) =>
    ['HealthPackage', 'Test', 'HealthCategory', 'PlatformSetting'].includes(l.resourceType),
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#101828]">
          Super Admin Catalog Governance
        </h1>
        <p className="text-sm text-[#667085]">
          Centralized medical review queue, disease categories, support numbers, doctor visibility, and catalog audit history.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'approvals', label: 'Approval & Publication Queue' },
          { key: 'categories', label: 'Disease Categories (15)' },
          { key: 'support', label: 'Global Support & Doctor Visibility' },
          { key: 'audit', label: 'Catalog Audit History' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === item.key
                ? 'bg-[#FFCC00] text-[#101828]'
                : 'border border-[#E4E7EC] bg-white text-[#667085]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'approvals' ? (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Package</th>
                <th className="p-3.5">Publication Status</th>
                <th className="p-3.5">Medical Review</th>
                <th className="p-3.5">Reviewed By</th>
                <th className="p-3.5 text-right">Governance Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {packages.map((p) => (
                <tr key={p._id}>
                  <td className="p-3.5 font-bold text-[#101828]">{p.name}</td>
                  <td className="p-3.5">
                    <EnterpriseBadge
                      tone={
                        ['PUBLISHED', 'APPROVED'].includes(p.publicationStatus)
                          ? 'success'
                          : 'warning'
                      }
                    >
                      {p.publicationStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5">
                    <EnterpriseBadge
                      tone={p.medicalReviewStatus === 'APPROVED' ? 'success' : 'warning'}
                    >
                      {p.medicalReviewStatus}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-[#667085]">{p.reviewedBy || 'Pending Reviewer'}</td>
                  <td className="p-3.5 text-right">
                    {p.medicalReviewStatus !== 'APPROVED' ||
                    !['PUBLISHED', 'APPROVED'].includes(p.publicationStatus) ? (
                      <Button
                        size="sm"
                        className="bg-[#16A36A] text-white hover:bg-[#15803D]"
                        disabled={reviewAndPublishMutation.isPending}
                        onClick={() => reviewAndPublishMutation.mutate(p._id)}
                      >
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve & Publish
                      </Button>
                    ) : (
                      <span className="font-semibold text-[#16A36A]">Verified Live</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'categories' ? (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Order</th>
                <th className="p-3.5">Name</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Slug</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {categories.map((c) => (
                <tr key={c._id}>
                  <td className="p-3.5 font-bold">{c.displayOrder ?? 0}</td>
                  <td className="p-3.5 font-semibold text-[#101828]">{c.name}</td>
                  <td className="p-3.5">{c.categoryType ?? 'HEALTH_CONCERN'}</td>
                  <td className="p-3.5 font-mono text-[#667085]">{c.slug}</td>
                  <td className="p-3.5">
                    <EnterpriseBadge tone={c.isActive ? 'success' : 'error'}>
                      {c.isActive ? 'ACTIVE' : 'HIDDEN'}
                    </EnterpriseBadge>
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        categoryToggleMutation.mutate({ id: c._id, isActive: !c.isActive })
                      }
                      className="rounded-lg border border-[#E4E7EC] px-2.5 py-1 font-semibold hover:bg-[#FFF9E5]"
                    >
                      {c.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'support' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            settingsMutation.mutate();
          }}
          className="max-w-2xl space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 text-xs shadow-sm"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#101828]">
            <Sliders className="h-4 w-4 text-[#A16207]" /> Global Customer Support & Visibility
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Support Helpline Number</label>
            <input
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">
              WhatsApp Booking Number (digits with country code, e.g. 9118000002400)
            </label>
            <input
              value={supportWhatsapp}
              onChange={(e) => setSupportWhatsapp(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#344054]">Patient Care Email</label>
            <input
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E4E7EC] px-3"
            />
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#FFFCF2] p-3 font-semibold text-[#101828]">
            <input
              type="checkbox"
              checked={showDoctorSection}
              onChange={(e) => setShowDoctorSection(e.target.checked)}
            />
            <span>
              Enable Doctor / Medical Reviewer Section on Customer Detail Pages (only shown when genuine reviewer credentials are configured)
            </span>
          </label>
          <Button
            type="submit"
            disabled={settingsMutation.isPending}
            className="bg-[#FFCC00] font-bold text-[#101828] hover:bg-[#F5B800]"
          >
            <Globe2 className="mr-1.5 h-4 w-4" />
            {settingsMutation.isPending ? 'Saving...' : 'Save Global Settings'}
          </Button>
        </form>
      ) : null}

      {tab === 'audit' ? (
        <div className="overflow-x-auto rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3.5">Timestamp</th>
                <th className="p-3.5">Actor</th>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {catalogAuditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-[#667085]">
                    No catalog audit logs recorded yet.
                  </td>
                </tr>
              ) : (
                catalogAuditLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="p-3.5 text-[#667085]">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="p-3.5 font-semibold text-[#101828]">
                      {log.actorEmail} ({log.actorRole})
                    </td>
                    <td className="p-3.5 font-bold text-[#A16207]">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3" /> {log.action}
                      </span>
                    </td>
                    <td className="p-3.5 text-[#344054]">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
};
