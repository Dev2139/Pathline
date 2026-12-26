import React from 'react';
import { LegalPolicyLayout, type LegalPolicySectionLink } from '../components/legal/LegalPolicyLayout';

const PHLEBO_SECTIONS: LegalPolicySectionLink[] = [
  { id: 'phlebo-1', label: 'I. Definitions' },
  { id: 'phlebo-2', label: 'II. Information We Collect' },
  { id: 'phlebo-3', label: 'III. How We Use & Share' },
  { id: 'phlebo-4', label: 'IV. How We Protect Info' },
  { id: 'phlebo-5', label: 'V. Your Rights' },
  { id: 'phlebo-6', label: 'VI. Connectivity With Sites' },
  { id: 'phlebo-7', label: 'VII. Changes to Policy' },
  { id: 'phlebo-8', label: 'VIII. Contact Us' },
];

export const PhleboPortalPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    seoTitle="Phlebo & Lab Portal Policy | Pathline Diagnostics"
    seoDescription="Read the official Phlebo & Lab Portal Policy for Pathline Diagnostic Lab internal phlebotomists, runners, and portal users."
    canonicalPath="/phlebo-portal-policy"
    documentTitle="PHLEBO POLICY"
    documentSubtitle="Phlebo & Lab Portal Policy"
    sections={PHLEBO_SECTIONS}
  >
    <p className="rounded-xl border border-[#F3DC9A] border-l-4 border-l-[#FDEC00] bg-[#FFFCF2] px-4 py-3 text-[14px] text-[#101828]">
      <strong className="font-bold text-[#101828]">Pathline Diagnostic Lab / PATHLINE</strong> (the
      “Company”) is committed to maintaining robust privacy protections for its users (internal as
      well as external). Our Privacy Policy (“Privacy Policy”) is designed to help you understand how
      we collect, use, and safeguard the information you provide to us and to assist you in making
      informed decisions when using our Service.
    </p>

    <section
      id="phlebo-1"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          I
        </span>
        <span>I. DEFINITIONS</span>
      </h2>
      <ul className="list-disc space-y-2.5 pl-6">
        <li>
          <strong className="font-bold text-[#101828]">“Site”</strong> refers to the Company’s
          website, which can be accessed at{' '}
          <a
            href="https://www.pathline.com"
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-semibold text-[#A16207] underline decoration-[#FDEC00] hover:text-[#101828]"
          >
            https://www.pathline.com
          </a>
          .
        </li>
        <li>
          <strong className="font-bold text-[#101828]">“Phlebo Web Portal”</strong> (or{' '}
          <strong className="font-bold text-[#101828]">“Web Portal”</strong>) refers to the
          Company’s device-responsive web application accessed via standard web browsers on Android
          and iOS devices, used exclusively by our Phlebotomists and Runners.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">
            “We”, “us”, “our”, “Organization”,
          </strong>{' '}
          and <strong className="font-bold text-[#101828]">“PATHLINE”</strong> refer to the Company
          – <strong className="font-bold text-[#101828]">Pathline Diagnostic Lab</strong>.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">“Service”</strong> refers to the Company’s
          services accessed via the Phlebo Web Portal, through which phlebotomists can:
          <ul className="mt-2 list-[circle] space-y-1.5 pl-6">
            <li>
              Fulfill sample collection services assigned to them through portals owned or operated
              by us.
            </li>
            <li>Initiate sample handovers to or from fellow phlebotomists.</li>
            <li>
              Contact customers using the Phlebo Web Portal for quick and seamless coordination.
            </li>
            <li>
              Collect relevant patient/consumer details (such as patient history, last meal time,
              etc.).
            </li>
            <li>Receive operational and technical support from our internal support teams.</li>
          </ul>
        </li>
        <li>
          <strong className="font-bold text-[#101828]">“HR”</strong> refers to the Human Resources
          Department at{' '}
          <strong className="font-bold text-[#101828]">PATHLINE (Pathline Diagnostic Lab)</strong>.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">“You”</strong> refers to Phlebotomists /
          Runners (employees of PATHLINE) accessing our Phlebo Web Portal, bound by the Employment
          Contract / Agreement signed at the time of joining our Organization.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">“Internal Users”</strong> refers to users of
          our web portal who are employed by{' '}
          <strong className="font-bold text-[#101828]">Pathline Diagnostic Lab / PATHLINE</strong>.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">“External Users”</strong> refers to users
          who are not employees of{' '}
          <strong className="font-bold text-[#101828]">PATHLINE / Pathline Diagnostic Lab</strong>.
        </li>
      </ul>
      <p>
        By accessing our Phlebo Web Portal or our Service through any Android or iOS web browser,
        you accept this Privacy Policy and Terms of Use (found here:{' '}
        <a
          href="https://www.pathline.com/phleboportal/tos"
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-semibold text-[#A16207] underline decoration-[#FDEC00] hover:text-[#101828]"
        >
          https://www.pathline.com/phleboportal/tos
        </a>
        ), and you consent to our collection, storage, use, and disclosure of your Personal
        Information as described in this Privacy Policy.
      </p>
    </section>

    <section
      id="phlebo-2"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          II
        </span>
        <span>II. INFORMATION WE COLLECT</span>
      </h2>
      <p>We collect both “Non-Personal Information” and “Personal Information.”</p>
      <ul className="list-disc space-y-2.5 pl-6">
        <li>
          <strong className="font-bold text-[#101828]">Non-Personal Information</strong> includes
          data that cannot be used to personally identify you, such as usage data, browser types,
          device/screen resolution data, referring/exit pages and URLs, operating system platforms
          (Android/iOS), preferences you submit, and preferences generated based on the data you
          submit.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">Personal Information</strong> includes your
          organizational email address, organizational mobile number, or both, which you submit to
          us while logging in.
        </li>
      </ul>

      <h3 className="mt-4 border-l-2 border-[#FDEC00] pl-3 font-heading text-base font-bold text-[#101828]">
        1. Information Collected via Technology (Browser &amp; Location Services)
      </h3>
      <p>
        To activate your Phlebo Web Portal account with PATHLINE, you need to contact the HR team at{' '}
        <strong className="font-bold text-[#101828]">
          <a href="mailto:hr@pathline.com" className="text-[#A16207] underline decoration-[#FDEC00] hover:text-[#101828]">
            hr@pathline.com
          </a>
        </strong>
        .
      </p>
      <p>
        While using the Phlebo Web Portal on your Android or iOS device browser, you will be prompted
        to grant <strong className="font-bold text-[#101828]">Location Permissions</strong> to the
        browser. We collect your location data at regular intervals (varying between 10–30 seconds)
        while active. This data is required and utilized to:
      </p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          Help deliver a better customer experience (your live/current location is shared with the
          customer whose sample you are scheduled to collect).
        </li>
        <li>Calculate your payouts based on the distance traveled.</li>
      </ul>

      <h3 className="mt-4 border-l-2 border-[#FDEC00] pl-3 font-heading text-base font-bold text-[#101828]">
        2. Information You Provide by Joining Our Organization
      </h3>
      <p>
        As you are an employee of{' '}
        <strong className="font-bold text-[#101828]">PATHLINE (Pathline Diagnostic Lab)</strong>,
        all confidentiality and workplace policies signed while joining the Organization apply
        equally to your usage of the Phlebo Web Portal.
      </p>

      <h3 className="mt-4 border-l-2 border-[#FDEC00] pl-3 font-heading text-base font-bold text-[#101828]">
        3. Children’s Privacy
      </h3>
      <p>
        The Phlebo Web Portal is not directed to anyone outside our Organization (PATHLINE /
        Pathline Diagnostic Lab) or anyone under the age of 18. We do not knowingly collect or
        solicit information from anyone under the age of 18, as our HR does not hire Phlebotomists
        or Runners under 18. If we learn that we have gathered personal information from anyone under
        the age of 18 without parental or guardian consent, we will delete that information
        immediately. If you believe we have collected such information, please contact our customer
        service at{' '}
        <strong className="font-bold text-[#101828]">
          <a href="mailto:cs@pathline.com" className="text-[#A16207] underline decoration-[#FDEC00] hover:text-[#101828]">
            cs@pathline.com
          </a>
        </strong>
        .
      </p>
    </section>

    <section
      id="phlebo-3"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          III
        </span>
        <span>III. HOW WE USE AND SHARE INFORMATION</span>
      </h2>

      <h3 className="mt-3 border-l-2 border-[#FDEC00] pl-3 font-heading text-base font-bold text-[#101828]">Personal Information</h3>
      <p>
        Except as otherwise stated in this Privacy Policy, we do not sell, trade, rent, or otherwise
        share your Personal Information with third parties for marketing purposes.
      </p>
      <p>
        In general, the Personal Information you provide to us is used to communicate with you and to
        keep our customers informed regarding the status of their bookings and diagnostic services.
      </p>

      <h3 className="mt-4 border-l-2 border-[#FDEC00] pl-3 font-heading text-base font-bold text-[#101828]">
        Non-Personal Information
      </h3>
      <p>
        We use Non-Personal Information to improve the Service, optimize browser compatibility
        across Android and iOS devices, and customize the user experience. We also aggregate
        Non-Personal Information to track trends and analyze usage patterns on the Phlebo Web
        Portal. This Privacy Policy does not limit our use or disclosure of Non-Personal Information,
        and we reserve the right to use and disclose such data to our partners and third parties at
        our discretion.
      </p>
      <p>
        In the event we undergo a business transaction—such as a merger, acquisition by another
        company, or sale of all or a portion of our assets—your Personal Information may be among the
        assets transferred. You acknowledge and consent that such transfers may occur and are
        permitted by this Privacy Policy, and that any acquirer may continue to process your
        Personal Information as set forth herein.
      </p>
    </section>

    <section
      id="phlebo-4"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          IV
        </span>
        <span>IV. HOW WE PROTECT INFORMATION</span>
      </h2>
      <p>
        We implement strict security measures designed to protect your information from unauthorized
        access. Your account is protected by your login credentials, and we urge you to keep your
        personal information safe by not disclosing your password and by{' '}
        <strong className="font-bold text-[#101828]">
          logging out of your browser session after each use
        </strong>
        . If you do not log out manually, the system will automatically terminate your session each
        day at <strong className="font-bold text-[#101828]">00:00 hrs IST (UTC +05:30)</strong>.
      </p>
      <p>
        We further safeguard your data through technological security measures including{' '}
        <strong className="font-bold text-[#101828]">
          encryption, rate-limiting, firewalls, and Secure Socket Layer (SSL/TLS) technology
        </strong>
        . However, these measures do not guarantee that your information will never be accessed,
        disclosed, altered, or destroyed by a breach of such firewalls and secure server software.
        By using our Service, you acknowledge that you understand and agree to assume these risks.
      </p>
    </section>

    <section
      id="phlebo-5"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          V
        </span>
        <span>V. YOUR RIGHTS REGARDING THE USE OF YOUR PERSONAL INFORMATION</span>
      </h2>
      <p>
        Your rights regarding the use of your Personal Information by us are subject to the
        employment contract signed when joining the Organization. Notwithstanding these rights, we
        may continue to send you administrative emails, SMS alerts, or in-portal browser
        notifications, including periodic updates to this Privacy Policy.
      </p>
    </section>

    <section
      id="phlebo-6"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          VI
        </span>
        <span>VI. CONNECTIVITY WITH OTHER WEBSITES</span>
      </h2>
      <p>
        As part of the Service, the Phlebo Web Portal may provide links to or compatibility with other
        external websites (such as mapping/navigation links). However, we are not responsible for
        the privacy practices employed by those external websites or the content they contain. This
        Privacy Policy applies solely to information collected by us through the{' '}
        <strong className="font-bold text-[#101828]">Phlebo Web Portal</strong>. Once you navigate
        away via an external link, the privacy policy of that third-party site will apply.
      </p>
    </section>

    <section
      id="phlebo-7"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          VII
        </span>
        <span>VII. CHANGES TO OUR PRIVACY POLICY</span>
      </h2>
      <p>
        The Company reserves the right to change this Privacy Policy and our Terms of Service at any
        time. We will notify you of significant changes by sending a notice to the primary email
        address specified in your account or by placing a prominent notice on our Phlebo Web Portal /
        Site. Significant changes will take effect{' '}
        <strong className="font-bold text-[#101828]">30 days</strong> following such notification.
        Non-material changes or clarifications will take effect immediately. You should periodically
        check the Site and this privacy page for updates.
      </p>
    </section>

    <section
      id="phlebo-8"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FDEC00] text-xs font-extrabold text-[#101828]">
          VIII
        </span>
        <span>VIII. CONTACT US</span>
      </h2>
      <p>
        If you have any questions regarding this Privacy Policy or the practices of the Phlebo Web
        Portal, please contact us at{' '}
        <strong className="font-bold text-[#101828]">
          <a href="mailto:hr@pathline.com" className="text-[#A16207] underline decoration-[#FDEC00] hover:text-[#101828]">
            hr@pathline.com
          </a>
        </strong>
        .
      </p>
    </section>
  </LegalPolicyLayout>
);
