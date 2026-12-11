import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Globe,
  Languages,
  MessageSquareWarning,
  QrCode,
  Search,
  Trash2,
  Users,
  WifiOff,
} from 'lucide-react';
import { CyberkavachLogo } from './CyberkavachLogo';
import type {
  ActiveModule,
  CommunityScamReport,
  ScanHistoryItem,
  ScanType,
} from '../types/cyberkavach';
import type { UiCopy } from '../data/translations';
import {
  buildScanHistoryTextReport,
  downloadTextReport,
  getReportFilename,
} from '../utils/reportExport';
import {
  detectQuickCheckTarget,
  filterScanHistory,
} from '../utils/quickCheckHelpers';

interface OverviewViewProps {
  copy: UiCopy;
  scanHistory: ScanHistoryItem[];
  communityReports: CommunityScamReport[];
  totalRedactions: number;
  accountLabel: string;
  localOnlyMode: boolean;
  onToggleLocalOnly: () => void;
  onNavigate: (module: ActiveModule) => void;
  onQuickCheck: (channel: ScanType, input: string) => void;
  onDeleteHistoryItem: (item: ScanHistoryItem) => void;
  onClearLocalHistory: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/cyberkavach_vault_hero_1796992677986.jpg';

const QUICK_SAMPLES: Array<{ label: string; value: string }> = [
  {
    label: 'Phishing bank link',
    value: 'http://sbi-kyc-verify-update.xyz/pan-login',
  },
  {
    label: 'Fake KYC SMS',
    value:
      'URGENT: Your bank account will be blocked tonight. Update PAN KYC immediately at http://bank-kyc-alert.xyz and confirm OTP 482910.',
  },
  {
    label: 'Fake UPI refund QR',
    value: 'upi://pay?pa=cashback.refund@okaxis&pn=Instant%20Refund&am=4999&tn=Receive%20Refund',
  },
];

function riskTextColor(level: string): string {
  if (level === 'Critical' || level === 'High') return 'text-red-700 dark:text-red-300 font-semibold';
  if (level === 'Medium') return 'text-amber-700 dark:text-amber-300 font-semibold';
  if (level === 'Safe') return 'text-emerald-700 dark:text-[#42dcbe] font-semibold';
  return 'text-slate-700 dark:text-slate-300 font-medium';
}

function riskBarColor(level: string): string {
  if (level === 'Critical' || level === 'High') return 'bg-red-600 dark:bg-red-400';
  if (level === 'Medium') return 'bg-amber-500 dark:bg-amber-400';
  if (level === 'Safe') return 'bg-emerald-600 dark:bg-[#42dcbe]';
  return 'bg-slate-400 dark:bg-slate-500';
}

function formatScanType(type: string): string {
  if (type === 'message') return 'Message';
  if (type === 'url') return 'URL';
  return 'QR Code';
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  copy,
  scanHistory,
  communityReports,
  totalRedactions,
  accountLabel,
  localOnlyMode,
  onToggleLocalOnly,
  onNavigate,
  onQuickCheck,
  onDeleteHistoryItem,
  onClearLocalHistory,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [exportedRecently, setExportedRecently] = useState(false);

  const [quickInput, setQuickInput] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  const [historyFilter, setHistoryFilter] = useState<'all' | ScanType>('all');
  const [historySearch, setHistorySearch] = useState('');

  const quickPreview = useMemo(() => {
    if (!quickInput.trim()) return null;
    return detectQuickCheckTarget(quickInput);
  }, [quickInput]);

  const filteredHistory = useMemo(
    () => filterScanHistory(scanHistory, historyFilter, historySearch),
    [scanHistory, historyFilter, historySearch]
  );

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const detected = detectQuickCheckTarget(quickInput);
    if (!detected.valid) {
      setQuickError(detected.error ?? 'Enter a link, UPI payload, or message to inspect.');
      return;
    }
    setQuickError(null);
    onQuickCheck(detected.channel, detected.normalized);
  };

  const handleExportReport = () => {
    const text = buildScanHistoryTextReport({
      scanHistory,
      totalRedactions,
      accountLabel,
    });
    downloadTextReport(text, getReportFilename());
    setExportedRecently(true);
    window.setTimeout(() => setExportedRecently(false), 2500);
  };

  const highRiskCount = scanHistory.filter(
    (s) => s.riskLevel === 'High' || s.riskLevel === 'Critical'
  ).length;
  const verifiedAlertsCount = communityReports.filter(
    (r) => r.status === 'verified_threat'
  ).length;

  const moduleCards: Array<{
    id: ActiveModule;
    num: string;
    title: string;
    desc: string;
    cta: string;
    Icon: React.ElementType;
  }> = [
    {
      id: 'message',
      num: '01',
      title: copy.navMessage,
      desc: 'Analyze SMS, WhatsApp, and email texts for fake KYC threats, OTP traps, and social engineering.',
      cta: 'Open analyzer',
      Icon: MessageSquareWarning,
    },
    {
      id: 'url',
      num: '02',
      title: copy.navUrl,
      desc: 'Inspect website addresses for brand lookalikes, punycode tricks, risky domains, and unencrypted logins.',
      cta: 'Scan a link',
      Icon: Globe,
    },
    {
      id: 'qr',
      num: '03',
      title: copy.navQr,
      desc: 'Decode QR images safely without opening them—catch fraudulent UPI collect requests and phishing links.',
      cta: 'Inspect QR code',
      Icon: QrCode,
    },
    {
      id: 'community',
      num: '04',
      title: copy.navCommunity,
      desc: 'Search verified regional scam alerts and report new fraud links or UPI handles to protect others.',
      cta: 'View alerts',
      Icon: Users,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial 2-Column Hero Split with Instant Quick-Check */}
      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-7">
          <div className="space-y-3.5">
            <p className="text-xs font-medium text-blue-700 dark:text-[#42dcbe]">
              {copy.tagline} · Privacy-First Digital Protection
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight leading-[1.18] text-balance">
              {copy.heroTitle}
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-[#b6c7d8] leading-relaxed max-w-xl">
              {copy.heroSubtitle}
            </p>
          </div>

          {/* Instant Smart Quick-Check Bar */}
          <div className="space-y-3">
            <form
              onSubmit={handleQuickSubmit}
              aria-label="Instant threat inspection"
              className="space-y-2"
            >
              <label
                htmlFor="overview-quick-check"
                className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-[#c7d7e8]"
              >
                <span>Instant Smart Check — auto-detects links, UPI QRs, or SMS text</span>
                {quickPreview?.valid && (
                  <span
                    data-testid="quick-check-detected"
                    className="font-mono text-[11px] text-blue-700 dark:text-[#42dcbe]"
                  >
                    Route: {quickPreview.label}
                  </span>
                )}
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 text-slate-400 dark:text-[#7f97b0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="overview-quick-check"
                    type="text"
                    value={quickInput}
                    onChange={(e) => {
                      setQuickInput(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    placeholder="Paste a link, UPI handle, or suspicious SMS…"
                    className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-slate-50/70 dark:bg-[#0c192b] pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:bg-white dark:focus:bg-[#0c192b] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="quick-check-submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect Now
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {quickError && (
                <p
                  role="alert"
                  data-testid="quick-check-error"
                  className="text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {quickError}
                </p>
              )}
            </form>

            {/* Sample Quick Triggers + Secondary Utility Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                <span className="text-slate-500 dark:text-[#8ea5bc]">Try:</span>
                {QUICK_SAMPLES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setQuickInput(sample.value);
                      setQuickError(null);
                    }}
                    className="text-slate-700 dark:text-[#c7d7e8] hover:text-blue-700 dark:hover:text-[#42dcbe] underline decoration-slate-300 dark:decoration-[#355175] underline-offset-4 transition-colors whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleLocalOnly}
                aria-pressed={localOnlyMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  localOnlyMode
                    ? 'bg-blue-50 dark:bg-[#18314f] border-blue-300 dark:border-[#42dcbe]/70 text-blue-800 dark:text-[#42dcbe]'
                    : 'bg-white dark:bg-[#0e1d31] border-slate-200 dark:border-[#243b57] text-slate-600 dark:text-[#b6c7d8] hover:bg-slate-50 dark:hover:bg-[#162942]'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {localOnlyMode ? 'Local-Only Active' : 'Local-Only Mode'}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#9cb2c9] pt-2 border-t border-slate-100 dark:border-[#1d324c]">
            <span>Explainable AI &amp; Offline Rules</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>13 Translation &amp; Regional Languages</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>Automatic PII Masking</span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#121e2b] relative min-h-[240px] lg:min-h-full">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Precision-machined brushed titanium and sapphire-cobalt CYBERKAVACH protective monolith on dark architectural slate"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-800 to-slate-900 text-[#42dcbe]">
              <CyberkavachLogo size={56} className="mb-3" />
              <span className="text-sm font-semibold">CYBERKAVACH Shield</span>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width 4-Column Operational Summary Strip */}
      <section
        aria-label="Protection overview metrics"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#243b57] overflow-hidden"
      >
        <a
          href="#recent-scan-history"
          className="p-5 space-y-1 hover:bg-slate-50/70 dark:hover:bg-[#162942]/60 transition-colors block"
        >
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9] flex items-center justify-between gap-2">
            <span>Checks Run</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 dark:text-[#7f97b0]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#e6f0fa]">
            {scanHistory.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">Saved in redacted log</div>
        </a>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9]">High-Risk Threats Blocked</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-300">
            {highRiskCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">Score 60/100 or above</div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('community')}
          className="p-5 space-y-1 text-left hover:bg-slate-50/70 dark:hover:bg-[#162942]/60 transition-colors"
        >
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9] flex items-center justify-between gap-2">
            <span>Verified Community Alerts</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 dark:text-[#7f97b0]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-[#42dcbe]">
            {verifiedAlertsCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">Active scam advisories</div>
        </button>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9]">Personal Details Masked</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-[#42dcbe]">
            {totalRedactions}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">OTPs, phones &amp; cards stripped</div>
        </div>
      </section>

      {/* Protection Modules Quick Launch */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-[#e6f0fa]">
            {copy.toolsHeading}
          </h2>
          <span className="text-xs text-slate-500 dark:text-[#9cb2c9]">
            {copy.toolsSubheading}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {moduleCards.map(({ id, num, title, desc, cta, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className="text-left p-5 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] hover:border-blue-400 dark:hover:border-[#42dcbe] rounded-xl transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between gap-5 group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Icon className="w-5 h-5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
                  <span className="font-mono text-[11px] text-slate-400 dark:text-[#6f89a4] tabular-nums">
                    {num}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa] group-hover:text-blue-700 dark:group-hover:text-[#42dcbe] transition-colors">
                    {title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                    {desc}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-blue-700 dark:text-[#42dcbe] inline-flex items-center gap-1">
                {cta}
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </div>

        {/* Dedicated Multilingual Scam & Warning Translator Strip */}
        <div className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Languages className="w-5 h-5 text-blue-700 dark:text-[#42dcbe] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa]">
                {copy.navTranslate}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                {copy.translateSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('translate')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-[#e6f0fa] bg-slate-100 dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-200/80 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copy.translateBtn}
            <ArrowRight className="w-4 h-4 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Recent Scan History Table with Live Search & Channel Filter */}
      <section
        id="recent-scan-history"
        className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#243b57] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa]">
                {copy.recentHistoryHeading}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#9cb2c9]">
                {copy.recentHistorySubtitle}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={scanHistory.length === 0}
                onClick={handleExportReport}
                aria-label="Export scan history and risk summary as text report"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {exportedRecently ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-[#42dcbe]" aria-hidden="true" />
                    Report Downloaded
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
                    {copy.exportReportBtn}
                  </>
                )}
              </button>
              {scanHistory.some((item) => item.source === 'local') && (
                <button
                  type="button"
                  onClick={onClearLocalHistory}
                  className="text-xs font-medium text-slate-600 dark:text-[#9cb2c9] hover:text-red-700 dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
                >
                  Clear local history
                </button>
              )}
            </div>
          </div>

          {scanHistory.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="relative flex-1 max-w-xs">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 dark:text-[#7f97b0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  aria-label="Filter recent scan history"
                  placeholder="Filter history by keyword or risk…"
                  className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
                />
              </div>

              <div
                role="tablist"
                aria-label="Filter scan history by channel"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0c192b] rounded-lg self-start"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'message', label: 'Message' },
                    { id: 'url', label: 'URL' },
                    { id: 'qr', label: 'QR Code' },
                  ] as const
                ).map((tab) => {
                  const active = historyFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHistoryFilter(tab.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white dark:bg-[#18314f] text-slate-900 dark:text-[#42dcbe] shadow-xs'
                          : 'text-slate-600 dark:text-[#9cb2c9] hover:text-slate-900 dark:hover:text-[#e6f0fa]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {scanHistory.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800 dark:text-[#e6f0fa]">
              No inspections recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-[#9cb2c9] max-w-md mx-auto">
              Use the Instant Smart Check bar above or open any analyzer to inspect your first message, URL, or QR code.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('message')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap"
            >
              Run First Check
            </button>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800 dark:text-[#e6f0fa]">
              No matching history entries
            </p>
            <button
              type="button"
              onClick={() => {
                setHistoryFilter('all');
                setHistorySearch('');
              }}
              className="text-xs font-medium text-blue-700 dark:text-[#42dcbe] hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#243b57] bg-slate-50 dark:bg-[#0e1d31] text-xs font-medium text-slate-500 dark:text-[#9cb2c9]">
                  <th className="py-2.5 px-6">Channel</th>
                  <th className="py-2.5 px-4">Redacted Content</th>
                  <th className="py-2.5 px-4">Classification</th>
                  <th className="py-2.5 px-4 text-right">Risk Score</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1d324c] text-sm">
                {filteredHistory.slice(0, 10).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-[#162942]/70 transition-colors">
                    <td className="py-3 px-6 whitespace-nowrap text-xs font-medium text-slate-700 dark:text-[#c7d7e8]">
                      {formatScanType(item.scanType)}
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="truncate text-slate-800 dark:text-[#e6f0fa] font-mono text-xs">
                        {item.previewSnippet}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-[#b6c7d8]">
                      {item.scamType}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs">
                      <div className="inline-flex items-center justify-end gap-2.5">
                        <div
                          aria-hidden="true"
                          className="hidden sm:block w-14 h-1.5 rounded-full bg-slate-200 dark:bg-[#1d324c] overflow-hidden"
                        >
                          <div
                            className={`h-full rounded-full ${riskBarColor(item.riskLevel)}`}
                            style={{ width: `${Math.min(100, Math.max(4, item.riskScore))}%` }}
                          />
                        </div>
                        <span className={riskTextColor(item.riskLevel)}>
                          {item.riskScore}/100 · {item.riskLevel}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteHistoryItem(item)}
                        aria-label={`Delete scan ${item.scamType}`}
                        className="p-1.5 text-slate-400 dark:text-[#8ea5bc] hover:text-red-700 dark:hover:text-red-300 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
