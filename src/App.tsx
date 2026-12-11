import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Globe,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareWarning,
  QrCode,
  Shield,
  Type as TypeIcon,
  Users,
  X,
} from 'lucide-react';
import { auth, logOutUser, signInWithGoogle } from './lib/firebase';
import {
  SEEDED_COMMUNITY_REPORTS,
  SUPPORTED_LANGUAGES,
  UI_TRANSLATIONS,
} from './data/translations';
import type {
  ActiveModule,
  AnalysisReport,
  CommunityScamReport,
  ScanHistoryItem,
  SupportedLanguage,
} from './types/cyberkavach';
import {
  clearLocalScanHistory,
  deleteCloudScanRecord,
  fetchCloudScanHistory,
  fetchCommunityScamReports,
  loadLocalScanHistory,
  saveCloudScanRecord,
  saveLocalScanHistory,
  syncUserProfile,
} from './services/cyberkavachService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { MessageScannerView } from './components/MessageScannerView';
import { UrlScannerView } from './components/UrlScannerView';
import { QrScannerView } from './components/QrScannerView';
import {
  CommunityWatchView,
  type CommunityReportPrefill,
} from './components/CommunityWatchView';
import { redactSensitiveInfo } from './utils/privacy';

function CyberkavachApp() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('overview');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [largeTextMode, setLargeTextMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>(() =>
    loadLocalScanHistory()
  );
  const [totalRedactions, setTotalRedactions] = useState(0);
  const [communityReports, setCommunityReports] = useState<CommunityScamReport[]>(
    SEEDED_COMMUNITY_REPORTS
  );
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [reportPrefill, setReportPrefill] = useState<CommunityReportPrefill | null>(null);

  const copy = UI_TRANSLATIONS[language];

  // Toggle accessible large-text mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (largeTextMode) {
      root.classList.add('large-text-mode');
    } else {
      root.classList.remove('large-text-mode');
    }
  }, [largeTextMode]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load public community reports from Firestore merged with baseline advisories
  useEffect(() => {
    let active = true;
    const loadReports = async () => {
      setIsLoadingReports(true);
      try {
        const cloudReports = await fetchCommunityScamReports();
        if (!active) return;
        const merged = [...cloudReports, ...SEEDED_COMMUNITY_REPORTS];
        setCommunityReports(merged);
      } catch (err) {
        console.error('Community feed load fallback:', err);
        if (active) {
          setCommunityReports(SEEDED_COMMUNITY_REPORTS);
        }
      } finally {
        if (active) setIsLoadingReports(false);
      }
    };
    void loadReports();
    return () => {
      active = false;
    };
  }, []);

  // Sync profile and load cloud scan history when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setScanHistory(loadLocalScanHistory());
      return;
    }

    let cancelled = false;
    const loadUserWorkspace = async () => {
      try {
        await syncUserProfile(user, {
          preferredLanguage: language,
          largeTextMode,
        });
        const cloudScans = await fetchCloudScanHistory(user.uid);
        if (!cancelled) {
          const localScans = loadLocalScanHistory();
          const combined = [...cloudScans, ...localScans].slice(0, 25);
          setScanHistory(combined);
        }
      } catch (err) {
        console.error('Failed to sync user workspace:', err);
      }
    };
    void loadUserWorkspace();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? 'Sign-in popup was closed or blocked. Please allow popups and try again.'
          : 'Unable to sign in.'
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await logOutUser();
  };

  const handleScanCompleted = useCallback(
    async (report: AnalysisReport, rawInput: string) => {
      if (report.redaction.redactionCount > 0) {
        setTotalRedactions((prev) => prev + report.redaction.redactionCount);
      }

      const scrubbedSnippet = redactSensitiveInfo(rawInput.trim()).redactedText.slice(0, 235);
      const localItem: ScanHistoryItem = {
        id: `local_${Date.now()}`,
        scanType: report.scanType,
        previewSnippet: scrubbedSnippet || 'Scanned item',
        riskScore: report.riskScore,
        riskLevel: report.riskLevel,
        scamType: report.scamType,
        language: report.language,
        createdAt: report.analyzedAt,
        source: 'local',
      };

      if (user) {
        try {
          const savedCloud = await saveCloudScanRecord(user.uid, report, rawInput);
          setScanHistory((prev) => [savedCloud, ...prev].slice(0, 25));
          return;
        } catch (err) {
          console.error('Falling back to local scan history:', err);
        }
      }

      const updatedLocal = saveLocalScanHistory(localItem);
      setScanHistory(updatedLocal);
    },
    [user]
  );

  const handleDeleteHistoryItem = async (item: ScanHistoryItem) => {
    if (item.source === 'cloud' && user) {
      try {
        await deleteCloudScanRecord(user.uid, item.id);
      } catch (err) {
        console.error('Failed to delete cloud scan record:', err);
        return;
      }
    }
    setScanHistory((prev) => {
      const next = prev.filter((x) => x.id !== item.id);
      if (item.source === 'local') {
        try {
          localStorage.setItem(
            'cyberkavach_local_scan_history_v1',
            JSON.stringify(next.filter((x) => x.source === 'local'))
          );
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const handleClearLocalHistory = () => {
    clearLocalScanHistory();
    setScanHistory((prev) => prev.filter((x) => x.source !== 'local'));
  };

  const handlePrefillCommunityReport = useCallback((prefill: CommunityReportPrefill) => {
    setReportPrefill(prefill);
    setActiveModule('community');
  }, []);

  const navItems: Array<{ id: ActiveModule; label: string; Icon: React.ElementType }> = [
    { id: 'overview', label: copy.navOverview, Icon: LayoutDashboard },
    { id: 'message', label: copy.navMessage, Icon: MessageSquareWarning },
    { id: 'url', label: copy.navUrl, Icon: Globe },
    { id: 'qr', label: copy.navQr, Icon: QrCode },
    { id: 'community', label: copy.navCommunity, Icon: Users },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeModule)?.label ?? copy.navOverview;

  const navigateTo = (module: ActiveModule) => {
    setActiveModule(module);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200">
          <Shield className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            CYBERKAVACH
          </span>
        </div>

        <nav aria-label="Primary modules" className="flex-1 p-4 space-y-1">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeModule === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Accessibility & Language Controls */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="sidebar-language-select"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Languages className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              Language
            </label>
            <select
              id="sidebar-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setLargeTextMode((prev) => !prev)}
            aria-pressed={largeTextMode}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              largeTextMode
                ? 'bg-blue-50 border-blue-300 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <TypeIcon className="w-3.5 h-3.5" aria-hidden="true" />
              {copy.largeTextLabel}
            </span>
            <span className="font-mono text-[11px]">{largeTextMode ? 'On' : 'Off'}</span>
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed">{copy.tagline}</p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-700" aria-hidden="true" />
                <span className="text-base font-bold text-slate-900">CYBERKAVACH</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex-1 p-4 space-y-1">
              {navItems.map(({ id, label, Icon }) => {
                const active = activeModule === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 space-y-3">
              <label htmlFor="mobile-language-select" className="text-xs font-medium text-slate-600 block">
                Language
              </label>
              <select
                id="mobile-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setLargeTextMode((prev) => !prev)}
                aria-pressed={largeTextMode}
                className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-800"
              >
                <span>{copy.largeTextLabel}</span>
                <span className="font-mono">{largeTextMode ? 'On' : 'Off'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Contextual Top Bar (Single Row, <=15% Mobile Height) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-bold tracking-tight text-slate-900 lg:hidden whitespace-nowrap">
                CYBERKAVACH
              </span>
              <span className="text-slate-400 hidden lg:inline" aria-hidden="true">
                CYBERKAVACH
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-800 truncate hidden sm:inline">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs font-medium text-slate-700 truncate max-w-[160px]">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  {copy.signOutBtn}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="sm:hidden">Sign in</span>
                <span className="hidden sm:inline">{copy.signInBtn}</span>
              </button>
            )}
          </div>
        </header>

        {authError && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between gap-2"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-amber-800 font-medium hover:underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeModule === 'overview' && (
            <OverviewView
              copy={copy}
              scanHistory={scanHistory}
              communityReports={communityReports}
              totalRedactions={totalRedactions}
              accountLabel={user ? user.displayName || 'Signed-in Member' : 'Local Session'}
              onNavigate={navigateTo}
              onDeleteHistoryItem={(item) => void handleDeleteHistoryItem(item)}
              onClearLocalHistory={handleClearLocalHistory}
            />
          )}

          {activeModule === 'message' && (
            <MessageScannerView
              language={language}
              copy={copy}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'url' && (
            <UrlScannerView
              language={language}
              copy={copy}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'qr' && (
            <QrScannerView
              language={language}
              copy={copy}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'community' && (
            <CommunityWatchView
              user={user}
              copy={copy}
              reports={communityReports}
              isLoadingReports={isLoadingReports}
              prefill={reportPrefill}
              onClearPrefill={() => setReportPrefill(null)}
              onReportSubmitted={(created) =>
                setCommunityReports((prev) => [created, ...prev])
              }
              onReportUpdated={(reportId, patch) =>
                setCommunityReports((prev) =>
                  prev.map((r) => (r.id === reportId ? { ...r, ...patch } : r))
                )
              }
              onSignIn={() => void handleSignIn()}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>CYBERKAVACH — {copy.tagline}</span>
            <span>{copy.privacyBadgeText}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CyberkavachApp />
    </ErrorBoundary>
  );
}
