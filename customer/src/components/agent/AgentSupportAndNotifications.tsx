import React, { useState } from 'react';
import { Bell, Check, CheckCheck, Headset, PhoneCall, Send } from 'lucide-react';
import { toast } from 'sonner';
import { EnterpriseBadge } from '@pathline/shared-ui';
import { agentPortalService } from '../../services/agentPortalService';
import type {
  AgentNotificationDto,
  AgentProfileDto,
  AgentSupportTicketDto,
} from '../../types/agent';

export const AgentSupportDeskView: React.FC<{
  profile?: AgentProfileDto | null;
  tickets: AgentSupportTicketDto[];
  onTicketCreated: () => void;
}> = ({ profile, tickets, onTicketCreated }) => {
  const [category, setCategory] = useState('Urgent Sample Pickup / Delivery Problem');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('HIGH');
  const [bookingReference, setBookingReference] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await agentPortalService.createSupportTicket({
        category,
        priority,
        bookingReference: bookingReference.trim() || undefined,
        subject: subject.trim() || category,
        description: description.trim(),
      });
      toast.success('Priority message sent to Operations Admin Desk.');
      setBookingReference('');
      setSubject('');
      setDescription('');
      onTicketCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#101828]">
          <Headset className="h-5 w-5 text-[#0F766E]" /> Field Operations &amp; Admin Support Desk
        </h2>
        <p className="text-xs text-[#667085]">
          Send priority tickets directly to Operations Admin (average response time: &lt; 15 mins).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm lg:col-span-7"
        >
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
              <span className="font-bold text-[#101828]">{profile?.agent?.phone ?? 'Verified'}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-[#667085]">Email</span>
              <span className="truncate font-bold text-[#101828]">
                {profile?.user?.email ?? 'On file'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#344054]">Issue Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828]"
              >
                <option value="Urgent Sample Pickup / Delivery Problem">
                  Urgent Sample Pickup / Delivery Problem
                </option>
                <option value="Patient PIN / Verification Issue">
                  Patient PIN / Verification Issue
                </option>
                <option value="Barcode / Vacutainer Stock Issue">
                  Barcode / Vacutainer Stock Issue
                </option>
                <option value="Wallet / Payout Inquiry">Wallet / Payout Inquiry</option>
                <option value="App / Route Issue">App / Route Issue</option>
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
              placeholder="Explain your situation in detail so the Operations team can resolve it immediately..."
              className="w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs text-[#101828]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
              <PhoneCall className="h-3.5 w-3.5" /> 24/7 Helpline: +91 9990819010
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {submitting ? 'Sending...' : 'Send to Admin Team'}
            </button>
          </div>
        </form>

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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-bold text-[#344054] hover:border-[#FFCC00]"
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
                n.isRead ? 'border-[#E4E7EC] bg-white' : 'border-[#FFCC00] bg-[#FFFDF5]'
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
                    className="rounded-xl border border-[#E4E7EC] px-3 py-1.5 text-xs font-bold text-[#101828] hover:border-[#FFCC00]"
                  >
                    View Queue
                  </button>
                ) : null}
                {!n.isRead ? (
                  <button
                    type="button"
                    onClick={() => onMarkRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#101828] px-3 py-1.5 text-xs font-bold text-[#FFCC00]"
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
