import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@pathline/shared-ui';
import { useAdminPortal } from '../context/AdminPortalContext.js';
import type { SmsTemplateStatusRecord } from '../services/adminApi.js';

const MAPPING_BADGE: Record<string, { label: string; cls: string }> = {
  CONFIGURED: { label: 'Configured', cls: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]' },
  READY_FOR_TESTING: {
    label: 'Ready for Testing',
    cls: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  },
  PENDING_ACTIVATION: {
    label: 'Provider Activation Pending',
    cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  },
  PENDING_MAPPING: {
    label: 'BHASH Template Mapping Pending',
    cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  },
  PENDING_CONTENT: {
    label: 'Awaiting Exact DLT Content',
    cls: 'bg-[#F1F5F9] text-[#475467] border-[#CBD5E1]',
  },
};

const SMS_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  DELIVERED: { label: 'Delivered', cls: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]' },
  API_ACCEPTED: {
    label: 'API Accepted (Awaiting Carrier DLR)',
    cls: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  },
  SIMULATED: {
    label: 'Simulated (Mock Mode)',
    cls: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]',
  },
  FAILED: { label: 'Failed', cls: 'bg-[#FEE2E2] text-[#DC2626] border-[#FECACA]' },
  PERMANENT_FAILURE: {
    label: 'Permanent Failure',
    cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  },
  UNKNOWN_DELIVERY: {
    label: 'Unknown Delivery Status',
    cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  },
  QUEUED: { label: 'Queued', cls: 'bg-[#F1F5F9] text-[#475467] border-[#CBD5E1]' },
};

export const AdminSmsGatewayPage: React.FC = () => {
  const { adminApi: api } = useAdminPortal();
  const qc = useQueryClient();

  const [templateFilter, setTemplateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);

  const [testModalTemplate, setTestModalTemplate] = useState<SmsTemplateStatusRecord | null>(null);
  const [testPhone, setTestPhone] = useState('');
  const [testVars, setTestVars] = useState<Record<string, string>>({});

  const [editTemplate, setEditTemplate] = useState<SmsTemplateStatusRecord | null>(null);
  const [editDltId, setEditDltId] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editEnabled, setEditEnabled] = useState(true);

  const statusQ = useQuery({
    queryKey: ['admin', 'sms', 'status'],
    queryFn: () => api.getSmsStatus(),
  });

  const balanceQ = useQuery({
    queryKey: ['admin', 'sms', 'balance'],
    queryFn: () => api.getSmsBalance(),
  });

  const senderIdsQ = useQuery({
    queryKey: ['admin', 'sms', 'sender-ids'],
    queryFn: () => api.getSmsSenderIds(),
  });

  const logsQ = useQuery({
    queryKey: ['admin', 'sms', 'logs', page, templateFilter, statusFilter, searchText],
    queryFn: () =>
      api.getSmsLogs({
        page,
        limit: 20,
        templateKey: templateFilter || undefined,
        status: statusFilter || undefined,
        q: searchText.trim() || undefined,
      }),
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'sms'] });
  };

  const outboxMut = useMutation({
    mutationFn: () => api.processSmsOutbox(),
    onSuccess: (d) => {
      toast.success(`Outbox processed: ${d.completed} sent, ${d.requeued} requeued.`);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dlrPollMut = useMutation({
    mutationFn: () => api.pollSmsDlr(),
    onSuccess: (d) => {
      toast.success(`Checked ${d.checked} pending DLR(s); ${d.updatedToTerminal} reached terminal state.`);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reminderMut = useMutation({
    mutationFn: () => api.runReportReminders(),
    onSuccess: (d) => {
      toast.success(`Checked ${d.checked} pending reports; queued ${d.queued} reminder(s).`);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const testSmsMut = useMutation({
    mutationFn: (payload: { templateKey: string; recipientPhone: string; variables: Record<string, string> }) =>
      api.sendTestSms(payload),
    onSuccess: (d) => {
      if (d.errorCode) {
        toast.error(`Test dispatch ${d.status}: ${d.errorMessage || d.errorCode}`);
      } else {
        toast.success(`Test SMS ${d.simulated ? 'simulated' : 'accepted'} (${d.notificationId}).`);
      }
      setTestModalTemplate(null);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateTemplateMut = useMutation({
    mutationFn: (payload: { key: string; dltTemplateId: string; approvedContent: string; enabled: boolean }) =>
      api.updateSmsTemplate(payload.key, {
        dltTemplateId: payload.dltTemplateId,
        approvedContent: payload.approvedContent,
        enabled: payload.enabled,
      }),
    onSuccess: () => {
      toast.success('DLT template mapping updated.');
      setEditTemplate(null);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cfg = statusQ.data?.configuration;
  const stats = statusQ.data?.stats;
  const templates = useMemo(() => statusQ.data?.templates ?? [], [statusQ.data?.templates]);
  const logs = logsQ.data?.items ?? [];
  const pagination = logsQ.data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-extrabold text-[#101828]">
            BHASH SMS &amp; DLT Notification Gateway
          </h1>
          <p className="text-xs text-[#667085]">
            Centralized STPL/Smartping DLT compliance, BHASH Software Lab gateway diagnostics, 8
            workflow templates, and delivery report reconciliation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={refreshAll}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh All
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={outboxMut.isPending}
            onClick={() => outboxMut.mutate()}
          >
            Flush Outbox
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={dlrPollMut.isPending}
            onClick={() => dlrPollMut.mutate()}
          >
            Poll DLRs
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={reminderMut.isPending}
            onClick={() => reminderMut.mutate()}
          >
            Run Report Reminders
          </Button>
        </div>
      </div>

      {/* Configuration & Activation Status Panel */}
      {cfg ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309]">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-[#101828]">
                  BHASH Account: {cfg.usernameMasked} • Sender ID:{' '}
                  <span className="font-mono">{cfg.senderId}</span>
                </p>
                <p className="text-xs text-[#667085]">
                  TM ID: {cfg.dltTmId} • PE-TM Chain ID: {cfg.dltChainId} • HTTPS URL:{' '}
                  {cfg.smsApiHttpsConfigured ? 'Configured' : 'Missing / Unverified'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${
                  cfg.liveSendingReady
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                }`}
              >
                {cfg.liveSendingReady ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                Mode: {cfg.operatingMode.replace(/_/g, ' ')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#334155]">
                <Wallet className="h-3.5 w-3.5 text-[#A16207]" />
                {balanceQ.data?.available
                  ? `${balanceQ.data.credits} SMS Credits`
                  : balanceQ.data?.errorMessage || 'Balance check unavailable'}
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs">
              <p className="font-bold text-[#101828]">External Sender ID Verification (BHASH)</p>
              <p className="mt-1 text-[#475467]">
                {senderIdsQ.data?.available
                  ? senderIdsQ.data.containsApprovedSender
                    ? 'Sender ID PATHLI verified in BHASH account.'
                    : `PATHLI not yet present in BHASH active sender list (${senderIdsQ.data.senderIds.join(', ') || 'None'}).`
                  : senderIdsQ.data?.errorMessage ||
                    'Awaiting external BHASH PATHLI sender ID activation & HTTPS endpoint.'}
              </p>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFDF5] p-3 text-xs">
              <p className="font-bold text-[#92400E]">Blocking Issues / Prerequisites</p>
              {cfg.blockingIssues.length === 0 ? (
                <p className="mt-1 text-[#15803D]">All gateway prerequisites satisfied.</p>
              ) : (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#92400E]">
                  {cfg.blockingIssues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* KPI Cards */}
      {stats ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Submitted', value: stats.totalSubmitted, cls: 'text-[#101828]' },
            { label: 'API Accepted', value: stats.totalAccepted, cls: 'text-[#1D4ED8]' },
            { label: 'Carrier Delivered', value: stats.totalDelivered, cls: 'text-[#15803D]' },
            { label: 'Failed / Rejected', value: stats.totalFailed, cls: 'text-[#DC2626]' },
            { label: 'Pending / Unknown', value: stats.totalPending, cls: 'text-[#B45309]' },
            {
              label: 'Delivery Rate (Live)',
              value: `${stats.deliverySuccessRatePct}%`,
              cls: 'text-[#0F766E]',
            },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                {card.label}
              </p>
              <p className={`mt-1 text-2xl font-extrabold ${card.cls}`}>{card.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* All 8 DLT Templates */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#101828]">
              Approved DLT Workflow Templates (8 / 8)
            </h2>
            <p className="text-xs text-[#667085]">
              Exact approved content and template IDs must match STPL/Smartping &amp; BHASH mapping before live sending.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {templates.map((tpl) => {
            const badge = MAPPING_BADGE[tpl.providerMappingStatus] ?? MAPPING_BADGE.PENDING_ACTIVATION!;
            return (
              <div
                key={tpl.key}
                className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#101828]">{tpl.dltTemplateName}</p>
                      <p className="font-mono text-[11px] text-[#667085]">
                        {tpl.key} • Sender: {tpl.senderId} • Role: {tpl.recipientRole}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tpl.bhashApproved ? (
                        <span className="inline-flex rounded-full border border-[#BBF7D0] bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                          Approved in BHASH
                        </span>
                      ) : null}
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-[#475467]">
                    <strong>DLT Template ID:</strong>{' '}
                    <span className="font-mono">{tpl.dltTemplateId || 'Pending Configuration'}</span>
                  </p>

                  <div className="mt-2 rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#101828]">
                    {tpl.approvedContent ? (
                      <span className="font-mono text-[11px]">{tpl.approvedContent}</span>
                    ) : (
                      <span className="italic text-[#667085]">
                        Exact DLT approved content awaiting provider export. Live BHASH dispatch is blocked.
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-[#475467]">
                    {tpl.variables.map((v) => (
                      <span
                        key={v.name}
                        className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono"
                      >
                        {v.name} ({v.type}, ≤{v.maxLength})
                      </span>
                    ))}
                  </div>

                  {tpl.discrepancyNotes && tpl.discrepancyNotes.length > 0 ? (
                    <div className="mt-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-2 text-[11px] text-[#92400E]">
                      {tpl.discrepancyNotes.map((note) => (
                        <p key={note}>• {note}</p>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3 text-[11px]">
                  <span className="text-[#667085]">
                    Sent: <strong>{tpl.stats.submitted}</strong> • Delivered:{' '}
                    <strong className="text-[#15803D]">{tpl.stats.delivered}</strong> • Sim:{' '}
                    <strong>{tpl.stats.simulated}</strong> • Fail:{' '}
                    <strong className="text-[#DC2626]">{tpl.stats.failed}</strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditTemplate(tpl);
                        setEditDltId(tpl.dltTemplateId || '');
                        setEditContent(tpl.approvedContent || '');
                        setEditEnabled(tpl.enabled);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1 font-bold text-[#344054] hover:border-[#101828]"
                    >
                      <Settings2 className="h-3 w-3" /> Map ID/Content
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTestModalTemplate(tpl);
                        const defaults: Record<string, string> = {};
                        tpl.variables.forEach((v) => {
                          if (v.type === 'NUM') defaults[v.name] = '123456';
                          else if (v.type === 'CBN') defaults[v.name] = '9876543210';
                          else if (v.type === 'URG')
                            defaults[v.name] = 'https://pathline.in/login?next=report';
                          else defaults[v.name] = 'Test Value';
                        });
                        setTestVars(defaults);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#101828] px-2.5 py-1 font-bold text-[#FFCC00] hover:bg-[#1F2937]"
                    >
                      <Send className="h-3 w-3" /> Authorized Test
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delivery Logs Table */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-[#101828]">
            Notification History &amp; Delivery Reports
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#667085]" />
              <input
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setPage(1);
                }}
                placeholder="Booking #, SMS ID, msgId..."
                className="h-8 rounded-xl border border-[#E5E7EB] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#FFCC00]"
              />
            </div>
            <select
              value={templateFilter}
              onChange={(e) => {
                setTemplateFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs"
            >
              <option value="">All Templates</option>
              {templates.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.key}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-xl border border-[#E5E7EB] bg-white px-2.5 text-xs"
            >
              <option value="">All Statuses</option>
              {Object.keys(SMS_STATUS_BADGE).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] uppercase text-[#667085]">
              <tr>
                <th className="p-3">Notification / Booking</th>
                <th className="p-3">Template</th>
                <th className="p-3">Masked Recipient</th>
                <th className="p-3">Provider / Msg ID</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#667085]">
                    No SMS records matching your filters.
                  </td>
                </tr>
              ) : (
                logs.map((row) => {
                  const st = SMS_STATUS_BADGE[row.status] ?? {
                    label: row.status,
                    cls: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
                  };
                  const canRetry =
                    !['SAMPLE_PICK_OTP', 'SAMPLE_DROP_OTP'].includes(row.templateKey) &&
                    ['FAILED', 'PERMANENT_FAILURE'].includes(row.status);
                  return (
                    <tr key={row.notificationId} className="hover:bg-[#FFFDF5]">
                      <td className="p-3">
                        <p className="font-mono font-bold text-[#101828]">{row.notificationId}</p>
                        <p className="text-[11px] text-[#667085]">
                          {row.bookingNumber || 'System / Test'} •{' '}
                          {new Date(row.createdAt).toLocaleString('en-IN')}
                        </p>
                      </td>
                      <td className="p-3">
                        <p className="font-bold text-[#101828]">{row.templateKey}</p>
                        <p className="text-[11px] text-[#667085]">{row.recipientRole}</p>
                      </td>
                      <td className="p-3 font-mono text-[#334155]">{row.maskedRecipient}</td>
                      <td className="p-3">
                        <p className="font-semibold text-[#101828]">{row.provider}</p>
                        <p className="font-mono text-[10px] text-[#667085]">
                          {row.providerMessageId || 'No Msg ID'}
                        </p>
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}
                        >
                          {st.label}
                        </span>
                        {row.sanitizedErrorMessage ? (
                          <p className="mt-1 max-w-[200px] text-[10px] text-[#DC2626]">
                            {row.sanitizedErrorMessage}
                          </p>
                        ) : null}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await api.getSmsDeliveryStatus(row.notificationId);
                                toast.info(`DLR Status: ${res.status || res.dlrRawStatus}`);
                                refreshAll();
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : 'DLR check failed');
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-bold text-[#334155] hover:border-[#101828]"
                          >
                            <Clock className="h-3 w-3" /> Check DLR
                          </button>
                          {canRetry ? (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await api.retrySmsNotification(row.notificationId);
                                  toast.success('Retry dispatched.');
                                  refreshAll();
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : 'Retry failed');
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FFCC00] px-2 py-1 text-[11px] font-bold text-[#101828]"
                            >
                              <RotateCcw className="h-3 w-3" /> Retry
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {pagination && pagination.pages > 1 ? (
          <div className="mt-3 flex items-center justify-between text-xs text-[#667085]">
            <span>
              Page {pagination.page} of {pagination.pages} ({pagination.total} records)
            </span>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Authorized Test Modal */}
      {testModalTemplate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[#101828]">
              <AlertTriangle className="h-4 w-4 text-[#B45309]" /> Authorized Test SMS:{' '}
              {testModalTemplate.dltTemplateName}
            </h3>
            <p className="mt-1 text-xs text-[#667085]">
              When live mode is enabled, only phone numbers in <code>SMS_TEST_ALLOWED_PHONES</code>{' '}
              are accepted.
            </p>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#344054]">
                  Test Mobile Number (10 digits)
                </label>
                <input
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs"
                />
              </div>
              {testModalTemplate.variables.map((v) => (
                <div key={v.name}>
                  <label className="mb-1 block text-xs font-bold text-[#344054]">
                    {v.name} ({v.type})
                  </label>
                  <input
                    value={testVars[v.name] ?? ''}
                    onChange={(e) =>
                      setTestVars((prev) => ({ ...prev, [v.name]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs"
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setTestModalTemplate(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={testSmsMut.isPending}
                onClick={() =>
                  testSmsMut.mutate({
                    templateKey: testModalTemplate.key,
                    recipientPhone: testPhone,
                    variables: testVars,
                  })
                }
              >
                {testSmsMut.isPending ? 'Sending...' : 'Send Test SMS'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Map DLT ID / Exact Content Modal */}
      {editTemplate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[#101828]">
              <CheckCircle2 className="h-4 w-4 text-[#0F766E]" /> Configure DLT Mapping:{' '}
              {editTemplate.dltTemplateName}
            </h3>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#344054]">
                  STPL / Smartping DLT Template ID
                </label>
                <input
                  value={editDltId}
                  onChange={(e) => setEditDltId(e.target.value)}
                  placeholder="Enter exact approved 19-digit DLT Template ID"
                  className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#344054]">
                  Exact Approved DLT Template Content
                </label>
                <textarea
                  rows={3}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  placeholder="Paste exact DLT content without altering punctuation or {#alp#}/{#num#} tags"
                  className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 font-mono text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                <input
                  type="checkbox"
                  checked={editEnabled}
                  onChange={(e) => setEditEnabled(e.target.checked)}
                />
                Template Enabled
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditTemplate(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={updateTemplateMut.isPending}
                onClick={() =>
                  updateTemplateMut.mutate({
                    key: editTemplate.key,
                    dltTemplateId: editDltId,
                    approvedContent: editContent,
                    enabled: editEnabled,
                  })
                }
              >
                Save DLT Mapping
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
