import React from 'react';
import { BrandLogo, Button } from '@pathline/shared-ui';
import { DEFAULT_BRAND_CONFIG } from '@pathline/shared-types';

export function App() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-white px-6 py-4 flex items-center justify-between">
        <BrandLogo brandName={DEFAULT_BRAND_CONFIG.name} portalLabel="Laboratory" />
        <Button variant="primary" size="sm">
          Lab Staff Sign In
        </Button>
      </header>
      <main className="mx-auto max-w-[1440px] p-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-[#111827]">Partner Laboratory Portal</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Multi-tenant specimen receipt, QC, processing queues, signatory approval, and report
            publication.
          </p>
        </div>
      </main>
    </div>
  );
}
