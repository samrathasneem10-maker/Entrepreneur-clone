'use client';

let gsiLoadPromise: Promise<void> | null = null;

function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Window unavailable'));
  if ((window as any).google?.accounts?.oauth2) return Promise.resolve();
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In script.'));
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

export async function signInWithGooglePopup(): Promise<{
  success: boolean;
  user?: any;
  redirectUrl?: string;
  error?: string;
}> {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) {
    return { success: false, error: 'Google Client ID is not configured.' };
  }

  await loadGoogleGsiScript();
  const googleOauth2 = (window as any).google?.accounts?.oauth2;
  if (!googleOauth2) {
    return { success: false, error: 'Google OAuth client failed to initialize.' };
  }

  return new Promise((resolve) => {
    const client = googleOauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: async (tokenResponse: any) => {
        if (tokenResponse?.error || !tokenResponse?.access_token) {
          resolve({
            success: false,
            error: tokenResponse?.error_description || 'Google Sign-In was cancelled.',
          });
          return;
        }
        try {
          const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accessToken: tokenResponse.access_token }),
          });
          const data = await res.json();
          if (!res.ok || !data?.success) {
            resolve({ success: false, error: data?.error || 'Google login failed.' });
            return;
          }
          resolve({
            success: true,
            user: data.user,
            redirectUrl: data.redirectUrl || '/dashboard',
          });
        } catch (err: any) {
          resolve({ success: false, error: err?.message || 'Network error during Google login.' });
        }
      },
      error_callback: () => {
        resolve({ success: false, error: 'Google Sign-In popup was closed or blocked.' });
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}
