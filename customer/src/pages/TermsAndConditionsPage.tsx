import React from 'react';
import { LegalPolicyLayout, type LegalPolicySectionLink } from '../components/legal/LegalPolicyLayout';

const TERMS_SECTIONS: LegalPolicySectionLink[] = [
  { id: 'terms-1', label: '1. Core Conditions & Eligibility' },
  { id: 'terms-2', label: '2. Who May Use the Platform' },
  { id: 'terms-3', label: '3. Scope of Offerings & Diagnostics' },
  { id: 'terms-4', label: '4. Specialized Services' },
  { id: 'terms-5', label: '5. Billing, Cancellations & Refunds' },
  { id: 'terms-6', label: '6. Disclaimers, Liability & Indemnity' },
];

export const TermsAndConditionsPage: React.FC = () => (
  <LegalPolicyLayout
    seoTitle="Terms and Conditions | Pathline Diagnostics"
    seoDescription="Read the Platform Access & Service Agreement (Terms & Conditions) governing diagnostic bookings, sample collection, refunds, disclaimers, and arbitration."
    canonicalPath="/terms-and-conditions"
    documentTitle="Platform Access & Service Agreement"
    documentSubtitle="(Terms & Conditions)"
    sections={TERMS_SECTIONS}
  >
    <p className="rounded-xl border border-[#F3DC9A] border-l-4 border-l-[#FFC700] bg-[#FFFCF2] px-4 py-3 text-[14px] text-[#101828]">
      This document constitutes an electronic record under the Information Technology Act, 2000, as
      amended, and applicable statutory provisions governing electronic records. It is published in
      compliance with Applicable Laws—including the Consumer Protection (E-Commerce) Rules,
      2020—which mandate public disclosure of platform rules, privacy practices, and access
      conditions.
      Because this record is generated electronically by a computer system, no physical or digital
      signatures are required.
    </p>

    <p>
      Welcome to <strong className="font-bold text-[#101828]">PATTHLINE</strong>, operated via
      www.pathline.in (the &quot;Website&quot;) alongside any mobile app or digital interface built
      or procured by <strong className="font-bold text-[#101828]">PATHLINE DIAGNOSTIC LAB</strong>{' '}
      (collectively, the &quot;Platform&quot;). All materials on the Platform belong to PATHLINE
      DIAGNOSTIC LAB, registered at Doon Tent House Building, Near Sushila Tiwari Hospital,
      Dahariya, Haldwani, Uttarakhand – 263139, operating under the brand PATTHLINE (referred to as
      &quot;PATTHLINE,&quot; which includes its wholly owned subsidiaries, successors, and permitted
      assigns). PATTHLINE provides doorstep sample collection and diagnostic testing through a
      network of laboratories and phlebotomists.
    </p>

    <p>
      Accessing or using the Platform confirms that you have reviewed and accepted this Agreement,
      together with all referenced policies, guidelines, and rules. These terms govern your
      interaction with the Platform and your use of our Services. If you disagree with any part of
      these terms or future revisions, please discontinue using the Platform and Services.
    </p>

    <p>
      PATTHLINE may revise this Agreement or any accompanying policy (including the Privacy Policy)
      at its sole discretion without prior notice. Updates take effect immediately upon posting on
      the Platform. Continuing to use the Platform after changes are posted means you accept the
      revised terms; check back periodically to stay informed.
    </p>

    <section
      id="terms-1"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          1
        </span>
        <span>Core Conditions &amp; Eligibility</span>
      </h2>
      <p>
        Your use of the Platform, any transactions completed on it, and remotely hosted or managed
        Services are subject to these conditions, service-specific rules, disclaimers, and
        incorporated policies (together, the &quot;Agreement&quot;). This Agreement forms a binding
        legal contract between you (&quot;You,&quot; &quot;Your,&quot; or &quot;User&quot;) and{' '}
        <strong className="font-bold text-[#101828]">PATHLINE DIAGNOSTIC LAB (PATTHLINE)</strong>.
        Any person, business, or entity outside You and PATTHLINE is a &quot;Third Party.&quot;
      </p>
      <p>
        These conditions apply across all visits to the Platform, brand applications under
        PATTHLINE, and associated content, guidance, or offerings. Your access rights and any login
        credentials or document permissions are strictly personal and non-transferable. PATTHLINE
        may assign, transfer, or delegate any rights or obligations under this Agreement freely;
        the Agreement binds and benefits the parties&apos; heirs, successors, and permitted assigns.
      </p>
      <p>
        Promotions and special offers may be launched or withdrawn by PATTHLINE at any time. By
        engaging with the Platform, you agree to receive informational texts and promotional
        messages, understanding that marketing consent is not required to complete a purchase.
      </p>
    </section>

    <section
      id="terms-2"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          2
        </span>
        <span>Who May Use the Platform</span>
      </h2>
      <p>
        By accessing the Platform or requesting Services, you affirm that you have full legal
        capacity and authority to accept PATTHLINE&apos;s policies and comply with every condition
        stated here:
      </p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          You accept responsibility for all activity and transactions carried out under your name or
          account.
        </li>
        <li>
          You are at least 18 years old and legally competent to enter into a binding contract under
          applicable law.
        </li>
        <li>You will use the Services strictly in line with all relevant laws and regulations.</li>
      </ul>
    </section>

    <section
      id="terms-3"
      className="scroll-mt-28 space-y-4 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          3
        </span>
        <span>Scope of Offerings &amp; Diagnostics</span>
      </h2>

      <div className="space-y-3">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Available Offerings
        </h3>
        <p>
          Using the Platform allows you to request specific offerings depending on context
          (&quot;Services&quot;):
        </p>
        <ol className="list-decimal space-y-2 pl-6 marker:font-bold marker:text-[#101828]">
          <li>
            <strong className="font-bold text-[#101828]">Home Sample Collection:</strong> Doorstep
            collection of biological samples for diagnostic testing.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Center-Based Testing &amp; Scans:</strong>{' '}
            Diagnostic investigations, pathology tests, and imaging/scans at designated labs or
            centers.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Additional Platform Offerings:</strong> Any
            other goods or services made available through the Platform by the Company.
          </li>
        </ol>
        <p>
          PATTHLINE may alter the scope, structure, or pricing of any Service at its sole
          discretion, generally by posting updates on the Platform.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Diagnostic &amp; Lab Testing Rules
        </h3>
        <ul className="list-disc space-y-2.5 pl-6">
          <li>
            <strong className="font-bold text-[#101828]">Collection &amp; Center Visits:</strong>{' '}
            You may request doorstep collection by a trained phlebotomist or visit an active center
            where the test is offered. Certain scans or specialized procedures must be completed at
            designated centers or labs chosen by the Company.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">
              Booking Confirmation &amp; Reports:
            </strong>{' '}
            Order IDs, E-Health Package details, and scheduling updates are sent via SMS, email,
            phone, or WhatsApp. Reports are issued within stated timelines.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Non-Transferability:</strong> Bookings are
            strictly tied to the individual named at reservation; only that person may take the
            test at home or at a lab.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Pre-Test Preparation:</strong> Follow all
            preparation rules and pre-test instructions published on the Platform.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Clinical Correlation:</strong> Lab results
            must be reviewed with a qualified physician and should never be treated as a standalone
            basis for medical decisions.
          </li>
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Scheduling, Turnaround &amp; Delays
        </h3>
        <p>
          Samples are slated for the booked date, and slots may be rescheduled subject to
          availability. Delays outside PATTHLINE&apos;s reasonable control—including natural
          disasters, fires, floods, strikes, lockouts, lockdowns, curfews, civil unrest, epidemics,
          pandemics, public health restrictions, war, regulatory or government actions, technical
          outages, rallies, VIP movement, or severe weather—may affect collection timing. PATTHLINE
          will notify you of delays or cancellations; monitor your SMS, WhatsApp, and email for
          updates.
        </p>
        <ul className="list-disc space-y-2.5 pl-6">
          <li>
            <strong className="font-bold text-[#101828]">Waiting Window &amp; Partial Samples:</strong>{' '}
            A phlebotomist waits up to 15 minutes after arriving at the scheduled address. If a
            required sample (such as blood, urine, or stool) is not provided within 15 minutes and
            collection proceeds partially, uncollected tests are cancelled with no re-collection,
            resampling, or refund for those items. Before collection starts, you may request
            rescheduling of the full booking based on slot availability and applicable collection
            fees.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Report Timelines &amp; Emergencies:</strong>{' '}
            Turnaround times shared at booking are estimates, and certain tests take longer. Rare
            unforeseen events can delay report release, which you acknowledge and accept. Do not
            rely on these diagnostic Services for medical emergencies.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">
              Payment Prerequisite for Processing:
            </strong>{' '}
            Quoted turnaround times apply only after full payment is received. Samples are processed
            once payment clears; delays caused by late or incomplete payment rest with you.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Rescheduling After Confirmation:</strong>{' '}
            Requests to shift a confirmed slot depend on operational capacity and phlebotomist
            availability. Revised times are not guaranteed; if unavailable, the original slot
            stands. PATTHLINE is not liable for delays, routing constraints, missed collections, or
            scheduling limits caused by back-to-back bookings or operational factors.
          </li>
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Consumables &amp; Transportation Charges (C&amp;T Charges)
        </h3>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Discount codes do not apply to C&amp;T Charges.</li>
          <li>
            If an entire booking is rescheduled and C&amp;T Charges were already paid, they are not
            charged a second time.
          </li>
          <li>If a booking is only partially rescheduled, transportation charges apply again.</li>
          <li>
            If a resample order is raised due to sample rejection or SNR, C&amp;T Charges are
            waived, though adding a new person incurs extra consumable charges.
          </li>
          <li>If a phlebotomist creates a fresh booking while on-site, full C&amp;T Charges apply.</li>
          <li>
            Adding a test to an existing booking for the same person adds consumable charges only.
          </li>
          <li>Partial cancellation deducts only the consumable charge tied to the cancelled test.</li>
          <li>Eligible refunds also return applicable C&amp;T Charges.</li>
          <li>
            C&amp;T Charges do not apply to Radiology bookings, Vdoc consultations, Diet
            consultations, Surgery, or Herbved.
          </li>
          <li>Free-of-charge (FOC) bookings carry no C&amp;T Charges.</li>
          <li>
            PATTHLINE may waive C&amp;T Charges at its discretion during special requests, issues,
            or exigencies.
          </li>
        </ol>
      </div>
    </section>

    <section
      id="terms-4"
      className="scroll-mt-28 space-y-4 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          4
        </span>
        <span>Specialized Services</span>
      </h2>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Radiology Bookings
        </h3>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            You can reserve radiology tests via the Website or app through partner radiology
            laboratories.
          </li>
          <li>
            Choose an available center and time slot on the Platform, await confirmation, and visit
            the selected center at your chosen time.
          </li>
          <li>Reports are generated and issued by the partner lab.</li>
          <li>
            Booking a radiology service signals your explicit consent to use partner facilities and
            share your Personal Data with the selected partner lab.
          </li>
          <li>
            Any dispute or concern regarding a partner lab&apos;s report must be taken up directly
            with that partner lab; PATTHLINE carries no liability for partner report issues.
          </li>
        </ul>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Nutrition &amp; Diet Consultations
        </h3>
        <ul className="list-disc space-y-2 pl-6">
          <li>Book one-on-one sessions with a dietician through the Platform.</li>
          <li>
            Selecting this service gives your explicit consent for remote/online/telephonic
            consultation and sharing your Personal Data—including diagnostic reports—with the
            dietician.
          </li>
          <li>
            Appointment details are sent via email, SMS, phone call, or WhatsApp, and guidance is
            tailored to the information you share.
          </li>
          <li>
            Consultations are non-transferable and limited to the individual named on the booking.
          </li>
          <li>
            Diet guidance should be reviewed alongside a doctor&apos;s advice rather than used
            alone.
          </li>
        </ul>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Herbal Supplements
        </h3>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            Herbal supplements may be ordered on the Platform subject to these terms, with order IDs
            and delivery updates sent via email, SMS, phone, or WhatsApp within communicated
            timelines.
          </li>
          <li>Purchased herbal supplements cannot be returned.</li>
          <li>
            Shipments travel via third-party courier partners; their separate terms apply to
            transit.
          </li>
          <li>
            Items are strictly for personal use—reselling or redistributing products or samples is
            prohibited, and PATTHLINE may cancel or cap quantities without notice if it suspects a
            breach of these terms.
          </li>
          <li>
            Take herbal supplements only under medical guidance, and seek immediate medical care if
            any adverse reaction occurs.
          </li>
        </ul>
      </div>
    </section>

    <section
      id="terms-5"
      className="scroll-mt-28 space-y-4 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          5
        </span>
        <span>Billing, Cancellations, Refunds &amp; Retests</span>
      </h2>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Payments &amp; Promo Credits
        </h3>
        <ul className="list-disc space-y-2.5 pl-6">
          <li>
            PATTHLINE supports payments via credit cards (American Express, Visa, Mastercard), debit
            cards, cash cards, UPI, and net banking, as well as Cash on Delivery (COD) where
            offered.
          </li>
          <li>
            For COD refunds, PATTHLINE sends a refund link to your registered mobile number or email
            so funds can be routed to your bank account once you submit required details.
          </li>
          <li>
            Online-paid Services begin only after funds are realized by PATTHLINE, and payment flows
            may carry supplemental terms.
          </li>
          <li>
            If an item or package is priced inaccurately, PATTHLINE may decline or cancel the order
            even after confirmation or payment; any collected amount is refunded through the
            original payment channel within 7 to 14 working days with written notice.
          </li>
          <li>Modifying or cancelling an order after placement may incur charges set by PATTHLINE.</li>
          <li>
            You are responsible for all applicable fees, duties, taxes, levies, and charges, and
            PATTHLINE may revise Service fees at its sole discretion without prior notice.
          </li>
          <li>
            Payment processing is handled by third-party payment vendors under their own terms and
            privacy policies, which you accept by using their payment rails. PATTHLINE is not
            responsible for payment gateway glitches, defects, or disputes—those must be resolved
            with the payment vendor, while paying the fee remains your responsibility.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Promo Cash:</strong> First-time Platform
            logins may receive one-time promo cash where eligible. It cannot be transferred or
            exchanged, applies solely to health test discounts on PATTHLINE, and is governed by
            validity windows set by PATTHLINE, which may alter or end the offer without prior notice
            and holds final authority on related disputes.
          </li>
        </ul>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Personal Data &amp; Privacy
        </h3>
        <p>
          PATTHLINE may gather personal information—including sensitive personal data—to deliver
          facilitation Services such as appointment scheduling, keeping communication logs and data
          entered on the Platform across PATTHLINE or affiliate servers. Information may be used to
          deliver Services, notices, and promotional updates. You may decline to share requested
          data or withdraw consent anytime by writing to the contact address listed below, though
          withholding or revoking essential data may prevent access to the Platform or Services.
          Please also review the Privacy Policy.
        </p>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Rescheduling &amp; Cancellations
        </h3>
        <p>
          PATTHLINE may reschedule or cancel an appointment with prior notice. Scheduled times are
          indicative/analytical and can shift based on phlebotomist or specialist availability. You
          may also cancel or reschedule through Platform options. No liability attaches to PATTHLINE
          for rescheduling or cancellations caused by events beyond reasonable control (including
          force majeure, natural events, strikes, lockdowns, curfews, civil disturbances,
          epidemics/pandemics, government or regulatory shifts, outages, rallies, VIP movement, or
          weather). If PATTHLINE cancels or leaves a booking unconfirmed, you must request
          rescheduling within 7 days of cancellation or forfeit refund/cancellation rights on
          amounts paid. PATTHLINE is not liable for inconvenience or loss from rescheduling or
          cancellation and may refuse service at any time without stating reasons.
        </p>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Retesting &amp; Quality Review
        </h3>
        <ul className="list-disc space-y-2 pl-6">
          <li>Requests raised more than 30 days after testing will not be entertained.</li>
          <li>
            Comparisons against another lab&apos;s report are not accepted after 3 days, and
            analytes with high physiological variation are excluded.
          </li>
          <li>Once the quality team and customer confirm a retest schedule, that schedule is final.</li>
          <li>
            If test results show a discrepancy, the quality team performs a root cause analysis
            (RCA) and decides on next steps; retesting requires quality team approval, whose
            decision is final.
          </li>
          <li>
            Repeatedly raising the same concern after an RCA-backed resolution does not reopen the
            matter—the quality team&apos;s initial resolution stands as final.
          </li>
        </ul>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Refunds
        </h3>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            Refunds are granted only when the quality team&apos;s validation confirms a substantiated
            issue.
          </li>
          <li>
            For diagnostic Services, no refund applies after 7 days from payment. Written refund
            requests received within 7 days are credited back to the original payment method within
            up to 30 days of cancellation under PATTHLINE&apos;s Refund Policy.
          </li>
          <li>
            Herbal supplement orders cancelled before dispatch through approved Platform channels
            receive a full refund under the Refund Policy.
          </li>
          <li>
            Approved refunds are processed within 30 working days once all conditions are
            satisfied—via the original payment method for online payments, or via bank transfer
            (IMPS/NEFT) or cheque for offline payments.
          </li>
        </ul>
      </div>
    </section>

    <section
      id="terms-6"
      className="scroll-mt-28 space-y-4 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          6
        </span>
        <span>Disclaimers, Liability &amp; Indemnity</span>
      </h2>

      <div className="space-y-3">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Platform Disclaimers &amp; Limitation of Liability
        </h3>
        <p>
          Content and information on the Platform are provided &quot;AS IS&quot; and &quot;AS
          AVAILABLE,&quot; without warranties of any kind—express or implied—including
          merchantability, fitness for a particular purpose, or non-infringement. PATTHLINE does not
          warrant that Platform materials are accurate, complete, or current, that access will be
          uninterrupted or error-free, that defects will be fixed, or that servers and Services are
          free of viruses or harmful code, nor does it guarantee regional availability of listed
          offerings. To the fullest extent permitted by law, your sole remedy for dissatisfaction or
          defects is to stop using the Services.
        </p>
        <p>
          PATTHLINE has no liability for personal harm, damage, or loss to hardware, data, records,
          or business arising from Platform content or omissions, nor for:
        </p>
        <ul className="list-disc space-y-2 pl-6">
          <li>
            Booking delays or failures caused by network congestion or dropped mobile/internet
            connectivity.
          </li>
          <li>
            Unauthorized access to, use of, or alteration of your data or transmissions during
            interaction with PATTHLINE.
          </li>
          <li>Inconvenience stemming from information reached via external links.</li>
          <li>
            Inconvenience from late arrivals, rescheduling, cancelled appointments, fee differences,
            or related disruptions.
          </li>
          <li>
            Errors, omissions, inaccuracies, gaps, unsuitability, or negligence in how Services or
            reports are delivered.
          </li>
          <li>Outcomes tied to choices you make using Platform information.</li>
          <li>Loss or injury connected to procuring, compiling, or delivering materials.</li>
          <li>Actions taken or skipped based on material shown on the Platform.</li>
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          No Medical Advice or Doctor-Patient Relationship
        </h3>
        <p>
          Nothing on the Platform—whether shared by PATTHLINE, employees, contractors, partners,
          sponsors, advertisers, or licensors—constitutes medical advice, diagnosis, treatment, or
          the practice of medicine. Content is strictly for general information and booking
          coordination. Never ignore, delay, or bypass professional medical care because of
          something seen on the Platform, and never use the Platform for emergencies. Relying on
          Platform information is entirely at your own risk, and PATTHLINE does not endorse specific
          tests, doctors, procedures, or opinions.
        </p>
        <p>
          Using the Platform—including test search tools, links, or referrals to labs, specialists,
          or doctors—does not establish a doctor-patient relationship. PATTHLINE makes no guarantees
          regarding practitioners&apos; or labs&apos; credentials, skill, quality, or availability,
          is not responsible for missed/cancelled appointments or related injuries, and advises you
          to verify diagnostic centers independently by phone. Any arrangement with a third party or
          diagnostic center is strictly between you and that party on a principal-to-principal
          basis.
        </p>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Indemnity
        </h3>
        <ol className="list-decimal space-y-2 pl-6">
          <li>
            You agree to indemnify, defend, and hold harmless PATTHLINE and its directors, officers,
            employees, representatives, agents, shareholders, and affiliates (&quot;Indemnified
            Parties&quot;) upon demand against all losses, claims, demands, expenses, or
            damages—actual or anticipated—arising from:
            <ul className="mt-2 list-[circle] space-y-1.5 pl-6">
              <li>(i) your use of the Platform or Services, or</li>
              <li>(ii) any breach by you of this Agreement.</li>
            </ul>
          </li>
        </ol>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Limitation of Liability and Indemnification
        </h3>
        <ul className="list-disc space-y-2.5 pl-6">
          <li>
            <strong className="font-bold text-[#101828]">Regulatory Non-Compliance:</strong> Any
            violation of applicable statutes, rules, legal mandates, or regulatory standards
            committed by You while accessing or utilizing the Website and/or Services.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Notice of Potential Claims:</strong> The
            Protected Parties will inform You as promptly as reasonably possible regarding any event
            that may give rise to legal liability. A delay or failure by the Protected Parties to
            issue such notice shall not forfeit their legal rights or prevent them from taking
            good-faith defensive actions to shield themselves from potential penalties or
            liabilities.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Exclusion and Cap on Liability:</strong> To
            the maximum extent permitted by governing law, neither the Company nor its executives,
            directors, staff, agents, representatives, shareholders, affiliates, or service delivery
            partners (collectively referred to as the &quot;Covered Entities&quot;) shall be held
            responsible for any direct, indirect, incidental, special, consequential, punitive, or
            exemplary losses—including lost business opportunities—resulting from Your use of, or
            inability to access, the Website, its materials, features, information, or Services,
            even if advised of the possibility of such damages and regardless of negligence. In any
            event, the Company’s total cumulative financial responsibility to You for all claims,
            losses, or legal actions (whether under contract, tort, negligence, or otherwise)
            connected to these Terms or Your use of the Website and Services shall strictly not
            exceed the total amount paid by You for the specific Service giving rise to the dispute.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">User Indemnification:</strong> You agree to
            defend, reimburse, and shield the Company, along with its affiliates, directors,
            officers, staff, advisors, licensors, and agents, against all third-party demands,
            losses, liabilities, damages, and expenses (including reasonable legal fees) stemming
            from Your access to or use of the Website, Your breach of these Terms, or Your violation
            of any proprietary or legal rights belonging to the Company or any third party. The
            Company will notify You promptly of any such demand, and You agree to provide full
            cooperation at Your own cost in defending against it. This indemnification duty applies
            in full to all claims arising from Your negligence, default, or non-performance under
            these Terms.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">
              Third-Party Conduct and Remedies:
            </strong>{' '}
            The Company bears zero responsibility for any unlawful, defamatory, or offensive
            behavior exhibited by any user or customer. Should You be dissatisfied with any Services
            offered, Your sole recourse is to contact the respective diagnostic laboratory directly
            and/or cease using the Website and its listed Services.
          </li>
        </ul>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          Proprietary Rights and Content Ownership
        </h3>
        <ul className="list-disc space-y-2.5 pl-6">
          <li>
            <strong className="font-bold text-[#101828]">Copyright Enforcement Policy:</strong> The
            Company maintains a strict policy to address and prevent unauthorized copyright
            infringement across its digital properties.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Takedown and Account Suspension:</strong>{' '}
            If the Company determines in good faith that any material hosted, uploaded, or
            distributed via the Website or Services by users, members, content contributors,
            affiliates, or advertisers infringes upon copyright laws, it will issue an official
            infringement notice, remove the contested material, and terminate Services for the
            offending party.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Legal Recourse:</strong> Should an
            offending party fail to comply with an infringement notice, the Company reserves the
            full right to initiate formal legal proceedings in a court of competent jurisdiction to
            enforce its rights.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Ownership of Platform Materials:</strong>{' '}
            All workflows, processes, text, graphics, visual and user interfaces, audio, music
            (where applicable), artwork, and software code (collectively, the &quot;Platform
            Materials&quot;), as well as their arrangement, design, structure, look and feel, and
            coordination, are exclusively owned and managed by the Company and are safeguarded under
            applicable copyright, patent, trademark, and proprietary laws.{' '}
            <em>(Note: Duplicate clause removed for clarity).</em>
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Exclusive Intellectual Property:</strong>{' '}
            Unless expressly stated otherwise or identified as third-party property, the Company
            retains sole ownership, title, and interest in its brand trademarks and the
            Website—encompassing all copyrights, patents, utility models, designs, trade secrets,
            know-how, pending inventions, goodwill, source code, meta tags, databases, icons, text,
            graphics, and hyperlinks.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Restrictions on Use:</strong> Except where
            explicitly authorized under these Terms, You acknowledge and agree not to duplicate,
            republish, upload, display, translate, transmit, reproduce, or distribute any Platform
            Materials across any medium without securing prior written consent from the Company or
            the respective third-party rights holder.
          </li>
        </ul>
      </div>

      <div className="space-y-2.5">
        <h3 className="border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
          General Provisions
        </h3>
        <ul className="list-disc space-y-2.5 pl-6">
          <li>
            <strong className="font-bold text-[#101828]">Service Modifications:</strong> The Company
            retains the unilateral right to pause, modify, or discontinue all or any portion of its
            Services at any time without prior warning and without incurring any liability to You.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Applicable Law and Arbitration:</strong>{' '}
            These Terms and any disputes arising from Your use of the Website or Services shall be
            governed by the laws of India, with the courts of Gurugram, Haryana, and New Delhi
            holding exclusive jurisdiction. Any unresolved dispute shall be referred to a mutually
            appointed independent sole arbitrator in accordance with the Arbitration and
            Conciliation Act, 1996 (as amended). The seat of arbitration shall be Gurugram, Haryana,
            or New Delhi, and all proceedings shall be conducted exclusively in English.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Continuing Obligations:</strong> Termination
            or deactivation of Your account or profile shall not extinguish provisions that by their
            nature are meant to endure—including, without limitation, clauses governing covenants,
            indemnification, limitation of liability, proprietary rights, and dispute resolution.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Transfer of Rights:</strong> The Company
            may transfer or assign its rights and duties under these Terms to any third party at its
            sole discretion without notifying You beforehand. Conversely, You may not assign,
            sublicense, or transfer any of Your rights or obligations to another party without
            obtaining prior written approval from the Company.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Enforceability of Remaining Terms:</strong>{' '}
            If a court or tribunal declares any specific clause of these Terms invalid or
            unenforceable, that determination will not affect the validity of the remaining
            provisions, which will continue in full legal force.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">No Implied Waiver:</strong> Any delay or
            failure by the Company to enforce a right or remedy under these Terms shall not be
            interpreted as a formal waiver of that right or remedy in the future.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">Unforeseen Events (Force Majeure):</strong>{' '}
            The Company shall be excused from fulfilling its obligations under these Terms if
            performance is delayed or prevented, in whole or in part, by events beyond its
            reasonable control—including natural disasters, fires, floods, labor strikes, lockouts,
            lockdowns, curfews, civil unrest, riots, epidemics, pandemics, public health
            restrictions, armed conflict, war, shifts in laws or government regulations, or technical
            failures. Contractual duties shall remain suspended for the duration of such events.
          </li>
          <li>
            <strong className="font-bold text-[#101828]">
              Customer Support and Grievances:
            </strong>{' '}
            The Company is committed to resolving user concerns and complaints efficiently. You may
            contact our dedicated Grievance Redressal Desk via the telephone number listed on the
            Website or by sending an email to the designated support address.
          </li>
        </ul>
      </div>
    </section>
  </LegalPolicyLayout>
);
