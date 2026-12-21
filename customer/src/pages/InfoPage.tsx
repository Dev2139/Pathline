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
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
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

const FAQS = [
  {
    q: 'How do I book a test?',
    a: 'Search for a diagnostic test or health package, compare eligible partner laboratories in your area, add your selection to the cart, choose a patient profile and home collection slot, and confirm your booking.',
  },
  {
    q: 'Can I choose my laboratory?',
    a: 'Yes. Pathline is a multi-laboratory marketplace. You can compare participating laboratories by price, included parameters, report turnaround and verified accreditation before selecting one.',
  },
  {
    q: 'How does home collection work?',
    a: 'Once your booking is confirmed, a qualified collection professional is assigned to visit your address during your chosen time slot, verify your booking details, collect the sample and deliver it to your selected laboratory.',
  },
  {
    q: 'How do I prepare for my test?',
    a: 'Fasting and preparation instructions are displayed on every test and package page as well as in your booking summary so you know whether fasting is required prior to sample collection.',
  },
  {
    q: 'When will my report be available and who can access it?',
    a: 'Turnaround times vary by test and laboratory. Once the laboratory validates and releases your report, it becomes available exclusively in the My Reports section of your authenticated Pathline account.',
  },
  {
    q: 'Who can view my medical reports?',
    a: 'Only the patient or an explicitly authorized family representative in your account can access your encrypted medical reports.',
  },
  {
    q: 'Can I book for a family member or cancel a booking?',
    a: 'Yes, you can add family member profiles in your account and book on their behalf. Eligible bookings can be rescheduled or cancelled prior to sample collection in accordance with the Cancellation Policy.',
  },
];

export const FaqPage: React.FC = () => (
  <MainLayout>
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
      <h1 className="text-3xl font-extrabold text-[#101828]">Frequently Asked Questions</h1>
      <p className="mt-2 text-sm text-[#667085]">
        Answers to common questions about {BRAND.name} bookings, sample collection, and reports.
      </p>
      <div className="mt-6 space-y-3">
        {FAQS.map((item, idx) => (
          <AccordionItem key={item.q} defaultOpen={idx === 0} question={item.q} answer={item.a} />
        ))}
      </div>
    </div>
  </MainLayout>
);
