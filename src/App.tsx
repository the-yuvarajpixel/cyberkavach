import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Globe,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  QrCode,
  Shield,
  Sun,
  Type as TypeIcon,
  Users,
  WifiOff,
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
  TextTranslationResult,
  TranslationHistoryItem,
} from './types/cyberkavach';
import type { TranslationLanguageCode } from './utils/translationHelpers';
import {
  clearLocalScanHistory,
  clearLocalTranslationHistory,
  deleteCloudScanRecord,
  deleteCloudTranslationRecord,
  fetchCloudScanHistory,
  fetchCloudTranslationHistory,
  fetchCommunityScamReports,
  loadLocalScanHistory,
  loadLocalTranslationHistory,
  saveCloudScanRecord,
  saveCloudTranslationRecord,
  saveLocalScanHistory,
  saveLocalTranslationHistory,
  syncUserProfile,
  updateCloudUserPreferences,
} from './services/cyberkavachService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { MessageScannerView } from './components/MessageScannerView';
import { UrlScannerView } from './components/UrlScannerView';
import { QrScannerView } from './components/QrScannerView';
import { TranslatorView } from './components/TranslatorView';
import {
  CommunityWatchView,
  type CommunityReportPrefill,
} from './components/CommunityWatchView';
import { redactSensitiveInfo } from './utils/privacy';

const THEME_STORAGE_KEY = 'cyberkavach_theme_v1';
const LOCAL_ONLY_STORAGE_KEY = 'cyberkavach_local_only_v1';

function readBooleanStorage(key: string, fallback: boolean): boolean {
  try {
    const val = localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
  } catch {
    // ignore
  }
  return fallback;
}

function CyberkavachApp() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('overview');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [defaultTranslationTarget, setDefaultTranslationTarget] =
    useState<TranslationLanguageCode>('hi');
  const [largeTextMode, setLargeTextMode] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    readBooleanStorage(THEME_STORAGE_KEY, false)
  );
  const [localOnlyMode, setLocalOnlyMode] = useState<boolean>(() =>
    readBooleanStorage(LOCAL_ONLY_STORAGE_KEY, false)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>(() =>
    loadLocalScanHistory()
  );
  const [translationHistory, setTranslationHistory] = useState<TranslationHistoryItem[]>(() =>
    loadLocalTranslationHistory()
  );
  const [totalRedactions, setTotalRedactions] = useState(0);
  const [communityReports, setCommunityReports] = useState<CommunityScamReport[]>(
    SEEDED_COMMUNITY_REPORTS
  );
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [reportPrefill, setReportPrefill] = useState<CommunityReportPrefill | null>(null);
  const [messagePrefill, setMessagePrefill] = useState<string | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const lastSavedPrefsRef = useRef<string>('');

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

  // Toggle CYBERKAVACH Dark Navy & Teal theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ONLY_STORAGE_KEY, String(localOnlyMode));
    } catch {
      // ignore
    }
  }, [localOnlyMode]);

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

  // Sync profile preferences and load cloud scan + translation history when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      hydratedUidRef.current = null;
      lastSavedPrefsRef.current = '';
      setScanHistory(loadLocalScanHistory());
      setTranslationHistory(loadLocalTranslationHistory());
      return;
    }

    let cancelled = false;
    const loadUserWorkspace = async () => {
      try {
        const hydratedPrefs = await syncUserProfile(user, {
          preferredLanguage: language,
          defaultTranslationTarget,
          largeTextMode,
          darkMode,
          localOnlyMode,
        });
        if (!cancelled) {
          setLanguage(hydratedPrefs.preferredLanguage);
          setDefaultTranslationTarget(hydratedPrefs.defaultTranslationTarget);
          setLargeTextMode(hydratedPrefs.largeTextMode);
          setDarkMode(hydratedPrefs.darkMode);
          setLocalOnlyMode(hydratedPrefs.localOnlyMode);
          lastSavedPrefsRef.current = JSON.stringify(hydratedPrefs);
          hydratedUidRef.current = user.uid;
        }

        const [cloudScans, cloudTranslations] = await Promise.all([
          fetchCloudScanHistory(user.uid),
          fetchCloudTranslationHistory(user.uid),
        ]);
        if (!cancelled) {
          const localScans = loadLocalScanHistory();
          setScanHistory([...cloudScans, ...localScans].slice(0, 25));

          const localTranslations = loadLocalTranslationHistory();
          setTranslationHistory([...cloudTranslations, ...localTranslations].slice(0, 25));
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

  // Debounced cloud sync whenever a signed-in user updates preferences (quota-efficient)
  useEffect(() => {
    if (!user || hydratedUidRef.current !== user.uid) return;
    const currentPrefs = {
      preferredLanguage: language,
      defaultTranslationTarget,
      largeTextMode,
      darkMode,
      localOnlyMode,
    };
    const serialized = JSON.stringify(currentPrefs);
    if (serialized === lastSavedPrefsRef.current) return;

    const timer = window.setTimeout(() => {
      lastSavedPrefsRef.current = serialized;
      void updateCloudUserPreferences(user, currentPrefs).catch((err) => {
        console.error('Failed to persist user preferences:', err);
      });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [user, language, defaultTranslationTarget, largeTextMode, darkMode, localOnlyMode]);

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

      // In Local-Only mode, never transmit scan records to cloud storage
      if (user && !localOnlyMode) {
        try {
          const savedCloud = await saveCloudScanRecord(user.uid, report, rawInput);
          setScanHistory((prev) => [savedCloud, ...prev].slice(0, 25));
          return;
        } catch (err) {
          console.error('Falling back to local scan history:', err);
        }
      }

      const updatedLocal = saveLocalScanHistory(localItem);
      setScanHistory((prev) => {
        const cloudOnly = prev.filter((item) => item.source === 'cloud');
        return [...updatedLocal, ...cloudOnly].slice(0, 25);
      });
    },
    [user, localOnlyMode]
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

  const handleTranslationCompleted = useCallback(
    async (rawSourceText: string, result: TextTranslationResult) => {
      if (result.redaction.redactionCount > 0) {
        setTotalRedactions((prev) => prev + result.redaction.redactionCount);
      }

      const sourceSnippet = (
        redactSensitiveInfo(rawSourceText.trim()).redactedText || 'Translated text'
      ).slice(0, 235);
      const translatedSnippet = (
        redactSensitiveInfo(result.translatedText.trim()).redactedText || 'Translated output'
      ).slice(0, 395);

      const localItem: TranslationHistoryItem = {
        id: `local_trn_${Date.now()}`,
        detectedLanguage: result.detectedLanguage || 'Detected',
        targetLanguage: result.targetLanguage,
        sourceSnippet,
        translatedSnippet,
        safetyToneNote: (result.safetyToneNote || '').slice(0, 235),
        createdAt: result.translatedAt,
        source: 'local',
      };

      if (user && !localOnlyMode) {
        try {
          const savedCloud = await saveCloudTranslationRecord(user.uid, rawSourceText, result);
          setTranslationHistory((prev) => [savedCloud, ...prev].slice(0, 25));
          return;
        } catch (err) {
          console.error('Falling back to local translation history:', err);
        }
      }

      const updatedLocal = saveLocalTranslationHistory(localItem);
      setTranslationHistory((prev) => {
        const cloudOnly = prev.filter((item) => item.source === 'cloud');
        return [...updatedLocal, ...cloudOnly].slice(0, 25);
      });
    },
    [user, localOnlyMode]
  );

  const handleDeleteTranslationItem = async (item: TranslationHistoryItem) => {
    if (item.source === 'cloud' && user) {
      try {
        await deleteCloudTranslationRecord(user.uid, item.id);
      } catch (err) {
        console.error('Failed to delete cloud translation record:', err);
        return;
      }
    }
    setTranslationHistory((prev) => {
      const next = prev.filter((x) => x.id !== item.id);
      if (item.source === 'local') {
        try {
          localStorage.setItem(
            'cyberkavach_local_translation_history_v1',
            JSON.stringify(next.filter((x) => x.source === 'local'))
          );
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const handleClearLocalTranslations = () => {
    clearLocalTranslationHistory();
    setTranslationHistory((prev) => prev.filter((x) => x.source !== 'local'));
  };

  const handlePrefillCommunityReport = useCallback((prefill: CommunityReportPrefill) => {
    setReportPrefill(prefill);
    setActiveModule('community');
  }, []);

  const handleSendToMessageScanner = useCallback((translatedText: string) => {
    setMessagePrefill(translatedText);
    setActiveModule('message');
  }, []);

  const navItems: Array<{ id: ActiveModule; label: string; Icon: React.ElementType }> = [
    { id: 'overview', label: copy.navOverview, Icon: LayoutDashboard },
    { id: 'message', label: copy.navMessage, Icon: MessageSquareWarning },
    { id: 'url', label: copy.navUrl, Icon: Globe },
    { id: 'qr', label: copy.navQr, Icon: QrCode },
    { id: 'translate', label: copy.navTranslate, Icon: Languages },
    { id: 'community', label: copy.navCommunity, Icon: Users },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeModule)?.label ?? copy.navOverview;

  const navigateTo = (module: ActiveModule) => {
    setActiveModule(module);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c192b] text-slate-900 dark:text-[#e6f0fa] flex flex-col lg:flex-row">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#102036] border-r border-slate-200 dark:border-[#223650]">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200 dark:border-[#223650]">
          <Shield className="w-5 h-5 text-blue-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-[#42dcbe] whitespace-nowrap">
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
                    ? 'bg-blue-50 dark:bg-[#18314f] text-blue-800 dark:text-[#42dcbe]'
                    : 'text-slate-600 dark:text-[#b6c7d8] hover:bg-slate-100 dark:hover:bg-[#162942] hover:text-slate-900 dark:hover:text-[#e6f0fa]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-700 dark:text-[#42dcbe]' : 'text-slate-400 dark:text-[#7f97b0]'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Accessibility, Offline Mode, Theme & Language Controls */}
        <div className="p-4 border-t border-slate-200 dark:border-[#223650] space-y-2.5">
          <div className="space-y-1">
            <label
              htmlFor="sidebar-language-select"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#b6c7d8]"
            >
              <Languages className="w-3.5 h-3.5 text-slate-400 dark:text-[#7f97b0]" aria-hidden="true" />
              {copy.languageLabel}
            </label>
            <select
              id="sidebar-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-[#e6f0fa] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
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
            onClick={() => setLocalOnlyMode((prev) => !prev)}
            aria-pressed={localOnlyMode}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              localOnlyMode
                ? 'bg-blue-50 dark:bg-[#18314f] border-blue-300 dark:border-[#42dcbe]/60 text-blue-800 dark:text-[#42dcbe]'
                : 'bg-white dark:bg-[#0c192b] border-slate-200 dark:border-[#243b57] text-slate-700 dark:text-[#c7d7e8] hover:bg-slate-50 dark:hover:bg-[#162942]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {copy.localOnlyLabel}
            </span>
            <span className="font-mono text-[11px]">{localOnlyMode ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-pressed={darkMode}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              darkMode
                ? 'bg-[#18314f] border-[#42dcbe]/60 text-[#42dcbe]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              {copy.darkThemeLabel}
            </span>
            <span className="font-mono text-[11px]">{darkMode ? 'Navy' : 'Light'}</span>
          </button>

          <button
            type="button"
            onClick={() => setLargeTextMode((prev) => !prev)}
            aria-pressed={largeTextMode}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              largeTextMode
                ? 'bg-blue-50 dark:bg-[#18314f] border-blue-300 dark:border-[#42dcbe]/60 text-blue-800 dark:text-[#42dcbe]'
                : 'bg-white dark:bg-[#0c192b] border-slate-200 dark:border-[#243b57] text-slate-700 dark:text-[#c7d7e8] hover:bg-slate-50 dark:hover:bg-[#162942]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <TypeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {copy.largeTextLabel}
            </span>
            <span className="font-mono text-[11px]">{largeTextMode ? 'On' : 'Off'}</span>
          </button>

          <p className="text-[11px] text-slate-500 dark:text-[#8ea5bc] leading-relaxed pt-0.5">
            {copy.tagline}
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#102036] h-full flex flex-col shadow-xl border-r border-slate-200 dark:border-[#223650]">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-[#223650]">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
                <span className="text-base font-bold text-slate-900 dark:text-[#42dcbe]">CYBERKAVACH</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 dark:text-[#b6c7d8] hover:text-slate-900 dark:hover:text-[#e6f0fa]"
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
                        ? 'bg-blue-50 dark:bg-[#18314f] text-blue-800 dark:text-[#42dcbe]'
                        : 'text-slate-700 dark:text-[#c7d7e8] hover:bg-slate-100 dark:hover:bg-[#162942]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-[#223650] space-y-2.5">
              <label
                htmlFor="mobile-language-select"
                className="text-xs font-medium text-slate-600 dark:text-[#b6c7d8] block"
              >
                {copy.languageLabel}
              </label>
              <select
                id="mobile-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3 py-2 text-sm text-slate-800 dark:text-[#e6f0fa]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setLocalOnlyMode((prev) => !prev)}
                aria-pressed={localOnlyMode}
                className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#243b57] text-slate-800 dark:text-[#e6f0fa]"
              >
                <span>{copy.localOnlyLabel}</span>
                <span className="font-mono">{localOnlyMode ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                aria-pressed={darkMode}
                className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#243b57] text-slate-800 dark:text-[#e6f0fa]"
              >
                <span>{copy.darkThemeLabel}</span>
                <span className="font-mono">{darkMode ? 'Navy' : 'Light'}</span>
              </button>

              <button
                type="button"
                onClick={() => setLargeTextMode((prev) => !prev)}
                aria-pressed={largeTextMode}
                className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#243b57] text-slate-800 dark:text-[#e6f0fa]"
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
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 dark:bg-[#102036]/95 backdrop-blur-xs border-b border-slate-200 dark:border-[#223650] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-[#b6c7d8] hover:text-slate-900 dark:hover:text-[#e6f0fa] rounded-md"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-bold tracking-tight text-slate-900 dark:text-[#42dcbe] lg:hidden whitespace-nowrap">
                CYBERKAVACH
              </span>
              <span className="text-slate-400 dark:text-[#7f97b0] hidden lg:inline" aria-hidden="true">
                CYBERKAVACH
              </span>
              <span className="text-slate-300 dark:text-[#355175] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-800 dark:text-[#e6f0fa] truncate hidden sm:inline">
                {activeNavLabel}
              </span>
              {localOnlyMode && (
                <>
                  <span className="text-slate-300 dark:text-[#355175] hidden md:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-medium text-blue-700 dark:text-[#42dcbe] hidden md:inline whitespace-nowrap">
                    Local-Only Offline Mode
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-[#c7d7e8] truncate max-w-[160px]">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  {copy.signOutBtn}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap shrink-0"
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
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-amber-800 dark:text-amber-200 font-medium hover:underline whitespace-nowrap"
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
              localOnlyMode={localOnlyMode}
              onToggleLocalOnly={() => setLocalOnlyMode((prev) => !prev)}
              onNavigate={navigateTo}
              onDeleteHistoryItem={(item) => void handleDeleteHistoryItem(item)}
              onClearLocalHistory={handleClearLocalHistory}
            />
          )}

          {activeModule === 'message' && (
            <MessageScannerView
              language={language}
              copy={copy}
              localOnlyMode={localOnlyMode}
              prefillText={messagePrefill}
              onClearPrefill={() => setMessagePrefill(null)}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'url' && (
            <UrlScannerView
              language={language}
              copy={copy}
              localOnlyMode={localOnlyMode}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'qr' && (
            <QrScannerView
              language={language}
              copy={copy}
              localOnlyMode={localOnlyMode}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'translate' && (
            <TranslatorView
              language={language}
              copy={copy}
              localOnlyMode={localOnlyMode}
              defaultTargetLanguage={defaultTranslationTarget}
              onDefaultTargetLanguageChange={setDefaultTranslationTarget}
              translationHistory={translationHistory}
              onTranslationCompleted={(raw, res) => void handleTranslationCompleted(raw, res)}
              onDeleteTranslationItem={(item) => void handleDeleteTranslationItem(item)}
              onClearLocalTranslations={handleClearLocalTranslations}
              onDisableLocalOnly={() => setLocalOnlyMode(false)}
              onSendToMessageScanner={handleSendToMessageScanner}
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

        <footer className="border-t border-slate-200 dark:border-[#223650] bg-white dark:bg-[#102036] px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#9cb2c9]">
            <span>CYBERKAVACH — {copy.tagline}</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{copy.privacyBadgeText}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <a
                href="/assets/aistudio/CYBERKAVACH_Demo_d369f9f6.html"
                download="CYBERKAVACH_Offline_Demo.html"
                className="font-medium text-blue-700 dark:text-[#42dcbe] hover:underline whitespace-nowrap"
              >
                Download Portable Offline Demo (.html)
              </a>
            </div>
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
