import React, { useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Headset,
  PhoneCall,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { agentPortalService } from '../../services/agentPortalService';
import type {
  AgentNotificationDto,
  AgentProfileDto,
  AgentSupportTicketDto,
} from '../../types/agent';
import { WhatsAppIcon, buildAgentSupportLinks } from './AgentSupportActions';

export const AGENT_SUPPORT_CATEGORIES = [
  'Urgent Sample Pickup / Delivery Problem',
  'Patient Verification / OTP Issue',
  'Sample Collection Issue',
  'Laboratory Handover Issue',
  'Wallet / Payout Issue',
  'Booking / Assignment Issue',
  'Territory Access Issue',
  'Technical / Application Issue',
  'Other',
] as const;

interface SupportFormProps {
  profile?: AgentProfileDto | null;
  support?: { phone?: string; whatsapp?: string; availability?: string };
  onTicketCreated: (ticket: AgentSupportTicketDto) => void;
  onCancel?: () => void;
}

const SupportTicketForm: React.FC<SupportFormProps> = ({
  profile,
  support,
  onTicketCreated,
  onCancel,
}) => {
  const [category, setCategory] = useState<string>(AGENT_SUPPORT_CATEGORIES[0]);
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('HIGH');
  const [bookingReference, setBookingReference] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<AgentSupportTicketDto | null>(null);

  const supportLinks = buildAgentSupportLinks(support);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const created = await agentPortalService.createSupportTicket({
        category,
        priority,
        bookingReference: bookingReference.trim() || undefined,
        subject: subject.trim() || category,
        description: description.trim(),
      });
      setSubmittedTicket(created);
      toast.success(`Ticket ${created.ticketNumber} sent to Operations Admin Desk.`);
      setBookingReference('');
      setSubject('');
      setDescription('');
      onTicketCreated(created);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#F8FAFC] p-3 text-xs sm:grid-cols-3">
        <div>
          <span className="block text-[10px] font-bold uppercase text-[#667085]">
            Technician Name
          </span>
          <span className="font-bold text-[#101828]">
            {profile?.agent?.fullName ?? profile?.user?.fullName ?? 'Collection Partner'}
          </span>
        </div>
        <div>
          <span className="block text-[10px] font-bold uppercase text-[#667085]">Mobile</span>
          <span className="font-bold text-[#101828]">
            {profile?.agent?.phone ?? profile?.user?.phone ?? 'Verified'}
          </span>
        </div>
        <div>
          <span className="block text-[10px] font-bold uppercase text-[#667085]">Email</span>
          <span className="block truncate font-bold text-[#101828]">
            {profile?.user?.email ?? 'On file'}
          </span>
        </div>
      </div>

      {submittedTicket ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
          <div>
            <p className="font-extrabold">
              Ticket {submittedTicket.ticketNumber} submitted to Operations Admin
            </p>
            <p className="mt-0.5 text-[11px]">
              Status: {submittedTicket.status} • Category: {submittedTicket.category}
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#344054]">Issue Category *</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
          >
            {AGENT_SUPPORT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#344054]">
            Related Order / Booking ID (Optional)
          </label>
          <input
            type="text"
            value={bookingReference}
            onChange={(e) => setBookingReference(e.target.value)}
            placeholder="e.g. PL-2026-10842"
            className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#344054]">Subject *</label>
          <input
            type="text"
            required
            minLength={3}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Short summary of operational issue"
            className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#344054]">Priority</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as typeof priority)}
            className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
          >
            <option value="URGENT">URGENT</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-[#344054]">
          Describe Your Issue / Message *
        </label>
        <textarea
          required
          minLength={10}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain your situation in detail so the Operations team can assist..."
          className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E4E7EC] px-4 py-2.5 text-xs font-bold text-[#344054]"
          >
            Close
          </button>
        ) : null}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" /> {submitting ? 'Sending...' : 'Send to Admin Team'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] pt-3 text-xs">
        <span className="font-semibold text-[#475467]">{supportLinks.availability}</span>
        <div className="flex flex-wrap items-center gap-2">
          {supportLinks.telHref ? (
            <a
              href={supportLinks.telHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1.5 font-bold text-[#101828] hover:border-[#FDEC00]"
            >
              <PhoneCall className="h-3.5 w-3.5 text-[#0F766E]" /> Call {supportLinks.displayPhone}
            </a>
          ) : null}
          {supportLinks.whatsappHref ? (
            <a
              href={supportLinks.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-1.5 font-bold text-white hover:bg-[#15803D]"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp Support
            </a>
          ) : null}
        </div>
      </div>
    </form>
  );
};

export const AgentSupportDeskModal: React.FC<{
  open: boolean;
  onClose: () => void;
  profile?: AgentProfileDto | null;
  support?: { phone?: string; whatsapp?: string; availability?: string };
  tickets: AgentSupportTicketDto[];
  onTicketCreated: () => void;
}> = ({ open, onClose, profile, support, tickets, onTicketCreated }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Field Operations & Admin Support Desk"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E4E7EC] pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-heading text-lg font-extrabold text-[#101828]">
              <Headset className="h-5 w-5 text-[#0F766E]" /> Field Operations &amp; Admin Support
              Desk
            </h3>
            <p className="mt-0.5 text-xs text-[#667085]">
              Submit operational, verification, handover, or payout issues directly to Pathline
              Operations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-[#667085] hover:bg-[#F8FAFC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <SupportTicketForm
          profile={profile}
          support={support}
          onTicketCreated={() => onTicketCreated()}
          onCancel={onClose}
        />

        {tickets.length > 0 ? (
          <div className="mt-5 border-t border-[#E4E7EC] pt-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#667085]">
              Recent Tickets ({tickets.length})
            </h4>
            <div className="mt-2 space-y-2">
              {tickets.slice(0, 3).map((t) => (
                <div
                  key={t._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#101828]">{t.ticketNumber}</span>{' '}
                    <span className="font-semibold text-[#344054]">{t.subject}</span>
                  </div>
                  <EnterpriseBadge tone={t.status === 'RESOLVED' ? 'success' : 'warning'}>
                    {t.status}
                  </EnterpriseBadge>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const AgentSupportDeskView: React.FC<{
  profile?: AgentProfileDto | null;
  support?: { phone?: string; whatsapp?: string; availability?: string };
  tickets: AgentSupportTicketDto[];
  onTicketCreated: () => void;
}> = ({ profile, support, tickets, onTicketCreated }) => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
          <Headset className="h-5 w-5 text-[#0F766E]" /> Field Operations &amp; Admin Support Desk
        </h2>
        <p className="text-xs text-[#667085]">
          Send priority tickets directly to Operations Admin and track resolution status.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7">
          <SupportTicketForm
            profile={profile}
            support={support}
            onTicketCreated={() => onTicketCreated()}
          />
        </div>

        <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="font-heading text-base font-extrabold text-[#101828]">
            Submitted Tickets ({tickets.length})
          </h3>
          {tickets.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#667085]">No support tickets raised yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {tickets.map((t) => (
                <div
                  key={t._id}
                  className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#101828]">{t.ticketNumber}</span>
                    <EnterpriseBadge tone={t.status === 'RESOLVED' ? 'success' : 'warning'}>
                      {t.status}
                    </EnterpriseBadge>
                  </div>
                  <p className="mt-1 font-bold text-[#101828]">{t.subject}</p>
                  <p className="mt-0.5 text-[#475467]">{t.description}</p>
                  <p className="mt-1 text-[11px] text-[#667085]">
                    {t.category} • {new Date(t.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export const AgentNotificationsView: React.FC<{
  notifications: AgentNotificationDto[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigateSection: (section: string) => void;
}> = ({ notifications, onMarkRead, onMarkAllRead, onNavigateSection }) => {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
            <Bell className="h-5 w-5 text-[#0F766E]" /> Dispatch &amp; Operational Notifications
          </h2>
          <p className="text-xs text-[#667085]">
            {unreadCount} unread dispatch, handover, and payout alerts.
          </p>
        </div>

        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#344054] hover:border-[#FDEC00]"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#0F766E]" /> Mark All Read
          </button>
        ) : null}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#667085]">
          All caught up! No notifications right now.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
                n.isRead ? 'border-[#E4E7EC] bg-white' : 'border-[#FDEC00] bg-[#FFFDF5]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <EnterpriseBadge tone={n.isRead ? 'neutral' : 'yellow'}>
                    {n.category.replace(/_/g, ' ')}
                  </EnterpriseBadge>
                  <span className="text-[11px] text-[#667085]">
                    {new Date(n.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-[#101828]">{n.title}</p>
                <p className="mt-0.5 text-xs text-[#475467]">{n.message}</p>
              </div>

              <div className="flex items-center gap-2">
                {n.tab === 'assignments' ? (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('assignments')}
                    className="rounded-xl border border-[#E4E7EC] px-3 py-1.5 text-xs font-bold text-[#101828] hover:border-[#FDEC00]"
                  >
                    View Queue
                  </button>
                ) : null}
                {!n.isRead ? (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#101828] px-3 py-1.5 text-xs font-bold text-[#FDEC00]"
                  >
                    <Check className="h-3.5 w-3.5" /> Read
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
