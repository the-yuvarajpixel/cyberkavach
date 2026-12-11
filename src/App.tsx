import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Globe,
  Languages,
  LayoutDashboard,
  Menu,
  MessageSquareWarning,
  Moon,
  QrCode,
  Sun,
  Type as TypeIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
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
  ScanType,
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
import { AccountMenu } from './components/AccountMenu';
import { CyberkavachLogo } from './components/CyberkavachLogo';
import { SignInModal } from './components/SignInModal';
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

  const {
    user,
    sessionRevision,
    authReady,
    isAuthenticating,
    authError,
    authNotice,
    isSignInModalOpen,
    clearAuthError,
    clearAuthNotice,
    openSignInModal,
    resendVerification,
    refreshSession,
    switchAccount,
    signOut,
  } = useAuth();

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
  const [urlPrefill, setUrlPrefill] = useState<string | null>(null);
  const [qrPrefill, setQrPrefill] = useState<string | null>(null);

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

  // Sync profile preferences and load cloud scan + translation history when verified user authenticates
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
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
  }, [authReady, user, sessionRevision]);

  // Debounced cloud sync whenever a verified signed-in user updates preferences (quota-efficient)
  useEffect(() => {
    if (!user || !user.emailVerified || hydratedUidRef.current !== user.uid) return;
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

      // In Local-Only mode or with unverified email, never transmit scan records to cloud storage
      if (user && user.emailVerified && !localOnlyMode) {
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

      if (user && user.emailVerified && !localOnlyMode) {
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

  const handleQuickCheck = useCallback((channel: ScanType, input: string) => {
    if (channel === 'url') {
      setUrlPrefill(input);
      setActiveModule('url');
      return;
    }
    if (channel === 'qr') {
      setQrPrefill(input);
      setActiveModule('qr');
      return;
    }
    setMessagePrefill(input);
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
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-[#223650]">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="inline-flex items-center gap-2.5 text-left group rounded-lg py-1 pr-2 whitespace-nowrap shrink-0"
          >
            <CyberkavachLogo size={26} />
            <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-[#e6f0fa] group-hover:text-blue-700 dark:group-hover:text-[#42dcbe] transition-colors whitespace-nowrap">
              CYBER<span className="text-blue-700 dark:text-[#42dcbe]">KAVACH</span>
            </span>
          </button>
        </div>

        <nav aria-label="Primary modules" className="flex-1 p-4 space-y-5 overflow-y-auto">
          <div className="space-y-1">
            <p className="px-3.5 pb-1 text-[11px] font-medium text-slate-400 dark:text-[#7f97b0]">
              Protection Workspace
            </p>
            {navItems.slice(0, 4).map(({ id, label, Icon }) => {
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
          </div>

          <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-[#1d324c]">
            <p className="px-3.5 pb-1 text-[11px] font-medium text-slate-400 dark:text-[#7f97b0]">
              Translate &amp; Community
            </p>
            {navItems.slice(4).map(({ id, label, Icon }) => {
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
          </div>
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
              <div className="flex items-center gap-2.5">
                <CyberkavachLogo size={24} />
                <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-[#e6f0fa] whitespace-nowrap">
                  CYBER<span className="text-blue-700 dark:text-[#42dcbe]">KAVACH</span>
                </span>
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
              <button
                type="button"
                onClick={() => navigateTo('overview')}
                className="inline-flex items-center gap-2 lg:hidden whitespace-nowrap shrink-0"
              >
                <CyberkavachLogo size={22} />
                <span className="font-bold tracking-tight text-slate-900 dark:text-[#e6f0fa]">
                  CYBER<span className="text-blue-700 dark:text-[#42dcbe]">KAVACH</span>
                </span>
              </button>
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
            <AccountMenu
              user={user}
              authReady={authReady}
              isAuthenticating={isAuthenticating}
              localOnlyMode={localOnlyMode}
              copy={copy}
              onOpenSignIn={() => openSignInModal('signin')}
              onSwitchGoogleAccount={() => void switchAccount()}
              onResendVerification={() => void resendVerification()}
              onRefreshSession={() => void refreshSession()}
              onSignOut={() => void signOut()}
            />
          </div>
        </header>

        {authError && !isSignInModalOpen && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-amber-800 dark:text-amber-200 font-medium hover:underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {authNotice && !isSignInModalOpen && (
          <div
            role="status"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 rounded-lg text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <span>{authNotice}</span>
            <button
              type="button"
              onClick={clearAuthNotice}
              className="text-emerald-800 dark:text-emerald-200 font-medium hover:underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {user && user.isAnonymous && (
          <div
            role="status"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 bg-blue-50 dark:bg-[#18314f] border border-blue-200 dark:border-[#2c4666] rounded-lg text-xs text-blue-900 dark:text-[#e6f0fa] flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              You are browsing as an Anonymous Guest. Sign in with Google or a verified email to enable Private Cloud Sync and Community Watch publishing.
            </span>
            <button
              type="button"
              onClick={() => openSignInModal('signin')}
              className="font-semibold text-blue-700 dark:text-[#42dcbe] hover:underline whitespace-nowrap"
            >
              Change Sign-in Method
            </button>
          </div>
        )}

        {user && !user.isAnonymous && !user.emailVerified && (
          <div
            role="status"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 bg-blue-50 dark:bg-[#18314f] border border-blue-200 dark:border-[#2c4666] rounded-lg text-xs text-blue-900 dark:text-[#e6f0fa] flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              Your email address is not verified yet. Verify your inbox link to enable Cloud Sync and Community Watch reporting.
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isAuthenticating}
                onClick={() => void resendVerification()}
                className="font-semibold text-blue-700 dark:text-[#42dcbe] hover:underline disabled:opacity-60 whitespace-nowrap"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                disabled={isAuthenticating}
                onClick={() => void refreshSession()}
                className="font-semibold text-slate-700 dark:text-[#e6f0fa] hover:underline disabled:opacity-60 whitespace-nowrap"
              >
                Refresh Status
              </button>
              <button
                type="button"
                onClick={() => openSignInModal('signin')}
                className="font-semibold text-blue-700 dark:text-[#42dcbe] hover:underline whitespace-nowrap"
              >
                Switch Method
              </button>
            </div>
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
              onQuickCheck={handleQuickCheck}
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
              prefillUrl={urlPrefill}
              onClearPrefill={() => setUrlPrefill(null)}
              onScanCompleted={(rep, raw) => void handleScanCompleted(rep, raw)}
              onPrefillCommunityReport={handlePrefillCommunityReport}
            />
          )}

          {activeModule === 'qr' && (
            <QrScannerView
              language={language}
              copy={copy}
              localOnlyMode={localOnlyMode}
              prefillPayload={qrPrefill}
              onClearPrefill={() => setQrPrefill(null)}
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
              onSignIn={() => openSignInModal('signin')}
              isAuthenticating={isAuthenticating}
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

      <SignInModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CyberkavachApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
