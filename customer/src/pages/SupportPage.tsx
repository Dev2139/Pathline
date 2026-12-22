import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { HelpCircle, Mail, PhoneCall } from 'lucide-react';
import { toast } from 'sonner';
import { MainLayout } from '../layouts/MainLayout';
import { StatusBadge, YellowButton } from '../components/ui/Primitives';
import { marketplaceService } from '../services/marketplaceService';
import { BRAND } from '../config/brand';

export const SupportPage: React.FC = () => {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('Booking & Collection');
  const { data: tickets = [] } = useQuery({
    queryKey: ['support-tickets'],
    queryFn: () => marketplaceService.getSupportTickets(),
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      toast.error('Please enter a support subject.');
      return;
    }
    toast.success('Support ticket submitted (Demo)');
    setSubject('');
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-16">
        <div className="rounded-[20px] border border-[#FDE68A] bg-[#FFF9E5] p-6 sm:p-10">
          <h1 className="text-3xl font-extrabold text-[#101828]">Help & Support Centre</h1>
          <p className="mt-2 text-sm text-[#344054]">
            Need help with a booking, sample collection, payment, or private report access?
          </p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm font-semibold text-[#101828]">
            <a href={BRAND.supportTelHref} className="inline-flex items-center gap-2 hover:text-[#A16207]">
              <PhoneCall className="h-4 w-4 text-[#A16207]" /> {BRAND.supportPhone}
            </a>
            <a href={`mailto:${BRAND.supportEmail}`} className="inline-flex items-center gap-2 hover:text-[#A16207]">
              <Mail className="h-4 w-4 text-[#A16207]" /> {BRAND.supportEmail}
            </a>
            <a href={`mailto:${BRAND.csEmail}`} className="inline-flex items-center gap-2 hover:text-[#A16207]">
              <Mail className="h-4 w-4 text-[#A16207]" /> {BRAND.csEmail}
            </a>
            <a href={`mailto:${BRAND.grievanceEmail}`} className="inline-flex items-center gap-2 hover:text-[#A16207]">
              <Mail className="h-4 w-4 text-[#A16207]" /> {BRAND.grievanceEmail}
            </a>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-6"
          >
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#101828]">
              <HelpCircle className="h-5 w-5 text-[#A16207]" />
              Create Support Ticket
            </h2>
            <div>
              <label htmlFor="tkt-cat" className="block text-xs font-semibold text-[#344054]">
                Category
              </label>
              <select
                id="tkt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 text-sm"
              >
                <option>Booking & Collection</option>
                <option>Report Availability</option>
                <option>Payments & Refunds</option>
                <option>Account & Privacy</option>
              </select>
            </div>
            <div>
              <label htmlFor="tkt-sub" className="block text-xs font-semibold text-[#344054]">
                Subject
              </label>
              <input
                id="tkt-sub"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Briefly describe your issue..."
                className="mt-1.5 h-11 w-full rounded-xl border border-[#E4E7EC] px-3 text-sm"
              />
            </div>
            <YellowButton type="submit">Submit Ticket</YellowButton>
          </form>

          <div className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-white p-6 lg:col-span-6">
            <h2 className="text-lg font-bold text-[#101828]">Your Recent Tickets</h2>
            {tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-[#E4E7EC] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#A16207]">{t.ticketNumber}</span>
                  <StatusBadge tone="success">{t.status}</StatusBadge>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#101828]">{t.subject}</p>
                <p className="text-xs text-[#667085]">{t.category} • {t.createdAt}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
