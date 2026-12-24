import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarCheck,
  Download,
  FileText,
  Lock,
  MapPin,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { AccountLayout } from '../layouts/AccountLayout';
import { EmptyState, StatusBadge, YellowButton } from '../components/ui/Primitives';
import { useBookings, useReports } from '../hooks/useMarketplace';
import { marketplaceService } from '../services/marketplaceService';
import { useAuthStore } from '../stores/authStore';
import { formatInr } from '../utils/format';

export const AccountOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { data: bookings = [] } = useBookings();
  const { data: reports = [] } = useReports();

  return (
    <AccountLayout
      title={`Welcome${user ? `, ${user.name}` : ' to your health portal'}`}
      subtitle="Manage upcoming home collections, private medical reports, and authorized family profiles."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <p className="text-xs font-semibold uppercase text-[#667085]">Active Bookings</p>
          <p className="mt-2 text-2xl font-extrabold text-[#101828]">{bookings.length}</p>
          <Link
            to="/account/bookings"
            className="mt-2 inline-block text-xs font-bold text-[#A16207]"
          >
            View bookings →
          </Link>
        </div>
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
          <p className="text-xs font-semibold uppercase text-[#667085]">Available Reports</p>
          <p className="mt-2 text-2xl font-extrabold text-[#101828]">{reports.length}</p>
          <Link
            to="/account/reports"
            className="mt-2 inline-block text-xs font-bold text-[#A16207]"
          >
            Open report locker →
          </Link>
        </div>
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFF9E5] p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-[#A16207]">Quick Action</p>
            <p className="mt-1 text-sm font-bold text-[#101828]">Schedule a diagnostic test</p>
          </div>
          <YellowButton size="sm" className="mt-3 w-fit" onClick={() => navigate('/tests')}>
            Book a Test
          </YellowButton>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-base font-bold text-[#101828]">Recent Bookings</h2>
        <div className="mt-4 space-y-3">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] p-4"
            >
              <div>
                <p className="text-sm font-bold text-[#101828]">
                  {b.bookingNumber} • {b.labName}
                </p>
                <p className="text-xs text-[#667085]">
                  {b.patientName} • {b.appointmentDate} ({b.appointmentSlot})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone="yellow">{b.status.replace(/_/g, ' ')}</StatusBadge>
                <YellowButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/track/${b.id}`)}
                >
                  Track
                </YellowButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AccountLayout>
  );
};

export const AccountBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'upcoming' | 'completed'>('all');
  const { data: bookings = [] } = useBookings();

  const filtered = bookings.filter((b) => {
    if (tab === 'completed') return b.status === 'COMPLETED';
    if (tab === 'upcoming') return b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
    return true;
  });

  return (
    <AccountLayout
      title="My Bookings"
      subtitle="Track sample collection and review appointment history."
    >
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'All Bookings' },
          { key: 'upcoming', label: 'In Progress / Upcoming' },
          { key: 'completed', label: 'Completed' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === t.key ? 'bg-[#FFCC00] text-[#101828]' : 'border border-[#E4E7EC] bg-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="You haven't booked a test yet."
          description="Explore diagnostic tests and schedule a convenient home collection."
          action={<YellowButton onClick={() => navigate('/tests')}>Book a Test</YellowButton>}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => (
            <div key={b.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold text-[#A16207]">{b.bookingNumber}</span>
                  <h2 className="mt-1 text-base font-bold text-[#101828]">{b.labName}</h2>
                  <p className="text-xs text-[#667085]">
                    Patient: {b.patientName} • {b.appointmentDate} ({b.appointmentSlot})
                  </p>
                </div>
                <StatusBadge tone={b.status === 'COMPLETED' ? 'success' : 'yellow'}>
                  {b.status.replace(/_/g, ' ')}
                </StatusBadge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-4">
                <span className="text-sm font-extrabold text-[#101828]">
                  Paid: {formatInr(b.totalPaise)}
                </span>
                <div className="flex gap-2">
                  <YellowButton
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/account/bookings/${b.id}`)}
                  >
                    View Details
                  </YellowButton>
                  <YellowButton size="sm" onClick={() => navigate(`/track/${b.id}`)}>
                    Track Booking
                  </YellowButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountLayout>
  );
};

export const AccountBookingDetailsPage: React.FC = () => {
  const account = useAuthStore(s => s.user?.id);
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: booking } = useQuery({
    queryKey: ['booking', id, account],
    gcTime: 0,
    refetchInterval: query => query.state.data && !['CANCELLED', 'COMPLETED'].includes(query.state.data.status)
      ? 10_000 : false,
    queryFn: () => marketplaceService.getBookingById(id),
  });

  return (
    <AccountLayout title={`Booking ${booking?.bookingNumber ?? id}`}>
      {!booking ? (
        <EmptyState title="Booking not found" description="Return to your bookings list." />
      ) : (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#101828]">{booking.labName}</h2>
            <StatusBadge tone="yellow">{booking.status.replace(/_/g, ' ')}</StatusBadge>
          </div>
          <p className="text-sm text-[#344054]">
            <strong>Patient:</strong> {booking.patientName}
          </p>
          <p className="text-sm text-[#344054]">
            <strong>Appointment:</strong> {booking.appointmentDate} • {booking.appointmentSlot}
          </p>
          <p className="text-sm text-[#344054]">
            <strong>Address:</strong> {booking.addressLabel}
          </p>
          <div className="border-t border-[#E4E7EC] pt-4">
            <h3 className="text-sm font-bold text-[#101828]">Booked Items</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {booking.items.map((item) => (
                <li key={item.name} className="flex justify-between">
                  <span>{item.name}</span>
                  <span className="font-semibold">{formatInr(item.pricePaise)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex gap-3 pt-2">
            <YellowButton onClick={() => navigate(`/track/${booking.id}`)}>
              <CalendarCheck className="h-4 w-4" /> Track Live Status
            </YellowButton>
          </div>
        </div>
      )}
    </AccountLayout>
  );
};

async function saveReport(id: string) {
  try {
    const blob = await marketplaceService.downloadAuthorizedReport(id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'report-' + id + (blob.type.startsWith('text/plain') ? '.txt' : '.pdf');
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Unable to download report.');
  }
}

function ReportPreview({ id }: { id: string }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  React.useEffect(() => {
    let active = true;
    let objectUrl = '';
    marketplaceService.downloadAuthorizedReport(id).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  if (failed) return <p role="alert">Preview unavailable. Try downloading the report.</p>;
  if (!url) return <p role="status">Loading report...</p>;
  return <iframe title="Laboratory report" src={url} className="h-[70vh] w-full rounded-xl border" />;
}

export const AccountReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { data: reports = [] } = useReports();

  const filtered = reports.filter(
    (r) =>
      r.testName.toLowerCase().includes(search.toLowerCase()) ||
      r.patientName.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <AccountLayout
      title="My Reports Locker"
      subtitle="Private, encrypted diagnostic reports authorized for your account."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by test or patient name..."
          className="h-10 w-full rounded-xl border border-[#E4E7EC] bg-white px-3.5 text-sm sm:w-80"
        />
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
          <Lock className="h-3.5 w-3.5" /> Authorized access only
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Your verified laboratory reports will appear here."
          description="Once an authorized laboratory signatory approves your report, you can view and download it securely here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => (
            <div
              key={rep.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone="success">{rep.status}</StatusBadge>
                  <span className="text-xs text-[#667085]">
                    v{rep.version} • {rep.bookingNumber}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-[#101828]">{rep.testName}</h2>
                <p className="text-xs text-[#667085]">
                  Patient: {rep.patientName} • {rep.labName}
                </p>
              </div>
              <div className="flex gap-2">
                <YellowButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/account/reports/${rep.id}`)}
                >
                  <FileText className="h-4 w-4" /> View Report
                </YellowButton>
                <YellowButton
                  size="sm"
                  onClick={() => void saveReport(rep.id)}
                >
                  <Download className="h-4 w-4" /> Download
                </YellowButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountLayout>
  );
};

export const AccountReportViewerPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const account = useAuthStore((s) => s.user?.id);
  const { data: report, isPending } = useQuery({
    queryKey: ['report', account, id],
    gcTime: 0,
    queryFn: () => marketplaceService.getReportById(id),
  });

  return (
    <AccountLayout title="Secure Report Viewer">
      {isPending ? <p role="status">Loading report...</p> : !report ? (
        <EmptyState title="Report not found" description="Check your authorized report list." />
      ) : (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#101828]">{report.testName}</h2>
              <p className="text-xs text-[#667085]">
                {report.patientName} • {report.labName} • Version {report.version}
              </p>
            </div>
            <StatusBadge tone="success">Signed by {report.signatoryName}</StatusBadge>
          </div>
          <ReportPreview key={account + ':' + report.id + ':' + report.version} id={report.id} />
          <YellowButton size="sm" onClick={() => void saveReport(report.id)}>
            <Download className="h-4 w-4" /> Download report
          </YellowButton>
        </div>
      )}
    </AccountLayout>
  );
};

export const AccountPatientsPage: React.FC = () => {
  const { data: patients = [] } = useQuery({
    queryKey: ['patients'],
    queryFn: () => marketplaceService.getPatients(),
  });

  return (
    <AccountLayout
      title="Family Members"
      subtitle="Adult family profiles require explicit patient authorization to access medical reports."
    >
      <div className="flex justify-end">
        <YellowButton
          size="sm"
          onClick={() => toast.info('Add Patient form connects to POST /api/v1/patients')}
        >
          <UserPlus className="h-4 w-4" /> Add Family Member
        </YellowButton>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {patients.map((p) => (
          <div key={p.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#101828]">{p.fullName}</h2>
              <StatusBadge tone={p.authorizationStatus === 'OWNER' ? 'yellow' : 'success'}>
                {p.authorizationStatus}
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-[#667085]">
              {p.relationship} • {p.gender} • DOB: {p.dob}
            </p>
          </div>
        ))}
      </div>
    </AccountLayout>
  );
};

export const AccountAddressesPage: React.FC = () => {
  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: () => marketplaceService.getAddresses(),
  });

  return (
    <AccountLayout title="Saved Addresses" subtitle="Manage doorstep sample collection addresses.">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-2xl border border-[#E4E7EC] bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#101828]">
                <MapPin className="h-4 w-4 text-[#A16207]" /> {a.label}
              </span>
              {a.isDefault ? <StatusBadge tone="yellow">Default</StatusBadge> : null}
            </div>
            <p className="mt-2 text-sm text-[#344054]">{a.line1}</p>
            <p className="text-xs text-[#667085]">
              {a.area}, {a.city} • {a.pincode}
            </p>
          </div>
        ))}
      </div>
    </AccountLayout>
  );
};

export const AccountPaymentsPage: React.FC = () => {
  const { data: bookings = [] } = useBookings();
  return (
    <AccountLayout title="Payments & Invoices" subtitle="Review booking payments and GST invoices.">
      <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs uppercase text-[#667085]">
            <tr>
              <th className="p-4">Booking Ref</th>
              <th className="p-4">Date</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC]">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="p-4 font-semibold text-[#101828]">{b.bookingNumber}</td>
                <td className="p-4 text-[#667085]">{b.appointmentDate}</td>
                <td className="p-4 font-bold text-[#101828]">{formatInr(b.totalPaise)}</td>
                <td className="p-4">
                  <StatusBadge tone={b.paymentStatus === 'PAID' ? 'success' : 'yellow'}>
                    {b.paymentStatus ?? 'PENDING'}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AccountLayout>
  );
};

export const AccountNotificationsPage: React.FC = () => {
  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => marketplaceService.getNotifications(),
  });
  return (
    <AccountLayout
      title="Notifications"
      subtitle="Booking, collection, and report availability alerts."
    >
      <div className="space-y-3">
        {notifications.map((n) => (
          <div
            key={n.id}
            className="flex items-start gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4"
          >
            <Bell className="mt-0.5 h-4 w-4 text-[#A16207]" />
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#101828]">{n.title}</p>
                <span className="text-xs text-[#667085]">{n.timestamp}</span>
              </div>
              <p className="mt-1 text-xs text-[#344054]">{n.message}</p>
            </div>
          </div>
        ))}
      </div>
    </AccountLayout>
  );
};

export const AccountSimpleSectionPage: React.FC<{
  title: string;
  subtitle: string;
  body: string;
}> = ({ title, subtitle, body }) => (
  <AccountLayout title={title} subtitle={subtitle}>
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 text-sm leading-relaxed text-[#344054]">
      {body}
    </div>
  </AccountLayout>
);
