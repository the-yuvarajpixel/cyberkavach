import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ChevronDown,
  Cloud,
  CloudOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { UiCopy } from '../data/translations';
import { getAuthSessionSummary } from '../utils/authHelpers';

interface AccountMenuProps {
  user: User | null;
  authReady: boolean;
  isAuthenticating: boolean;
  localOnlyMode: boolean;
  copy: UiCopy;
  onOpenSignIn: () => void;
  onSwitchGoogleAccount: () => void;
  onResendVerification: () => void;
  onRefreshSession: () => void;
  onSignOut: () => void;
}

export const AccountMenu: React.FC<AccountMenuProps> = ({
  user,
  authReady,
  isAuthenticating,
  localOnlyMode,
  copy,
  onOpenSignIn,
  onSwitchGoogleAccount,
  onResendVerification,
  onRefreshSession,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const session = getAuthSessionSummary(user, localOnlyMode);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  if (!authReady) {
    return (
      <div
        aria-live="polite"
        data-testid="auth-loading-state"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-[#9cb2c9] whitespace-nowrap shrink-0"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        <span className="hidden sm:inline">Checking session…</span>
      </div>
    );
  }

  if (!user) {
    return (
      <button
        type="button"
        disabled={isAuthenticating}
        onClick={onOpenSignIn}
        data-testid="header-signin-btn"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        {isAuthenticating ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{isAuthenticating ? 'Signing in…' : 'Sign in'}</span>
      </button>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Account menu for ${session.displayName}`}
        data-testid="account-menu-trigger"
        onClick={() => setMenuOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2f4b6e] bg-white dark:bg-[#162942] hover:bg-slate-50 dark:hover:bg-[#1d3452] transition-colors whitespace-nowrap shrink-0"
      >
        {user.photoURL && !avatarFailed ? (
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-6 h-6 rounded-full object-cover shrink-0"
          />
        ) : (
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-full bg-blue-700 dark:bg-[#42dcbe] text-white dark:text-[#0c192b] text-[11px] font-bold inline-flex items-center justify-center shrink-0"
          >
            {session.initials}
          </span>
        )}
        <span className="hidden sm:inline text-xs font-medium text-slate-800 dark:text-[#e6f0fa] max-w-[140px] truncate">
          {session.displayName}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 dark:text-[#9cb2c9] transition-transform ${
            menuOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {menuOpen && (
        <div
          role="menu"
          aria-label="Account options"
          data-testid="account-menu-dropdown"
          className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] shadow-lg overflow-hidden z-50"
        >
          <div className="p-4 border-b border-slate-200 dark:border-[#243b57] space-y-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-[#e6f0fa] truncate">
                {session.displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-[#9cb2c9] truncate">
                {session.email}
              </p>
            </div>

            <div className="pt-1 space-y-1 text-xs">
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-[#c7d7e8]">
                {session.isVerified ? (
                  <ShieldCheck
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-[#42dcbe] shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="font-medium">{session.roleLabel}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-[#9cb2c9]">
                {localOnlyMode || !session.isVerified ? (
                  <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Cloud
                    className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{session.syncLabel}</span>
              </div>
            </div>
          </div>

          <div className="p-1.5 space-y-0.5">
            {!session.isAnonymous && !session.isVerified && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isAuthenticating}
                  onClick={() => {
                    setMenuOpen(false);
                    onResendVerification();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-[#42dcbe] hover:bg-blue-50 dark:hover:bg-[#18314f] disabled:opacity-50 rounded-lg transition-colors text-left"
                >
                  <MailCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isAuthenticating}
                  onClick={() => {
                    setMenuOpen(false);
                    onRefreshSession();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#e6f0fa] hover:bg-slate-100 dark:hover:bg-[#18314f] disabled:opacity-50 rounded-lg transition-colors text-left"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500 dark:text-[#9cb2c9] shrink-0" aria-hidden="true" />
                  Refresh Verification Status
                </button>
              </>
            )}

            <button
              type="button"
              role="menuitem"
              disabled={isAuthenticating}
              onClick={() => {
                setMenuOpen(false);
                onOpenSignIn();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#e6f0fa] hover:bg-slate-100 dark:hover:bg-[#18314f] disabled:opacity-50 rounded-lg transition-colors text-left"
            >
              <KeyRound className="w-3.5 h-3.5 text-slate-500 dark:text-[#9cb2c9] shrink-0" aria-hidden="true" />
              Change Sign-in Method
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isAuthenticating}
              onClick={() => {
                setMenuOpen(false);
                onSwitchGoogleAccount();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-[#e6f0fa] hover:bg-slate-100 dark:hover:bg-[#18314f] disabled:opacity-50 rounded-lg transition-colors text-left"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500 dark:text-[#9cb2c9] shrink-0" aria-hidden="true" />
              Switch Google Account
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isAuthenticating}
              onClick={() => {
                setMenuOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/35 disabled:opacity-50 rounded-lg transition-colors text-left"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {copy.signOutBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
