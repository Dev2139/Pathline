interface CashfreeCheckoutResult {
  error?: { message?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
}

interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget?: '_modal' | '_self' | '_blank';
  }) => Promise<CashfreeCheckoutResult>;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: 'sandbox' | 'production' }) => CashfreeInstance;
  }
}

let sdkLoadPromise: Promise<void> | null = null;

export function loadCashfreeSdk(): Promise<void> {
  if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
    return Promise.resolve();
  }
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Cashfree SDK')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkLoadPromise = null;
      reject(new Error('Unable to load Cashfree payment SDK. Please check your connection.'));
    };
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

export async function openCashfreeCheckoutModal(params: {
  mode: 'sandbox' | 'production';
  paymentSessionId: string;
}): Promise<CashfreeCheckoutResult> {
  await loadCashfreeSdk();
  if (typeof window.Cashfree !== 'function') {
    throw new Error('Cashfree payment SDK failed to initialize.');
  }
  const cashfree = window.Cashfree({ mode: params.mode });
  return cashfree.checkout({
    paymentSessionId: params.paymentSessionId,
    redirectTarget: '_modal',
  });
}
