import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, MapPin } from 'lucide-react';
import { MainLayout } from '../layouts/MainLayout';
import { YellowButton } from '../components/ui/Primitives';

export const BookingSuccessPage: React.FC = () => {
  const { id = 'bk-101' } = useParams<{ id: string }>();
  const navigate = useNavigate();

  return (
    <MainLayout>
      <div className="mx-auto max-w-2xl px-4 py-7 sm:py-8 sm:px-8">
        <div className="rounded-[20px] border border-[#BBF7D0] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#101828] sm:text-3xl">
            Booking Confirmed (Demo)
          </h1>
          <p className="mt-2 text-sm text-[#344054]">
            Booking reference: <strong className="text-[#101828]">PL-2026-1042</strong>
          </p>
          <p className="mt-2 text-xs text-[#667085]">
            A qualified phlebotomist will be assigned for your doorstep sample collection slot.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <YellowButton onClick={() => navigate(`/track/${id}`)}>
              <MapPin className="h-4 w-4" />
              Track Booking
            </YellowButton>
            <YellowButton variant="outline" onClick={() => navigate(`/account/bookings/${id}`)}>
              View Booking Details
            </YellowButton>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};
