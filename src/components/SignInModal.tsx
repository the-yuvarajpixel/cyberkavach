import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth, type SignInDialogMode } from '../context/AuthContext';
import {
  validateDisplayName,
  validateEmailAddress,
  validatePassword,
} from '../utils/authHelpers';
import { CyberkavachLogo } from './CyberkavachLogo';

export const SignInModal: React.FC = () => {
  const {
    isSignInModalOpen,
    signInDialogMode,
    setSignInDialogMode,
    closeSignInModal,
    isAuthenticating,
    activeMethod,
    authError,
    authNotice,
    clearAuthError,
    clearAuthNotice,
    signIn,
    signInEmail,
    signUpEmail,
    sendPasswordReset,
    signInGuest,
  } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignInModalOpen) {
      setDisplayName('');
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setLocalError(null);
      return;
    }
    setLocalError(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isAuthenticating) {
        closeSignInModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSignInModalOpen, isAuthenticating, closeSignInModal]);

  if (!isSignInModalOpen) return null;

  const switchMode = (nextMode: SignInDialogMode) => {
    setSignInDialogMode(nextMode);
    setLocalError(null);
    clearAuthError();
    clearAuthNotice();
  };

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearAuthError();
    clearAuthNotice();

    if (signInDialogMode === 'reset') {
      const emailErr = validateEmailAddress(email);
      if (emailErr) {
        setLocalError(emailErr);
        return;
      }
      await sendPasswordReset(email);
      return;
    }

    if (signInDialogMode === 'signup') {
      const nameErr = validateDisplayName(displayName);
      if (nameErr) {
        setLocalError(nameErr);
        return;
      }
    }

    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      setLocalError(emailErr);
      return;
    }

    const passErr = validatePassword(password, signInDialogMode === 'signup');
    if (passErr) {
      setLocalError(passErr);
      return;
    }

    if (signInDialogMode === 'signup') {
      await signUpEmail(displayName, email, password);
    } else {
      await signInEmail(email, password);
    }
  };

  const combinedError = localError || authError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        onClick={() => {
          if (!isAuthenticating) closeSignInModal();
        }}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-modal-title"
        data-testid="signin-modal"
        className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-[#1d324c] flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-[#42dcbe]">
              <CyberkavachLogo size={20} />
              <span>CYBERKAVACH Account</span>
            </div>
            <h2
              id="signin-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight"
            >
              Choose a Sign-in Method
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9cb2c9]">
              Sync your redacted scan history, language preferences, and Community Watch reports securely.
            </p>
          </div>
          <button
            type="button"
            disabled={isAuthenticating}
            onClick={closeSignInModal}
            aria-label="Close sign-in dialog"
            className="p-1.5 rounded-lg text-slate-400 dark:text-[#8ea5bc] hover:text-slate-700 dark:hover:text-[#e6f0fa] hover:bg-slate-100 dark:hover:bg-[#18314f] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Method 1: Google Sign-In (Instant / Recommended) */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signIn()}
              data-testid="signin-method-google"
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-60 transition-colors"
            >
              {isAuthenticating && activeMethod === 'google' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.74 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.88s2.59-5.88 5.76-5.88c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.14-1.27z"
                  />
                </svg>
              )}
              <span>
                {isAuthenticating && activeMethod === 'google'
                  ? 'Connecting to Google…'
                  : 'Continue with Google'}
              </span>
            </button>
            <p className="text-[11px] text-center text-slate-500 dark:text-[#8ea5bc]">
              Instant verified sign-in — enables Private Cloud Sync immediately.
            </p>
          </div>

          {/* Divider */}
          <div className="relative flex items-center" aria-hidden="true">
            <div className="flex-grow border-t border-slate-200 dark:border-[#243b57]" />
            <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-[#7f97b0]">
              Or email &amp; password
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-[#243b57]" />
          </div>

          {/* Method 2: Email & Password Tabs */}
          <div
            role="tablist"
            aria-label="Email authentication mode"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#0c192b] rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={signInDialogMode === 'signin'}
              onClick={() => switchMode('signin')}
              data-testid="auth-tab-signin"
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                signInDialogMode === 'signin'
                  ? 'bg-white dark:bg-[#18314f] text-slate-900 dark:text-[#42dcbe] shadow-xs'
                  : 'text-slate-600 dark:text-[#9cb2c9] hover:text-slate-900 dark:hover:text-[#e6f0fa]'
              }`}
            >
              Email Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={signInDialogMode === 'signup'}
              onClick={() => switchMode('signup')}
              data-testid="auth-tab-signup"
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                signInDialogMode === 'signup'
                  ? 'bg-white dark:bg-[#18314f] text-slate-900 dark:text-[#42dcbe] shadow-xs'
                  : 'text-slate-600 dark:text-[#9cb2c9] hover:text-slate-900 dark:hover:text-[#e6f0fa]'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Inline Error or Success Notice */}
          {combinedError && (
            <div
              role="alert"
              data-testid="signin-modal-error"
              className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs text-red-800 dark:text-red-200 leading-relaxed"
            >
              {combinedError}
            </div>
          )}

          {authNotice && (
            <div
              role="status"
              data-testid="signin-modal-notice"
              className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed"
            >
              {authNotice}
            </div>
          )}

          {/* Email / Password / Reset Form */}
          <form onSubmit={(e) => void handleFormSubmit(e)} noValidate className="space-y-3.5">
            {signInDialogMode === 'signup' && (
              <div className="space-y-1">
                <label
                  htmlFor="auth-display-name"
                  className="block text-xs font-medium text-slate-700 dark:text-[#c7d7e8]"
                >
                  Full Name
                </label>
                <div className="relative">
                  <UserRound
                    className="w-4 h-4 text-slate-400 dark:text-[#7f97b0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-display-name"
                    type="text"
                    autoComplete="name"
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 dark:text-[#c7d7e8]"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-slate-400 dark:text-[#7f97b0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
                />
              </div>
            </div>

            {signInDialogMode !== 'reset' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700 dark:text-[#c7d7e8]"
                  >
                    Password
                  </label>
                  {signInDialogMode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      data-testid="auth-forgot-password-btn"
                      className="text-[11px] font-medium text-blue-700 dark:text-[#42dcbe] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-slate-400 dark:text-[#7f97b0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      signInDialogMode === 'signup' ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      signInDialogMode === 'signup'
                        ? 'At least 8 characters with letters & numbers'
                        : 'Enter your password'
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] pl-9 pr-10 py-2 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="p-1.5 text-slate-400 dark:text-[#8ea5bc] hover:text-slate-700 dark:hover:text-[#e6f0fa] absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              data-testid="signin-email-submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-900 dark:text-[#e6f0fa] bg-slate-100 dark:bg-[#18314f] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-200/80 dark:hover:bg-[#1f3d62] disabled:opacity-60 transition-colors"
            >
              {isAuthenticating && activeMethod === 'password' && (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              )}
              <span>
                {signInDialogMode === 'reset'
                  ? 'Send Password Reset Email'
                  : signInDialogMode === 'signup'
                    ? 'Create Account with Email'
                    : 'Sign In with Email'}
              </span>
            </button>

            {signInDialogMode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="w-full text-center text-xs font-medium text-blue-700 dark:text-[#42dcbe] hover:underline pt-1"
              >
                Back to Email Sign In
              </button>
            )}
          </form>

          {/* Method 3: Anonymous Guest Sign-In */}
          <div className="pt-3 border-t border-slate-100 dark:border-[#1d324c] space-y-2">
            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => void signInGuest()}
              data-testid="signin-method-guest"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-[#c7d7e8] bg-white dark:bg-[#0c192b] border border-slate-200 dark:border-[#243b57] hover:bg-slate-50 dark:hover:bg-[#162942] disabled:opacity-60 transition-colors"
            >
              {isAuthenticating && activeMethod === 'anonymous' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-slate-500 dark:text-[#9cb2c9] shrink-0" aria-hidden="true" />
              )}
              <span>Continue as Anonymous Guest</span>
            </button>
            <p className="text-[11px] text-center text-slate-500 dark:text-[#8ea5bc]">
              Anonymous sessions keep scans local on this device; verify an email or sign in with Google to sync across devices.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
