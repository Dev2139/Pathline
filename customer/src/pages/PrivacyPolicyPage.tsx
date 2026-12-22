import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPolicyLayout, type LegalPolicySectionLink } from '../components/legal/LegalPolicyLayout';

const PRIVACY_SECTIONS: LegalPolicySectionLink[] = [
  { id: 'section-1', label: '1. Extent Applied' },
  { id: 'section-2', label: '2. Categories of Data' },
  { id: 'section-3', label: '3. Payment Particulars' },
  { id: 'section-4', label: '4. Data Usage & Disclosure' },
  { id: 'section-5', label: '5. Security Safeguards' },
  { id: 'section-6', label: '6. Access & Corrections' },
  { id: 'section-7', label: '7. Platform Restrictions' },
  { id: 'section-8', label: '8. Policy Amendments' },
  { id: 'section-9', label: '9. Grievance Officer' },
  { id: 'section-10', label: '10. Governing Laws' },
];

export const PrivacyPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    seoTitle="Privacy Policy | Pathline Diagnostics"
    seoDescription="Read the official Customer Privacy Policy of Pathline Diagnostic Lab detailing data collection, payment handling, security safeguards, platform restrictions, and grievance contact."
    canonicalPath="/privacy-policy"
    documentTitle="PRIVACY POLICY"
    sections={PRIVACY_SECTIONS}
  >
    <p className="rounded-xl border border-[#F3DC9A] border-l-4 border-l-[#FFC700] bg-[#FFFCF2] px-4 py-3 text-[14px] text-[#101828]">
      This policy is intended exclusively for Customers. Where the Privacy Policy applicable to
      Phlebotomists is required, it may be accessed via the designated link{' '}
      <Link to="/phlebo-portal-policy" className="font-bold text-[#A16207] underline decoration-[#FFC700] hover:text-[#101828]">
        here
      </Link>
      .
    </p>

    <p>
      The safeguarding of personally identifiable data, inclusive of sensitive personal details
      (&quot;Personal Information&quot;), gathered when services on the PATHLINE mobile application
      and web portal (jointly termed the &quot;Website&quot;) are accessed, utilized, or registered
      for, is upheld as a core obligation by Pathline Diagnostic Lab (hereafter designated as
      &quot;the Company&quot; / &quot;we&quot; / &quot;us&quot;).
    </p>

    <p>
      Continuous measures are undertaken by the Company so that user Personal Information is
      gathered, handled, and managed in accordance with the Information Technology Act, 2000,
      alongside the Information Technology (Reasonable Security Practices and Procedures and
      Sensitive Personal Data or Information) Rules, 2011 (&quot;Data Protection Laws&quot;).
    </p>

    <p>
      This document is instituted as the sole, official declaration detailing how Personal
      Information is gathered via the Website and subsequently deployed by the Company.
    </p>

    <p>
      It is advised that this Privacy Policy be thoroughly reviewed prior to continuing, given that
      assent to its terms is demonstrated upon finalizing Website registration and/or accessing the
      Website. Should these provisions not be accepted, the Website should not be utilized and
      registration must not be finalized.
    </p>

    <section
      id="section-1"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          1
        </span>
        <span>1. Extent to Which This Privacy Policy Is Applied</span>
      </h2>
      <p>
        The categories of data gathered, retained, deployed, and safeguarded by the Company during
        routine business activities are detailed within this Privacy Policy. This document is
        designed so that the established protocols and methodologies consistently observed when
        Personal Information is acquired, archived, applied, disclosed, or otherwise processed are
        clearly delineated and comprehended. Through utilization of the Website, legal adherence to
        this Privacy Policy is acknowledged, and immediate enforceability is triggered upon initial
        Website access.
      </p>
      <p>
        Additionally, external hyperlinks directing to platforms managed by independent entities—over
        whom no authority is retained by the Company—as well as social media integrations, may be
        featured on the Website. The operational procedures of such external or social media sites
        are not regulated by this Privacy Policy. Independent cookies may be deployed on electronic
        devices, information may be harvested, or Personal Information may be requested by those
        external platforms. Consequently, no accountability is assumed by the Company regarding the
        content or privacy protocols of such third-party sites.
      </p>
      <p>
        No legal validity shall be assigned to any synopsis of this Privacy Policy generated via
        third-party tools or alternate means; such abstracts shall not be regarded as binding upon
        the Company, shall not be utilized as a replacement for this official document, and shall
        neither override nor alter its provisions.
      </p>
    </section>

    <section
      id="section-2"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          2
        </span>
        <span>2. Categories of Data Gathered by the Company</span>
      </h2>
      <p>
        Personal Information submitted during account setup, platform access, and utilization of
        services available on the Website is predominantly acquired and archived by the Company. In
        connection with Website registration and profile setup, particulars such as full name,
        contact number, email ID, age, birth date, medical prescriptions, health status, historical
        medical reports, medication records, login credentials (including username and password),
        and device metadata (including preferences, time zone settings, uploaded imagery, and
        geolocation data) are routinely processed by the Company.
      </p>
      <p>
        Moreover, whenever the Website is browsed and services are accessed, specific anonymized
        metrics may be captured by the Company and/or contracted third-party vendors via mechanisms
        including server log entries, cookies, and pixel tags. Details pertaining to platform
        engagement—such as selected icons or links, hardware utilized for access, distinct device
        identifiers, operating platforms, language configurations, geographic region, time zone,
        and cellular network metrics—may be recorded by the Company and/or authorized third parties.
        Cookies or analogous tracking software are employed so that user navigation across the
        Website can be monitored and seamless, automated sign-ins can be enabled on return visits. A
        cookie represents a compact data snippet, frequently holding an anonymized unique identifier,
        transmitted from website servers to a user’s browser and archived on the hard drive of the
        electronic device. Such cookies may be delivered by an application to a browser where
        enabled by existing browser or device configurations. Privacy settings governing cookies and
        comparable trackers may be adjusted via browser or device controls. Devices or browsers may
        be set to permit all cookies, restrict specific cookies, prompt for consent prior to
        storage, or reject all cookies entirely. Should all cookies be disabled, overall browsing
        performance may be diminished, and comprehensive Website functionality may remain
        inaccessible.
      </p>
      <p>
        Cookies may likewise be deployed by the Company, contracted third-party vendors, and/or
        commercial partners to administer and evaluate the effectiveness of advertisements displayed
        across the Website, thereby allowing more tailored promotional content to be delivered.
      </p>
      <p>
        Technical data originating from the user’s hardware, notably the Internet Protocol (IP)
        address, is automatically logged and retained within the Company’s web server archives. IP
        addresses are documented for anonymized analytical tracking, server and Website
        administration, and ongoing service enhancements.
      </p>
    </section>

    <section
      id="section-3"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          3
        </span>
        <span>3. Handling of Payment-Related Particulars</span>
      </h2>
      <p>
        It is clarified that no financial or payment-related details are accessed, archived, or
        maintained by the Company. Every payment transaction is executed via Secure Server Software
        operated by independent payment gateways, and no operational oversight is maintained over
        such processes by the Company beyond redirecting users to the relevant gateway. Consequently,
        no accountability or liability shall be assumed by the Company for any loss or detriment
        stemming from the exposure of payment details.
      </p>
      <p>
        All liability is expressly disclaimed by the Company, and no responsibility shall be borne
        for damages or losses resulting from either deliberate or accidental exposure of Personal
        Information tied to an account and/or particulars pertaining to digital payment settlements
        (conducted through credit/debit cards, prepaid cards, net banking, digital wallets, UPI, or
        similar channels) and/or associated payment authentication stages.
      </p>
    </section>

    <section
      id="section-4"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          4
        </span>
        <span>4. How Collected Data Is Utilized and Disclosed</span>
      </h2>
      <p>
        Whenever Personal Information is supplied to the Company during Website interaction or
        service procurement, such data shall be employed by the Company to fulfill the stated
        request.
      </p>
      <p>
        Furthermore, the prerogative is retained by the Company to deploy Personal Information to
        reach out to users and present interest-aligned updates—such as promotional banners,
        official notices, service packages, correspondence, newsletters, and SMS alerts. Through
        acceptance of the Terms and Conditions of Use alongside this Privacy Policy, receipt of such
        correspondence and material is formally consented to. Where such communications are no
        longer wished for, opting out or unsubscribing is requested.
      </p>
      <p>
        Personal Information will not be revealed by the Company unless explicit authorization has
        been granted or disclosure is mandated to satisfy prevailing statutes and lawful directives
        issued by governmental bodies.
      </p>
      <p>
        Additionally, compiled, aggregated user metrics may be logged and distributed to select
        commercial partners, vendors, and clients of the Company without individual identities or
        personally identifiable details being revealed. Should all or substantially all business
        assets of the Company be transferred to a separate entity via merger, consolidation, asset
        acquisition, or analogous corporate restructuring, the right is retained to convey all
        records (inclusive of Personal Information) held by the Company to the successor entity;
        following such transfer, all conveyed Personal Information shall be regulated under the
        privacy framework of the acquiring organization.
      </p>

      <h3 className="mt-4 border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
        Data Gathered During Usage of Android &amp; iOS Applications
      </h3>
      <p>
        While the mobile Application is being utilized, and so that core functionalities can be
        delivered, the following permissions may be collected subject to prior user consent:
      </p>
      <ul className="list-disc space-y-2.5 pl-6">
        <li>
          <strong className="font-bold text-[#101828]">Location Metrics</strong> – Necessary so that
          diagnostic samples may be retrieved and ordered pharmaceuticals may be delivered.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">
            Camera, Audio, Images &amp; File Access
          </strong>{' '}
          – Necessary for facilitating report consultations and enabling prescriptions to be uploaded
          for ordering medicines, scheduling diagnostic tests, and utilizing related offerings.
        </li>
        <li>
          <strong className="font-bold text-[#101828]">Phone Number &amp; IMEI</strong> – Necessary
          for executing payment transactions through the Paytm gateway.
        </li>
      </ul>
      <p>
        Such particulars are deployed to deliver, refine, and personalize the features available
        across the Application. Through authorization of access to the aforementioned data
        categories, explicit agreement is confirmed that any gathered or uploaded files may be
        transmitted to and archived on the Company’s servers and/or authorized Service Provider
        servers, alongside local storage on the user’s device.
      </p>
      <p>
        The necessity of protecting user privacy and upholding ethical data handling—particularly in
        relation to COVID-19—is fully recognized. Strictly the minimal data essential to directly
        assist public health emergency initiatives and COVID-19 epidemiological research is gathered
        by the Application. No supplemental personal or sensitive information exceeding what is
        strictly vital for those defined objectives is collected. Permissions controlling this data
        may be turned on or off at any juncture via device configuration settings.
      </p>

      <h3 className="mt-4 border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
        How Information Is Utilized for Communication
      </h3>
      <p>
        Supplied Personal Information may be deployed to initiate contact periodically regarding
        consultation inquiries submitted on the Platform, ongoing service fulfillment, or
        promotional initiatives. When the usage terms are accepted via the designated consent
        checkbox, the stipulations contained herein are formally agreed to. If promotional outreach
        is not desired, an opt-out request may be submitted at any time via email to{' '}
        <a href="mailto:cs@pathline.in" className="font-semibold text-[#A16207] underline decoration-[#FFC700] hover:text-[#101828]">
          cs@pathline.in
        </a>
        . All data usage is carried out in compliance with THE TELECOM COMMERCIAL COMMUNICATIONS
        CUSTOMER PREFERENCE REGULATIONS, 2010, applicable amendments thereto, and prevailing legal
        statutes.
      </p>
      <p>
        By assenting to this Privacy Policy and granting consent, formal authorization is extended
        to the Company/PATHLINE to transmit—either internally or via contracted third-party
        providers—updates, SMS texts, emails, alerts, WhatsApp messages, push notifications, voice
        calls, commercial messages, and service advisories to the supplied contact numbers,
        irrespective of whether such numbers are enrolled on the National Do Not Call Registry or
        the National Customer Preference Register. Explicit agreement is recorded for the delivery
        of WhatsApp messages and other multi-channel notifications from the Company. It is further
        affirmed that neither the Company nor its third-party vendors shall be held liable, nor
        shall formal complaints be lodged, under the Telecom Commercial Communications Customer
        Preference (TRAI) Regulations, 2010 or related amended rules.
      </p>

      <h3 className="mt-4 border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
        How Data Is Shared With Third Parties
      </h3>
      <p>
        Personal or Sensitive Personal Data is neither traded, sold, nor distributed to external
        parties, with the exception of subsidiaries, corporate affiliates, or vendors supporting
        associated business offerings. Explicit consent shall be requested whenever Personal or
        Sensitive Personal Data must be released to an outside party, except where release is
        mandated by statute, court order, subpoena, duly authorized government agencies, or fraud
        investigation proceedings.
      </p>

      <h3 className="mt-4 border-l-2 border-[#FFC700] pl-3 font-heading text-base font-bold text-[#101828]">
        How User Authentication and Data Collection Are Handled
      </h3>
      <p>
        Where third-party sign-in mechanisms such as Google, Facebook, or Apple are selected for
        registration or login, the following protocols are observed:
      </p>
      <ul className="list-disc space-y-3 pl-6">
        <li>
          <strong className="font-bold text-[#101828]">Google Sign-In:</strong>
          <ol className="mt-2 list-decimal space-y-2 pl-6">
            <li>
              When authentication via Google is selected, foundational account particulars—specifically
              the name and email ID supplied by the Google profile—are gathered and securely archived
              for identity verification, profile creation, and account administration.
            </li>
            <li>
              No material from Gmail or other connected Google applications is accessed, solicited,
              or archived. The email address is reserved exclusively for official correspondence and
              account alerts.
            </li>
            <li>
              Privacy protection is prioritized, and gathered information is safeguarded in
              alignment with this Privacy Policy and Google’s terms of service.
            </li>
          </ol>
        </li>
        <li>
          <strong className="font-bold text-[#101828]">Facebook Sign-In:</strong>
          <ol className="mt-2 list-decimal space-y-2 pl-6">
            <li>
              Where login via Facebook credentials is utilized, foundational particulars such as the
              name and email ID furnished by the Facebook profile are gathered and securely archived
              for authentication, profile setup, and management.
            </li>
            <li>
              No access is requested or obtained regarding Facebook posts, friend lists, or shared
              media. The email address is utilized strictly for correspondence and account
              notifications.
            </li>
            <li>
              Commitment to safeguarding privacy is sustained, and data is processed in adherence to
              this Privacy Policy and Facebook’s governing terms.
            </li>
          </ol>
        </li>
        <li>
          <strong className="font-bold text-[#101828]">Apple Sign-In:</strong>
          <ol className="mt-2 list-decimal space-y-2 pl-6">
            <li>
              When authentication via Apple ID is chosen, the user&apos;s name and email ID may be
              recorded if shared from the Apple account, exclusively for login verification, profile
              creation, and administration.
            </li>
            <li>
              No access is obtained to iCloud storage, personal messages, or alternative content
              housed on the Apple device.
            </li>
            <li>
              Privacy protection is prioritized, and collected particulars are governed in alignment
              with this Privacy Policy and Apple’s privacy frameworks.
            </li>
          </ol>
        </li>
      </ul>
    </section>

    <section
      id="section-5"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          5
        </span>
        <span>5. Measures by Which Personal Information Is Safeguarded</span>
      </h2>
      <p>
        All reasonable precautions are implemented by the Company to adhere to prevailing
        legislation so that supplied Personal Information is maintained within a protected
        environment shielded from unauthorized access, alteration, destruction, or exposure.
        Comprehensive security standards and protocols are enforced to protect records against
        accidental or unlawful loss, damage, tampering, or unauthorized viewing. A structured, fully
        documented information security program—encompassing managerial, operational, technical, and
        physical safeguards calibrated to the sensitivity of the protected assets—is continuously
        maintained. Suitable technical and organizational controls are applied to prevent
        unauthorized processing or release. Protected servers are deployed for data archiving, and
        Personal Information transmitted digitally is encrypted. Security frameworks and
        best-practice codes undergo routine audits and certification by an independent auditor duly
        approved by the Central Government. The Company’s servers and endpoints are shielded by
        routinely updated antivirus applications to mitigate threats from malware, trojans, or
        viruses, and are situated within access-restricted, secure data centers.
      </p>
      <p>
        Although consistent efforts are exerted to secure Personal Information, complete immunity
        from breaches cannot be guaranteed by the Company, and no liability shall be assumed for
        security compromises executed by external actors. Users are equally expected to safeguard
        account credentials, passwords, and personal devices against unauthorized entry. Sessions
        should be formally logged out whenever accounts are accessed via shared hardware.
      </p>
      <p>
        Users are warned against phishing attempts, wherein fraudulent third parties attempt to
        capture confidential particulars by imitating legitimate platforms or dispatching deceptive
        emails. Caution should be exercised when interacting with or replying to suspect
        correspondence. Should any communication purportedly sent by the Company appear fraudulent,
        it must not be answered and should be promptly reported to the Grievance Officer.
      </p>
      <p>
        No Personal Information gathered or submitted is sold, leased, rented, loaned, traded, or
        licensed by the Company.
      </p>
    </section>

    <section
      id="section-6"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          6
        </span>
        <span>6. Manner in Which Personal Information May Be Accessed</span>
      </h2>
      <p>
        Regarding data gathered via the Website, written correspondence or an email may be directed
        to the Grievance Officer by users in order to:
      </p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          Inspect Personal Information collected during access to and usage of Website services;
        </li>
        <li>
          Request rectification of any factual inaccuracies within such Personal Information; or
        </li>
        <li>Request that archived Personal Information be evaluated and updated.</li>
      </ul>
      <p>
        To preserve user security and privacy, reasonable verification steps will be executed by the
        Company to confirm identity prior to granting access to stored records. Personal Information
        shall be preserved for the duration required to fulfill its designated objective or as
        mandated by prevailing statutes, whichever period extends later.
      </p>
    </section>

    <section
      id="section-7"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          7
        </span>
        <span>7. Restrictions Imposed on Platform Usage</span>
      </h2>
      <p>
        Pursuant to Regulation 3(2) of the Information Technology (Intermediaries Guidelines) Rules,
        users are notified and cautioned that the Website must not be utilized to host, present,
        upload, alter, publish, transmit, modify, or circulate any content that: (a) is owned by
        another individual to which no legal right is possessed; (b) is severely harmful, harassing,
        blasphemous, defamatory, obscene, pornographic, paedophilic, libellous, intrusive of
        another’s privacy, hateful, racially or ethnically objectionable, disparaging, connected to
        or promoting money laundering or gambling, or unlawful in any manner; (c) causes harm to
        minors in any form; (d) violates any copyright, trademark, patent, or proprietary
        entitlement; (e) contravenes any statute currently in effect; (f) misleads or deceives
        recipients regarding message origin or relays severely offensive or threatening content; (g)
        impersonates any other individual; (h) embeds software viruses or alternate code, files, or
        scripts crafted to disrupt, damage, or restrict computer resource functionality; (i)
        jeopardizes the unity, integrity, sovereignty, defense, or security of India, amicable
        relations with foreign nations, or public order, incites any cognisable offense, obstructs
        criminal investigations, or disparages another country; (j) endangers public health or
        safety, promotes tobacco or cigarette products, or encourages consumption of intoxicants
        including alcohol and Electronic Nicotine Delivery Systems (ENDS) and comparable goods
        (unless sanctioned under the Drugs and Cosmetics Act, 1940 and its Rules); or (k) compromises
        critical information infrastructure.
      </p>
      <p>
        Furthermore, users are restricted from: (a) breaching or attempting to breach the security or
        integrity of the Website or its contents; (b) sending any material (such as messages, job
        postings, or external links) via the Website that disrupts or competes with Company
        offerings; (c) deliberately providing inaccurate, incomplete, or falsified data on the
        Website; (d) dispatching unsolicited correspondence to fellow Website users; (e) deploying
        automated tools, engines, software, agents, or mechanisms (including robots, spiders,
        avatars, or intelligent agents) to browse or scrape the Website; (f) attempting to reverse
        engineer, decompile, decipher, or disassemble any component of the Website; (g) replicating
        or duplicating any Company content or information displayed on the Website; (h)
        deep-linking, framing, or hotlinking Website content; and (i) publishing content on any
        Company social media channel or elsewhere that is fraudulent, unlawful, slanderous,
        libellous, defamatory, harassing, abusive, obscene, threatening, or violative of third-party
        entitlements (inclusive of privacy, intellectual property, confidentiality, or publicity
        rights).
      </p>
    </section>

    <section
      id="section-8"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          8
        </span>
        <span>8. How Amendments to This Policy Are Effected</span>
      </h2>
      <p>
        The authority is retained by the Company to implement revisions or updates to this Privacy
        Policy and related data-handling frameworks without advance notification. Any modifications
        shall take effect immediately upon publication of the updated document on the Website.
        Ongoing access to or utilization of the Website subsequent to such publication shall be
        construed as formal acceptance of the modified Privacy Policy currently in force.
      </p>
    </section>

    <section
      id="section-9"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#F3DC9A] bg-[#FFFCF2] p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFCC00] text-xs font-extrabold text-[#101828]">
          9
        </span>
        <span>9. Details of the Designated Grievance Officer</span>
      </h2>
      <p>
        For any inquiries concerning this Privacy Policy, amendments to Personal Information, or
        complaints alleging a privacy breach, contact may be established with the designated
        Company representative:
      </p>
      <ul className="list-disc space-y-2 rounded-xl border border-[#EFE6CC] bg-white py-3.5 pl-9 pr-4">
        <li>
          <strong className="font-bold text-[#101828]">Name:</strong> Dr. Paveen Goswami
        </li>
        <li>
          <strong className="font-bold text-[#101828]">E-mail ID:</strong>{' '}
          <a href="mailto:cs@pathline.in" className="font-semibold text-[#A16207] underline decoration-[#FFC700] hover:text-[#101828]">
            cs@pathline.in
          </a>
        </li>
        <li>
          <strong className="font-bold text-[#101828]">Mobile:</strong>{' '}
          <a href="tel:+910123456789" className="font-semibold text-[#A16207] underline decoration-[#FFC700] hover:text-[#101828]">
            +91 0123456789
          </a>
        </li>
      </ul>
      <p>
        Subject to applicable terms and conditions, upon receipt of a written request forwarded by
        the User to{' '}
        <a href="mailto:cs@pathline.in" className="font-semibold text-[#A16207] underline decoration-[#FFC700] hover:text-[#101828]">
          cs@pathline.in
        </a>
        , the User’s Personal Information shall be purged by PATHLINE, except where retention is
        compelled by prevailing law. Regardless, to the degree authorized or mandated by applicable
        legislation, a single archival copy of such Personal Information may be preserved by
        Pathline for evidentiary needs, the establishment, exercise, or defense of legal claims,
        and/or regulatory compliance.
      </p>
    </section>

    <section
      id="section-10"
      className="scroll-mt-28 space-y-3 rounded-2xl border border-[#EFE6CC] bg-[#FFFCF2]/45 p-5 sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 font-heading text-lg font-extrabold text-[#101828]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF4C2] text-xs font-extrabold text-[#92400E]">
          10
        </span>
        <span>10. Laws Governing This Policy and Manner of Dispute Resolution</span>
      </h2>
      <p>
        This Privacy Policy alongside the Terms and Conditions of Use shall be regulated by and
        interpreted in accordance with the laws of India. All disputes arising therefrom shall be
        referred to arbitration overseen by an independent sole arbitrator (who shall be a retired
        judge or judicial officer) designated by the Company. Such arbitration proceedings shall be
        carried out in accordance with the Arbitration and Conciliation Act, 1996 (as amended),
        seated in New Delhi, and conducted in the English language. Subject to the arbitration
        framework, the competent courts situated in New Delhi shall hold jurisdiction to issue
        interim relief or injunctions.
      </p>
      <p>
        A printed copy of this Privacy Policy and any electronically transmitted notice shall be
        accepted as admissible evidence in administrative or judicial proceedings stemming from this
        document to the identical extent and under identical conditions governing conventional
        business documentation originally produced and archived in print format.
      </p>
      <p className="border-t border-[#EFE6CC] pt-3 font-semibold text-[#101828]">
        © 2026 Pathline Diagnostic Lab. All rights reserved.
      </p>
    </section>
  </LegalPolicyLayout>
);
