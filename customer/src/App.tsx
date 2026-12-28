import {ManagedPage} from './features/admin/Published';
import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { Toaster } from 'sonner';
import { ApiClientError } from '@pathline/api-client';
import { BRAND } from './config/brand';
import {
  HomepageInitLoader,
  RouteErrorBoundary,
} from './components/common/PathlineLabLoader';
import { CookieConsentProvider } from './context/CookieConsentContext';
import { CookieConsentBanner } from './components/privacy/CookieConsentBanner';
import { CookiePreferencesModal } from './components/privacy/CookiePreferencesModal';
import { marketplaceService } from './services/marketplaceService';
import { useAuthStore } from './stores/authStore';

const CookiePolicyPage = lazy(() =>
  import('./pages/CookiePolicyPage').then((m) => ({ default: m.CookiePolicyPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })),
);
const CareersPage = lazy(() =>
  import('./pages/CareersPage').then((m) => ({ default: m.CareersPage })),
);
const JobDetailsPage = lazy(() =>
  import('./pages/JobDetailsPage').then((m) => ({ default: m.JobDetailsPage })),
);
const HealthCalculatorsHubPage = lazy(() =>
  import('./pages/HealthCalculatorsHubPage').then((m) => ({ default: m.HealthCalculatorsHubPage })),
);
const HealthCalculatorDetailPage = lazy(() =>
  import('./pages/HealthCalculatorDetailPage').then((m) => ({ default: m.HealthCalculatorDetailPage })),
);
const TestInformationPage = lazy(() =>
  import('./pages/TestInformationPage').then((m) => ({ default: m.TestInformationPage })),
);
const PackageInformationPage = lazy(() =>
  import('./pages/PackageInformationPage').then((m) => ({ default: m.PackageInformationPage })),
);

const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const TestsPage = lazy(() => import('./pages/TestsPage').then((m) => ({ default: m.TestsPage })));
const DiseaseCategoryPage = lazy(() =>
  import('./pages/DiseaseCategoryPage').then((m) => ({ default: m.DiseaseCategoryPage })),
);
const TestDetailsPage = lazy(() =>
  import('./pages/TestDetailsPage').then((m) => ({ default: m.TestDetailsPage })),
);
const PackagesPage = lazy(() =>
  import('./pages/PackagesPage').then((m) => ({ default: m.PackagesPage })),
);
const PackageDetailsPage = lazy(() =>
  import('./pages/PackageDetailsPage').then((m) => ({ default: m.PackageDetailsPage })),
);
const LabsPage = lazy(() => import('./pages/LabsPage').then((m) => ({ default: m.LabsPage })));
const LabStorefrontPage = lazy(() =>
  import('./pages/LabStorefrontPage').then((m) => ({ default: m.LabStorefrontPage })),
);
const ComparePage = lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })),
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage').then((m) => ({ default: m.SearchPage })),
);
const OffersPage = lazy(() =>
  import('./pages/OffersPage').then((m) => ({ default: m.OffersPage })),
);
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const CartPage = lazy(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const BookingFlowPage = lazy(() =>
  import('./pages/BookingFlowPage').then((m) => ({ default: m.BookingFlowPage })),
);
const BookingSuccessPage = lazy(() =>
  import('./pages/BookingSuccessPage').then((m) => ({ default: m.BookingSuccessPage })),
);
const TrackBookingPage = lazy(() =>
  import('./pages/TrackBookingPage').then((m) => ({ default: m.TrackBookingPage })),
);
const PrescriptionUploadPage = lazy(() =>
  import('./pages/PrescriptionUploadPage').then((m) => ({ default: m.PrescriptionUploadPage })),
);
const RoleWorkspacePortal = lazy(() =>
  import('./pages/RoleWorkspacePortal').then((m) => ({ default: m.RoleWorkspacePortal })),
);
const AccountOverviewPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountOverviewPage })),
);
const AccountBookingsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountBookingsPage })),
);
const AccountBookingDetailsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountBookingDetailsPage })),
);
const AccountReportsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountReportsPage })),
);
const AccountReportViewerPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountReportViewerPage })),
);
const AccountPatientsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountPatientsPage })),
);
const AccountAddressesPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountAddressesPage })),
);
const AccountPaymentsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountPaymentsPage })),
);
const AccountNotificationsPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountNotificationsPage })),
);
const AccountSimpleSectionPage = lazy(() =>
  import('./pages/AccountPages').then((m) => ({ default: m.AccountSimpleSectionPage })),
);
const SupportPage = lazy(() =>
  import('./pages/SupportPage').then((m) => ({ default: m.SupportPage })),
);
const PartnerOverviewPage = lazy(() =>
  import('./pages/PartnerPages').then((m) => ({ default: m.PartnerOverviewPage })),
);
const CollectionPartnerPage = lazy(() =>
  import('./pages/CollectionPartnerPage').then((m) => ({ default: m.CollectionPartnerPage })),
);
const LaboratoryPartnerPage = lazy(() =>
  import('./pages/LaboratoryPartnerPage').then((m) => ({ default: m.LaboratoryPartnerPage })),
);
const GovtPanelPage = lazy(() =>
  import('./pages/GovtPanelPage').then((m) => ({ default: m.GovtPanelPage })),
);
const InfoPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.InfoPage })));
const FaqPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.FaqPage })));
const RefundPolicyPage = lazy(() =>
  import('./pages/RefundPolicyPage').then((m) => ({ default: m.RefundPolicyPage })),
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const PhleboPortalPolicyPage = lazy(() =>
  import('./pages/PhleboPortalPolicyPage').then((m) => ({ default: m.PhleboPortalPolicyPage })),
);
const TermsAndConditionsPage = lazy(() =>
  import('./pages/TermsAndConditionsPage').then((m) => ({ default: m.TermsAndConditionsPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60_000,
      gcTime: 60 * 60_000,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      refetchIntervalInBackground: false,
      retry: (failureCount, error) => {
        if (
          error instanceof ApiClientError &&
          (error.status === 401 ||
            error.status === 403 ||
            error.status === 404 ||
            error.status === 429)
        ) {
          return false;
        }
        return failureCount < 1;
      },
    },
  },
});

function ScrollManager() {
  const { pathname } = useLocation();
  const isInitialMount = useRef(true);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return null;
}

export function App() {
  const setSession = useAuthStore((state) => state.setSession);
  const logout = useAuthStore((state) => state.logout);
  const accessToken = useAuthStore((state) => state.accessToken);
  const [trackingSocket, setTrackingSocket] = React.useState<ReturnType<typeof io>>();
  const hasStoredUser = useAuthStore((state) => Boolean(state.user));

  useEffect(() => {
    // Skip unauthenticated profile ping when no saved session exists; never depend on the full
    // user object reference here because setSession() creates a new object each time and loops.
    if (!accessToken && !hasStoredUser) return undefined;
    let active = true;
    void marketplaceService
      .getUnifiedMe()
      .then(({ user: unifiedUser }) => {
        if (!active) return;
        setSession({
          id:
            unifiedUser.portalScope === 'customer'
              ? (unifiedUser.customerAccountId ?? unifiedUser.id)
              : unifiedUser.id,
          name: unifiedUser.fullName || 'User',
          phone: unifiedUser.phone ?? '',
          email: unifiedUser.email || undefined,
          role: unifiedUser.role,
          canonicalRole: unifiedUser.canonicalRole,
          portalScope: unifiedUser.portalScope,
          portalScopes: unifiedUser.portalScopes,
          permissions: unifiedUser.permissions,
          customerAccountId: unifiedUser.customerAccountId,
          laboratoryId: unifiedUser.laboratoryId,
          laboratoryName: unifiedUser.laboratoryName,
          collectionAgentId: unifiedUser.collectionAgentId,
          assignedStates: unifiedUser.assignedStates,
          dashboardPath: unifiedUser.dashboardPath,
        });
      })
      .catch(async (error: unknown) => {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 429) {
          return;
        }
        if (useAuthStore.getState().user?.portalScope && useAuthStore.getState().user?.portalScope !== 'customer') {
          if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
            logout();
          }
          return;
        }
        try {
          const profile = await marketplaceService.getCustomerProfile();
          if (active) {
            setSession({
              id: profile.id,
              name: profile.fullName || 'Customer',
              phone: profile.phone,
              email: profile.email || undefined,
              portalScope: 'customer',
              canonicalRole: 'PATIENT',
            });
          }
          return;
        } catch {
          if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
            logout();
          }
        }
      });
    return () => {
      active = false;
    };
  }, [accessToken, hasStoredUser, logout, setSession]);

  useEffect(() => {
    const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
    const apiBaseUrl =
      import.meta.env.DEV
        ? (configuredApiBaseUrl || 'http://localhost:5000/api/v1')
        : (configuredApiBaseUrl || 'https://pathlinebackend.vercel.app/api/v1');
    const socketUrl = apiBaseUrl.replace(/\/api\/v1\/?$/, '');
    if (!socketUrl.startsWith('http') || socketUrl.includes('.vercel.app')) return undefined;
    const socket = io(socketUrl, { withCredentials: true, auth:{token:accessToken} });
    setTrackingSocket(socket);
    socket.on('catalog:updated', () => {
      void queryClient.invalidateQueries({queryKey:['published']});
      void queryClient.invalidateQueries({ queryKey: ['tests'] });
      void queryClient.invalidateQueries({ queryKey: ['test'] });
      void queryClient.invalidateQueries({ queryKey: ['disease-categories'] });
      void queryClient.invalidateQueries({ queryKey: ['disease-category'] });
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
      void queryClient.invalidateQueries({ queryKey: ['package'] });
      void queryClient.invalidateQueries({ queryKey: ['package-quote'] });
      void queryClient.invalidateQueries({ queryKey: ['labs'] });
      void queryClient.invalidateQueries({ queryKey: ['lab'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tests'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'packages'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['sa', 'settings'] });
    });
    const refreshBookings = () => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['booking'] });
      void queryClient.invalidateQueries({ queryKey: ['lab'] });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
      void queryClient.invalidateQueries({ queryKey: ['sa'] });
    };
    socket.on('booking:updated', refreshBookings);
    socket.on('connect', refreshBookings);
    socket.on('location:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['locations'] });
      void queryClient.invalidateQueries({ queryKey: ['sa', 'cities'] });
    });
    return () => {
      socket.disconnect();
    };
  }, [accessToken]);

  return (
    <QueryClientProvider client={queryClient}>
      <CookieConsentProvider>
        <Toaster position="top-right" richColors closeButton toastOptions={{ duration: 3500 }} />
        <BrowserRouter>
          <ScrollManager />
          <HomepageInitLoader />
          <RouteErrorBoundary>
            <Suspense fallback={<div className="min-h-[60vh] bg-[#FFFCF2]" />}>
              <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route path="/forgot-password" element={<AuthPage mode="forgot-password" />} />
              <Route path="/reset-password" element={<AuthPage mode="reset-password" />} />
              <Route path="/accept-invitation" element={<AuthPage mode="accept-invitation" />} />

              <Route path="/tests" element={<TestsPage />} />
              <Route path="/tests/:slug" element={<TestDetailsPage />} />
              <Route path="/health-categories/:categorySlug" element={<DiseaseCategoryPage />} />
              <Route path="/categories/:slug" element={<TestsPage />} />
              <Route path="/packages" element={<PackagesPage />} />
              <Route path="/packages/:slug" element={<PackageDetailsPage />} />
              <Route path="/packages/:citySlug/:packageSlug" element={<PackageDetailsPage />} />
              <Route path="/health-packages/:packageSlug" element={<PackageDetailsPage />} />
              <Route path="/labs" element={<LabsPage />} />
              <Route path="/labs/:slug" element={<LabStorefrontPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/offers" element={<OffersPage />} />

              <Route path="/cart" element={<CartPage />} />
              <Route path="/booking" element={<BookingFlowPage />} />
              <Route path="/booking/:draftId" element={<BookingFlowPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/booking-success/:id" element={<BookingSuccessPage />} />
              <Route path="/track/:id" element={<TrackBookingPage socket={trackingSocket} />} />
              <Route path="/prescription/upload" element={<PrescriptionUploadPage />} />

              <Route path="/account" element={<AccountOverviewPage />} />
              <Route path="/account/dashboard" element={<Navigate to="/account" replace />} />
              <Route
                path="/super-admin/*"
                element={<RoleWorkspacePortal expectedScope="super-admin" />}
              />
              <Route
                path="/super/*"
                element={<RoleWorkspacePortal expectedScope="super-admin" />}
              />
              <Route path="/admin/:id/*" element={<RoleWorkspacePortal expectedScope="admin" />} />
              <Route path="/admin/*" element={<RoleWorkspacePortal expectedScope="admin" />} />
              <Route
                path="/collection/:id/*"
                element={<RoleWorkspacePortal expectedScope="agent" />}
              />
              <Route path="/collection/*" element={<RoleWorkspacePortal expectedScope="agent" />} />
              <Route
                path="/collection-agent/*"
                element={<RoleWorkspacePortal expectedScope="agent" />}
              />
              <Route
                path="/laboratory/:id/*"
                element={<RoleWorkspacePortal expectedScope="laboratory" />}
              />
              <Route
                path="/laboratory/*"
                element={<RoleWorkspacePortal expectedScope="laboratory" />}
              />
              <Route
                path="/account/profile"
                element={
                  <AccountSimpleSectionPage
                    title="Profile"
                    subtitle="Manage your primary contact details."
                    body="Update your verified mobile number, email address, and preferred communication language."
                  />
                }
              />
              <Route path="/account/patients" element={<AccountPatientsPage />} />
              <Route path="/account/addresses" element={<AccountAddressesPage />} />
              <Route path="/account/bookings" element={<AccountBookingsPage />} />
              <Route path="/account/bookings/:id" element={<AccountBookingDetailsPage />} />
              <Route path="/account/reports" element={<AccountReportsPage />} />
              <Route path="/account/reports/:id" element={<AccountReportViewerPage />} />
              <Route path="/account/payments" element={<AccountPaymentsPage />} />
              <Route path="/account/notifications" element={<AccountNotificationsPage />} />
              <Route
                path="/account/settings"
                element={
                  <AccountSimpleSectionPage
                    title="Account Settings"
                    subtitle="Session management and notification preferences."
                    body="Manage active device sessions, sign out from all devices, and configure transactional alert channels."
                  />
                }
              />
              <Route
                path="/account/privacy"
                element={
                  <AccountSimpleSectionPage
                    title="Privacy & Data Rights"
                    subtitle="Manage consent, data access, correction, and deletion requests."
                    body="You can review granted consents, request a copy of your personal data, or submit a data correction/deletion request to our grievance officer."
                  />
                }
              />

              <Route path="/support" element={<SupportPage />} />
              <Route path="/support/tickets" element={<SupportPage />} />
              <Route path="/partner-with-us" element={<PartnerOverviewPage />} />
              <Route path="/partner/collection" element={<CollectionPartnerPage />} />
              <Route path="/partner/laboratory" element={<LaboratoryPartnerPage />} />
              <Route path="/partner/lab" element={<Navigate to="/partner/laboratory" replace />} />
              <Route path="/govt-panel" element={<GovtPanelPage />} />

              <Route
                path="/about"
                element={
                  <InfoPage
                    title={`About ${BRAND.name}`}
                    subtitle="Transparent diagnostic healthcare discovery and doorstep sample collection."
                    sections={[
                      {
                        heading: 'Our Mission',
                        content: `${BRAND.name} helps patients compare partner diagnostic laboratories, schedule doorstep sample collection by qualified phlebotomists, and access verified digital reports privately online.`,
                      },
                    ]}
                  />
                }
              />
              <Route path="/pages/:slug" element={<ManagedPage/>}/>
              <Route path="/faq" element={<ManagedPage fallback={<FaqPage />}/>} />
              <Route path="/privacy-policy" element={<ManagedPage fallback={<PrivacyPolicyPage />}/>} />
              <Route path="/terms-and-conditions" element={<ManagedPage fallback={<TermsAndConditionsPage />}/>} />
              <Route path="/terms" element={<Navigate to="/terms-and-conditions" replace />} />
              <Route path="/refund-policy" element={<ManagedPage fallback={<RefundPolicyPage />}/>} />
              <Route path="/phlebo-portal-policy" element={<PhleboPortalPolicyPage />} />
              <Route
                path="/lab-portal-policy"
                element={<Navigate to="/phlebo-portal-policy" replace />}
              />
              <Route
                path="/cancellation-policy"
                element={<ManagedPage fallback={
                  <InfoPage
                    title="Cancellation Policy (Draft)"
                    subtitle="Subject to legal review prior to production launch."
                    sections={[
                      {
                        heading: 'Before Sample Collection',
                        content:
                          'Appointments may be rescheduled or cancelled before the phlebotomist collects the sample.',
                      },
                    ]}
                  />}/>
                }
              />
              <Route path="/cookie-policy" element={<ManagedPage fallback={<CookiePolicyPage />}/>} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/careers" element={<CareersPage />} />
              <Route path="/careers/jobs/:slug" element={<JobDetailsPage />} />
              <Route path="/health-calculators" element={<HealthCalculatorsHubPage />} />
              <Route path="/health-calculators/:slug" element={<HealthCalculatorDetailPage />} />
              <Route path="/test-information" element={<TestInformationPage />} />
              <Route path="/package-information" element={<PackageInformationPage />} />
              <Route path="*" element={<HomePage />} />
            </Routes>
            </Suspense>
          </RouteErrorBoundary>
          <CookieConsentBanner />
          <CookiePreferencesModal />
        </BrowserRouter>
      </CookieConsentProvider>
    </QueryClientProvider>
  );
}
