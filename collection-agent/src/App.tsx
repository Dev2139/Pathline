import React from 'react';
import { BrandLogo, Button } from '@pathline/shared-ui';
import { DEFAULT_BRAND_CONFIG } from '@pathline/shared-types';

export function App() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-white px-4 py-3 flex items-center justify-between">
        <BrandLogo brandName={DEFAULT_BRAND_CONFIG.name} portalLabel="Field Agent" />
        <Button variant="primary" size="sm">
          Agent Login
        </Button>
      </header>
      <main className="mx-auto max-w-md p-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-[#111827]">Phlebotomist Field Portal</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Assigned collections, OTP patient verification, barcode custody, and lab handover.
          </p>
        </div>
      </main>
    </div>
  );
}
