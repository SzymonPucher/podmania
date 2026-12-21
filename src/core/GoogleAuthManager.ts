import { t } from '../i18n';
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from './FirebaseClient';
import type { GoogleUserProfile } from '../types';

export type GoogleSignInResult =
  | { ok: true; user: GoogleUserProfile }
  | {
      ok: false;
      reason: 'missing_config' | 'cancelled' | 'redirecting' | 'error';
      message: string;
    };

function mapFirebaseUser(user: User | null): GoogleUserProfile | null {
  if (!user) return null;
  return {
    uid: user.uid,
    name: user.displayName?.trim() || 'PodRacer Pilot',
    picture: user.photoURL || undefined,
  };
}

export class GoogleAuthManager {
  private user: GoogleUserProfile | null = null;
  private readonly listeners = new Set<(user: GoogleUserProfile | null) => void>();

  constructor() {
    const auth = getFirebaseAuth();
    if (!auth) return;

    this.user = mapFirebaseUser(auth.currentUser);

    void getRedirectResult(auth).catch(() => {
      // Ignore redirect errors on initial load; auth state listener handles active user
    });

    onAuthStateChanged(auth, (fbUser) => {
      this.applyUser(mapFirebaseUser(fbUser));
    });
  }

  private applyUser(next: GoogleUserProfile | null): boolean {
    const changed =
      (this.user?.uid ?? null) !== (next?.uid ?? null) ||
      this.user?.name !== next?.name ||
      this.user?.picture !== next?.picture;
    this.user = next;
    if (changed) {
      for (const cb of this.listeners) {
        cb(this.user);
      }
    }
    return changed;
  }

  public isConfigured(): boolean {
    return isFirebaseConfigured();
  }

  public getUser(): GoogleUserProfile | null {
    return this.user;
  }

  public onAuthChange(cb: (user: GoogleUserProfile | null) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public async signIn(): Promise<GoogleSignInResult> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return {
        ok: false,
        reason: 'missing_config',
        message:
          t('Cloud leaderboards are not configured yet — set VITE_FIREBASE_* environment variables.'),
      };
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await signInWithPopup(auth, provider);
      const profile = mapFirebaseUser(cred.user);
      if (!profile) {
        return {
          ok: false,
          reason: 'error',
          message: t('Signed in, but failed to load Google profile.'),
        };
      }
      this.applyUser(profile);
      return { ok: true, user: profile };
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return {
          ok: false,
          reason: 'cancelled',
          message: t('Google sign-in cancelled.'),
        };
      }

      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, provider);
          return {
            ok: false,
            reason: 'redirecting',
            message: t('Redirecting to Google Sign-In…'),
          };
        } catch {
          return {
            ok: false,
            reason: 'error',
            message: t('Popup was blocked and redirect sign-in failed.'),
          };
        }
      }

      const msg =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message)
          : t('Google sign-in failed.');
      return {
        ok: false,
        reason: 'error',
        message: msg,
      };
    }
  }

  public async signOut(): Promise<void> {
    this.applyUser(null);
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignore sign-out errors
    }
  }
}
