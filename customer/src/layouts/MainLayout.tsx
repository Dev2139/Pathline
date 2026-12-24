import {SiteStrip,Agreements} from '../features/admin/Published';
import {useLocation} from 'react-router-dom';
import {useAuthStore} from '../stores/authStore';
import React from 'react';
import { Header } from '../components/navigation/Header';
import { Footer } from '../components/navigation/Footer';
import { FloatingContactWidget } from '../components/support/FloatingContactWidget';

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const path=useLocation().pathname; const scope=useAuthStore(s=>s.user?.portalScope);
  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-white">
      <Header /><SiteStrip/>{scope==='customer' && /^\/(account|checkout|payment|help)/.test(path)&&<Agreements audience="customer"/>}
      <main className="flex-1 pb-20 lg:pb-0">{children}</main>
      <SiteStrip footer/><Footer />
      <FloatingContactWidget />
    </div>
  );
};
