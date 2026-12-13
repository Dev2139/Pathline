import React from 'react';
import { Header } from '../components/navigation/Header';
import { Footer } from '../components/navigation/Footer';

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#F8FAFC]">
      <Header />
      <main className="flex-1 pb-20 lg:pb-0">{children}</main>
      <Footer />
    </div>
  );
};
