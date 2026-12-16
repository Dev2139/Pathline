import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  CONSENT_STORAGE_KEY,
  getStoredConsent,
  saveConsentPreferences,
  type ConsentPreferences,
} from '../services/consentService';

interface CookieConsentContextValue {
  consent: ConsentPreferences | null;
  bannerVisible: boolean;
  preferencesOpen: boolean;
  acceptAll: (source?: 'banner' | 'preferences_modal') => void;
  rejectOptional: (source?: 'banner' | 'preferences_modal') => void;
  saveCustomPreferences: (prefs: {
    functional: boolean;
    analytics: boolean;
    personalization: boolean;
    marketing: boolean;
  }) => void;
  openPreferences: () => void;
  closePreferences: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export const CookieConsentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [consent, setConsent] = useState<ConsentPreferences | null>(() => getStoredConsent());
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_STORAGE_KEY) {
        setConsent(getStoredConsent());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const acceptAll = useCallback((source: 'banner' | 'preferences_modal' = 'banner') => {
    const saved = saveConsentPreferences({
      functional: true,
      analytics: true,
      personalization: true,
      marketing: true,
      source,
    });
    setConsent(saved);
    setPreferencesOpen(false);
    toast.success('Your privacy preferences have been saved successfully.');
  }, []);

  const rejectOptional = useCallback((source: 'banner' | 'preferences_modal' = 'banner') => {
    const saved = saveConsentPreferences({
      functional: false,
      analytics: false,
      personalization: false,
      marketing: false,
      source,
    });
    setConsent(saved);
    setPreferencesOpen(false);
    toast.success('Your privacy preferences have been saved successfully.');
  }, []);

  const saveCustomPreferences = useCallback(
    (prefs: {
      functional: boolean;
      analytics: boolean;
      personalization: boolean;
      marketing: boolean;
    }) => {
      const saved = saveConsentPreferences({
        ...prefs,
        source: 'preferences_modal',
      });
      setConsent(saved);
      setPreferencesOpen(false);
      toast.success('Your privacy preferences have been saved successfully.');
    },
    [],
  );

  const openPreferences = useCallback(() => setPreferencesOpen(true), []);
  const closePreferences = useCallback(() => setPreferencesOpen(false), []);

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        bannerVisible: consent === null,
        preferencesOpen,
        acceptAll,
        rejectOptional,
        saveCustomPreferences,
        openPreferences,
        closePreferences,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
};

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error('useCookieConsent must be used within CookieConsentProvider');
  }
  return ctx;
}

export function useOptionalCookieConsent(): CookieConsentContextValue | null {
  return useContext(CookieConsentContext);
}
