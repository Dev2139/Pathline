import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthPage } from '../pages/AuthPage';
import { useAuthStore } from './authStore';

describe('Customer Auth Persistence & AuthPage UI', () => {
  it('stores and clears customer login session cleanly in auth store', () => {
    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    useAuthStore.getState().setSession(
      { id: 'cust-1', name: 'Ramesh Kumar', phone: '9876543210' },
      'jwt-token-sample',
    );
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().accessToken).toBe('jwt-token-sample');
    expect(useAuthStore.getState().user?.name).toBe('Ramesh Kumar');

    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('renders redesigned Sign In and Sign Up card views with Pathline branding', () => {
    useAuthStore.getState().logout();

    const loginHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/login?redirect=%2Faccount%2Freports']}>
        <AuthPage mode="login" />
      </MemoryRouter>,
    );
    expect(loginHtml).toContain('Sign In');
    expect(loginHtml).toContain('to Pathline');
    expect(loginHtml).toContain('My Reports');
    expect(loginHtml).toContain('Send OTP');

    const registerHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/register']}>
        <AuthPage mode="register" />
      </MemoryRouter>,
    );
    expect(registerHtml).toContain('Sign Up');
    expect(registerHtml).toContain('as Patient');
    expect(registerHtml).toContain('Register');
  });
});
