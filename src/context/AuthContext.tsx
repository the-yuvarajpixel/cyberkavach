import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  logOutUser,
  refreshCurrentUserSession,
  resendCurrentUserVerification,
  resetUserPassword,
  signInAsAnonymousGuest,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import { formatFirebaseAuthError, type SignInMethodId } from '../utils/authHelpers';

export type SignInDialogMode = 'signin' | 'signup' | 'reset';

interface AuthContextValue {
  user: User | null;
  sessionRevision: number;
  authReady: boolean;
  isAuthenticating: boolean;
  activeMethod: SignInMethodId | null;
  authError: string | null;
  authNotice: string | null;
  isSignInModalOpen: boolean;
  signInDialogMode: SignInDialogMode;
  clearAuthError: () => void;
  clearAuthNotice: () => void;
  openSignInModal: (mode?: SignInDialogMode) => void;
  closeSignInModal: () => void;
  setSignInDialogMode: (mode: SignInDialogMode) => void;
  signIn: () => Promise<boolean>;
  signInEmail: (email: string, password: string) => Promise<boolean>;
  signUpEmail: (displayName: string, email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  signInGuest: () => Promise<boolean>;
  resendVerification: () => Promise<boolean>;
  refreshSession: () => Promise<boolean>;
  switchAccount: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [sessionRevision, setSessionRevision] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [activeMethod, setActiveMethod] = useState<SignInMethodId | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isSignInModalOpen, setIsSignInModalOpen] = useState(false);
  const [signInDialogMode, setSignInDialogMode] = useState<SignInDialogMode>('signin');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const openSignInModal = useCallback((mode: SignInDialogMode = 'signin') => {
    setAuthError(null);
    setAuthNotice(null);
    setSignInDialogMode(mode);
    setIsSignInModalOpen(true);
  }, []);

  const closeSignInModal = useCallback(() => {
    setIsSignInModalOpen(false);
  }, []);

  const runGoogleSignIn = useCallback(async (): Promise<boolean> => {
    if (isAuthenticating) return false;
    setAuthError(null);
    setAuthNotice(null);
    setIsAuthenticating(true);
    setActiveMethod('google');
    try {
      await signInWithGoogle();
      setIsSignInModalOpen(false);
      return true;
    } catch (err: unknown) {
      setAuthError(formatFirebaseAuthError(err, 'google'));
      return false;
    } finally {
      setIsAuthenticating(false);
      setActiveMethod(null);
    }
  }, [isAuthenticating]);

  const runEmailSignIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (isAuthenticating) return false;
      setAuthError(null);
      setAuthNotice(null);
      setIsAuthenticating(true);
      setActiveMethod('password');
      try {
        await signInWithEmail(email, password);
        setIsSignInModalOpen(false);
        return true;
      } catch (err: unknown) {
        setAuthError(formatFirebaseAuthError(err, 'password'));
        return false;
      } finally {
        setIsAuthenticating(false);
        setActiveMethod(null);
      }
    },
    [isAuthenticating]
  );

  const runEmailSignUp = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      if (isAuthenticating) return false;
      setAuthError(null);
      setAuthNotice(null);
      setIsAuthenticating(true);
      setActiveMethod('password');
      try {
        await signUpWithEmail(displayName, email, password);
        setIsSignInModalOpen(false);
        setAuthNotice(
          'Account created. Check your inbox to verify your email address and unlock Cloud Sync and Community Watch reporting.'
        );
        return true;
      } catch (err: unknown) {
        setAuthError(formatFirebaseAuthError(err, 'password'));
        return false;
      } finally {
        setIsAuthenticating(false);
        setActiveMethod(null);
      }
    },
    [isAuthenticating]
  );

  const runPasswordReset = useCallback(
    async (email: string): Promise<boolean> => {
      if (isAuthenticating) return false;
      setAuthError(null);
      setAuthNotice(null);
      setIsAuthenticating(true);
      setActiveMethod('password');
      try {
        await resetUserPassword(email);
        setAuthNotice(
          `Password reset link sent to ${email.trim()}. Check your inbox or spam folder to set a new password.`
        );
        return true;
      } catch (err: unknown) {
        setAuthError(formatFirebaseAuthError(err, 'password'));
        return false;
      } finally {
        setIsAuthenticating(false);
        setActiveMethod(null);
      }
    },
    [isAuthenticating]
  );

  const runGuestSignIn = useCallback(async (): Promise<boolean> => {
    if (isAuthenticating) return false;
    setAuthError(null);
    setAuthNotice(null);
    setIsAuthenticating(true);
    setActiveMethod('anonymous');
    try {
      await signInAsAnonymousGuest();
      setIsSignInModalOpen(false);
      setAuthNotice(
        'Signed in as an Anonymous Guest. Sign in with Google or a verified email anytime to enable Cloud Sync.'
      );
      return true;
    } catch (err: unknown) {
      setAuthError(formatFirebaseAuthError(err, 'anonymous'));
      return false;
    } finally {
      setIsAuthenticating(false);
      setActiveMethod(null);
    }
  }, [isAuthenticating]);

  const runResendVerification = useCallback(async (): Promise<boolean> => {
    if (isAuthenticating) return false;
    setAuthError(null);
    setAuthNotice(null);
    setIsAuthenticating(true);
    setActiveMethod('password');
    try {
      await resendCurrentUserVerification();
      setAuthNotice(
        'Verification email sent. Open the link in your inbox, then click "Refresh Status".'
      );
      return true;
    } catch (err: unknown) {
      setAuthError(formatFirebaseAuthError(err, 'password'));
      return false;
    } finally {
      setIsAuthenticating(false);
      setActiveMethod(null);
    }
  }, [isAuthenticating]);

  const runRefreshSession = useCallback(async (): Promise<boolean> => {
    if (isAuthenticating) return false;
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      const refreshed = await refreshCurrentUserSession();
      if (refreshed) {
        // Keep the genuine Firebase User instance intact and bump revision to re-render
        setUser(refreshed);
        setSessionRevision((prev) => prev + 1);
        if (refreshed.emailVerified) {
          setAuthNotice('Email verified. Private Cloud Sync and Community Watch reporting are now enabled.');
          return true;
        }
        setAuthNotice('Email is still unverified. Click the verification link in your inbox, then refresh again.');
      }
      return false;
    } catch (err: unknown) {
      setAuthError(formatFirebaseAuthError(err, 'password'));
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, [isAuthenticating]);

  const handleSignOut = useCallback(async (): Promise<void> => {
    if (isAuthenticating) return;
    setAuthError(null);
    setAuthNotice(null);
    setIsAuthenticating(true);
    try {
      await logOutUser();
    } catch (err: unknown) {
      setAuthError(formatFirebaseAuthError(err, 'google'));
    } finally {
      setIsAuthenticating(false);
    }
  }, [isAuthenticating]);

  return (
    <AuthContext.Provider
      value={{
        user,
        sessionRevision,
        authReady,
        isAuthenticating,
        activeMethod,
        authError,
        authNotice,
        isSignInModalOpen,
        signInDialogMode,
        clearAuthError,
        clearAuthNotice,
        openSignInModal,
        closeSignInModal,
        setSignInDialogMode,
        signIn: runGoogleSignIn,
        signInEmail: runEmailSignIn,
        signUpEmail: runEmailSignUp,
        sendPasswordReset: runPasswordReset,
        signInGuest: runGuestSignIn,
        resendVerification: runResendVerification,
        refreshSession: runRefreshSession,
        switchAccount: runGoogleSignIn,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
