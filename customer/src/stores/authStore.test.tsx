import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthPage } from '../pages/AuthPage';
import { useAuthStore } from './authStore';

describe('Unified Auth Persistence & AuthPage UI', () => {
  it('stores and clears login session cleanly in auth store', () => {
    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    useAuthStore.getState().setSession(
      { id: 'cust-1', name: 'Ramesh Kumar', phone: '9876543210', portalScope: 'customer' },
      'jwt-token-sample',
    );
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().accessToken).toBe('jwt-token-sample');
    expect(useAuthStore.getState().user?.name).toBe('Ramesh Kumar');

    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('renders single unified /login and patient-only /register views with Pathline branding', () => {
    useAuthStore.getState().logout();

    const loginHtml = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/login?redirect=%2Faccount%2Freports']}>
        <AuthPage mode="login" />
      </MemoryRouter></QueryClientProvider>,
    );
    expect(loginHtml).toContain('Welcome Back');
    expect(loginHtml).toContain('Email Address or Mobile Number');
    expect(loginHtml).toContain('Password');
    expect(loginHtml).toContain('My Reports');
    expect(loginHtml).toContain('Login');
    expect(loginHtml).toContain('Create Patient Account');
    expect(loginHtml).toContain('h-dvh');
    expect(loginHtml).toContain('overflow-hidden');
    expect(loginHtml).not.toContain('Admin Login');
    expect(loginHtml).not.toContain('Laboratory Login');

    const registerHtml = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/register']}>
        <AuthPage mode="register" />
      </MemoryRouter></QueryClientProvider>,
    );
    expect(registerHtml).toContain('Create Patient Account');
    expect(registerHtml).toContain('h-dvh');
    expect(registerHtml).not.toContain('SUPER_ADMIN');
  });
});
