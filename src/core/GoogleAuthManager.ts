import type { GoogleUserProfile } from '../types';

const USER_STORAGE_KEY = 'podmania_google_user_v1';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    __PODMANIA_GOOGLE_CLIENT_ID__?: string;
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

export type GoogleSignInResult =
  | { ok: true; user: GoogleUserProfile }
  | {
      ok: false;
      reason: 'missing_client_id' | 'script_error' | 'cancelled' | 'error';
      message: string;
    };

export class GoogleAuthManager {
  private user: GoogleUserProfile | null;
  private gsiLoadPromise: Promise<void> | null = null;

  constructor() {
    this.user = this.loadUser();
  }

  public getClientId(): string {
    const envId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const runtimeId = window.__PODMANIA_GOOGLE_CLIENT_ID__;
    return (typeof envId === 'string' && envId.trim()) || (typeof runtimeId === 'string' && runtimeId.trim()) || '';
  }

  public isConfigured(): boolean {
    return this.getClientId().length > 0;
  }

  public getUser(): GoogleUserProfile | null {
    return this.user;
  }

  public async signIn(): Promise<GoogleSignInResult> {
    const clientId = this.getClientId();
    if (!clientId) {
      return {
        ok: false,
        reason: 'missing_client_id',
        message: 'Google Sign-In is ready — set VITE_GOOGLE_CLIENT_ID to connect your OAuth client.',
      };
    }

    try {
      await this.ensureGsiLoaded();
    } catch {
      return {
        ok: false,
        reason: 'script_error',
        message: 'Could not load Google Sign-In script. Check your network connection.',
      };
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      return {
        ok: false,
        reason: 'script_error',
        message: 'Google Identity Services is unavailable.',
      };
    }

    const tokenRes = await new Promise<GoogleTokenResponse>((resolve) => {
      let settled = false;
      const finish = (res: GoogleTokenResponse): void => {
        if (settled) return;
        settled = true;
        resolve(res);
      };

      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid profile email',
        callback: (response) => finish(response),
        error_callback: (err) => {
          finish({
            error: err.type ?? 'popup_error',
            error_description: err.message ?? 'Sign-in popup was closed or blocked.',
          });
        },
      });

      tokenClient.requestAccessToken({ prompt: 'select_account' });
    });

    if (tokenRes.error || !tokenRes.access_token) {
      const cancelled =
        tokenRes.error === 'popup_closed' ||
        tokenRes.error === 'popup_closed_by_user' ||
        tokenRes.error === 'access_denied';
      return {
        ok: false,
        reason: cancelled ? 'cancelled' : 'error',
        message: cancelled
          ? 'Google sign-in cancelled.'
          : tokenRes.error_description || tokenRes.error || 'Google sign-in failed.',
      };
    }

    try {
      const profile = await this.fetchUserProfile(tokenRes.access_token);
      this.user = profile;
      this.saveUser(profile);
      return { ok: true, user: profile };
    } catch {
      return {
        ok: false,
        reason: 'error',
        message: 'Signed in, but failed to load Google profile details.',
      };
    }
  }

  public signOut(): void {
    const token = this.user?.accessToken;
    this.user = null;
    this.clearUser();
    if (token && window.google?.accounts?.oauth2) {
      try {
        window.google.accounts.oauth2.revoke(token);
      } catch {
        // Ignore revoke failures on sign-out
      }
    }
  }

  private async fetchUserProfile(accessToken: string): Promise<GoogleUserProfile> {
    const res = await fetch(USERINFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new Error(`Userinfo HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      sub?: string;
      name?: string;
      email?: string;
      picture?: string;
    };
    if (!payload.sub) {
      throw new Error('Missing Google user sub');
    }
    return {
      sub: payload.sub,
      name: payload.name || payload.email || 'PodRacer Pilot',
      email: payload.email || '',
      picture: payload.picture,
      accessToken,
    };
  }

  private ensureGsiLoaded(): Promise<void> {
    if (window.google?.accounts?.oauth2) {
      return Promise.resolve();
    }
    if (this.gsiLoadPromise) {
      return this.gsiLoadPromise;
    }

    this.gsiLoadPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${GSI_SCRIPT_SRC}"]`
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('GSI load error')), {
          once: true,
        });
        return;
      }

      const script = document.createElement('script');
      script.src = GSI_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        this.gsiLoadPromise = null;
        reject(new Error('GSI load error'));
      };
      document.head.appendChild(script);
    });

    return this.gsiLoadPromise;
  }

  private loadUser(): GoogleUserProfile | null {
    try {
      const raw = window.localStorage.getItem(USER_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<GoogleUserProfile>;
      if (!parsed || typeof parsed.sub !== 'string' || !parsed.sub) return null;
      return {
        sub: parsed.sub,
        name: typeof parsed.name === 'string' && parsed.name ? parsed.name : 'PodRacer Pilot',
        email: typeof parsed.email === 'string' ? parsed.email : '',
        picture: typeof parsed.picture === 'string' ? parsed.picture : undefined,
      };
    } catch {
      return null;
    }
  }

  private saveUser(profile: GoogleUserProfile): void {
    try {
      // Persist profile metadata without storing transient OAuth access token long-term
      const toStore: GoogleUserProfile = {
        sub: profile.sub,
        name: profile.name,
        email: profile.email,
        picture: profile.picture,
      };
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(toStore));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }

  private clearUser(): void {
    try {
      window.localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}
