import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, MapPin } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { EmptyState, LoadingSkeleton, YellowButton } from '../components/ui/Primitives';
import { marketplaceService } from '../services/marketplaceService';
import { useAuthStore } from '../stores/authStore';

export const BookingSuccessPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const account = useAuthStore(s => s.user?.id);
  const { data: booking, isLoading } = useQuery({
    queryKey: ['booking', id, account],
    gcTime: 0,
    queryFn: () => marketplaceService.getBookingById(id),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl px-4 py-8">
          <LoadingSkeleton count={2} />
        </div>
      </MainLayout>
    );
  }
  if (!booking) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-2xl px-4 py-8">
          <EmptyState
            title="Booking not found"
            description="Sign in with the phone number used for this booking to view its confirmation."
          />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mx-auto max-w-2xl px-4 py-7 sm:py-8 sm:px-8">
        <div className="rounded-[20px] border border-[#BBF7D0] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Booking Confirmed
          </h1>
          <p className="mt-2 text-sm text-[#344054]">
            Booking reference: <strong className="text-[#101828]">{booking.bookingNumber}</strong>
          </p>
          <p className="mt-2 text-xs text-[#667085]">
            Collection: {booking.appointmentDate} · {booking.appointmentSlot}
          </p>
          {booking.paymentStatus === 'PENDING' ? (
            <p className="mt-3 rounded-lg bg-[#FFF9E5] px-4 py-3 text-sm text-[#7A5200]">
              Payment is due at collection. This booking has not been marked as paid.
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <YellowButton onClick={() => navigate(`/track/${encodeURIComponent(id)}`)}>
              <MapPin className="h-4 w-4" />
              Track Booking
            </YellowButton>
            <YellowButton
              variant="outline"
              onClick={() => navigate(`/account/bookings/${encodeURIComponent(id)}`)}
            >
              View Booking Details
            </YellowButton>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
