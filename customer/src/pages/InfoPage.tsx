import React from 'react';
import { MainLayout } from '../layouts/MainLayout';
import { AccordionItem } from '../components/ui/Primitives';
import { BRAND } from '../config/brand';

export const InfoPage: React.FC<{
  title: string;
  subtitle: string;
  sections: Array<{ heading: string; content: string }>;
}> = ({ title, subtitle, sections }) => (
  <MainLayout>
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
      <div className="border-b border-[#E4E7EC] pb-6">
        <h1 className="text-3xl font-extrabold text-[#101828]">{title}</h1>
        <p className="mt-2 text-sm text-[#667085]">{subtitle}</p>
      </div>
      <div className="mt-8 space-y-6">
        {sections.map((s) => (
          <section key={s.heading} className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="text-lg font-bold text-[#101828]">{s.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#344054]">{s.content}</p>
          </section>
        ))}
      </div>
    </div>
  </MainLayout>
);

export const FaqPage: React.FC = () => (
  <MainLayout>
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-extrabold text-[#101828]">Frequently Asked Questions</h1>
      <p className="mt-2 text-sm text-[#667085]">
        Answers to common questions about {BRAND.name} bookings, sample collection, and reports.
      </p>
      <div className="mt-6 space-y-3">
        <AccordionItem
          defaultOpen
          question="How does doorstep sample collection work?"
          answer="Once you book a slot, a qualified phlebotomist visits your address, verifies your booking OTP, collects the sample in barcoded vials, and transports it to your chosen partner laboratory."
        />
        <AccordionItem
          question="Who can view my medical reports?"
          answer="Only the patient or an explicitly authorized family representative in your account can access your encrypted medical reports."
        />
        <AccordionItem
          question="Can I cancel or reschedule a booking?"
          answer="Yes, bookings can be rescheduled or cancelled prior to sample collection from My Bookings."
        />
      </div>
    </div>
  </MainLayout>
);
