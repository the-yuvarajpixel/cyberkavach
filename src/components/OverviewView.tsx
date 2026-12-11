import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  Globe,
  Languages,
  MessageSquareWarning,
  QrCode,
  Shield,
  Trash2,
  Users,
  WifiOff,
} from 'lucide-react';
import type { ActiveModule, CommunityScamReport, ScanHistoryItem } from '../types/cyberkavach';
import type { UiCopy } from '../data/translations';
import {
  buildScanHistoryTextReport,
  downloadTextReport,
  getReportFilename,
} from '../utils/reportExport';

interface OverviewViewProps {
  copy: UiCopy;
  scanHistory: ScanHistoryItem[];
  communityReports: CommunityScamReport[];
  totalRedactions: number;
  accountLabel: string;
  localOnlyMode: boolean;
  onToggleLocalOnly: () => void;
  onNavigate: (module: ActiveModule) => void;
  onDeleteHistoryItem: (item: ScanHistoryItem) => void;
  onClearLocalHistory: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/cyberkavach_shield_hero_1796981810266.jpg';

function riskTextColor(level: string): string {
  if (level === 'Critical' || level === 'High') return 'text-red-700 dark:text-red-300 font-semibold';
  if (level === 'Medium') return 'text-amber-700 dark:text-amber-300 font-semibold';
  if (level === 'Safe') return 'text-emerald-700 dark:text-[#42dcbe] font-semibold';
  return 'text-slate-700 dark:text-slate-300 font-medium';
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
  onDeleteHistoryItem,
  onClearLocalHistory,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [exportedRecently, setExportedRecently] = useState(false);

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

  return (
    <div className="space-y-8">
      {/* Editorial 2-Column Hero Split */}
      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-blue-700 dark:text-[#42dcbe]">
              {copy.tagline} · Privacy-First Digital Protection
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight leading-tight text-balance">
              {copy.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#b6c7d8] leading-relaxed max-w-2xl">
              {copy.heroSubtitle}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('message')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copy.primaryCta}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('qr')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <QrCode className="w-4 h-4 text-slate-600 dark:text-[#42dcbe]" aria-hidden="true" />
                {copy.secondaryCta}
              </button>
              <button
                type="button"
                onClick={onToggleLocalOnly}
                aria-pressed={localOnlyMode}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  localOnlyMode
                    ? 'bg-blue-50 dark:bg-[#18314f] border-blue-300 dark:border-[#42dcbe]/70 text-blue-800 dark:text-[#42dcbe]'
                    : 'bg-slate-50 dark:bg-[#0e1d31] border-slate-200 dark:border-[#243b57] text-slate-700 dark:text-[#b6c7d8] hover:bg-slate-100 dark:hover:bg-[#162942]'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {localOnlyMode ? 'Local-Only Active' : 'Switch to Local-Only'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#9cb2c9]">
              <span>Explainable AI &amp; Offline Rules</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>13 Translation &amp; Regional Languages</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>Automatic PII Masking</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-100 dark:bg-[#0e1d31] relative min-h-[220px] lg:min-h-full">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="CYBERKAVACH brushed cobalt geometric protective shield"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-blue-50 dark:from-[#0e1d31] dark:to-[#18314f] text-blue-900 dark:text-[#42dcbe]">
              <Shield className="w-16 h-16 mb-3 stroke-[1.5]" aria-hidden="true" />
              <span className="text-sm font-semibold">CYBERKAVACH Shield</span>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width 4-Column Operational Summary Strip */}
      <section
        aria-label="Protection overview metrics"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#243b57]"
      >
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9]">Checks Run</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#e6f0fa]">
            {scanHistory.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">Saved in redacted log</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9]">High-Risk Threats Blocked</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-300">
            {highRiskCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">Score 60/100 or above</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-[#9cb2c9]">Verified Community Alerts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-[#42dcbe]">
            {verifiedAlertsCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#8ea5bc]">Active scam advisories</div>
        </div>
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
          <button
            type="button"
            onClick={() => onNavigate('message')}
            className="text-left p-5 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] hover:border-blue-400 dark:hover:border-[#42dcbe] rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <MessageSquareWarning className="w-5 h-5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa] group-hover:text-blue-700 dark:group-hover:text-[#42dcbe] transition-colors">
                {copy.navMessage}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                Analyze SMS, WhatsApp, and email texts for fake KYC threats, OTP traps, and social engineering.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 dark:text-[#42dcbe] inline-flex items-center gap-1">
              Open analyzer <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('url')}
            className="text-left p-5 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] hover:border-blue-400 dark:hover:border-[#42dcbe] rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <Globe className="w-5 h-5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa] group-hover:text-blue-700 dark:group-hover:text-[#42dcbe] transition-colors">
                {copy.navUrl}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                Inspect website addresses for brand lookalikes, punycode tricks, risky domains, and unencrypted logins.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 dark:text-[#42dcbe] inline-flex items-center gap-1">
              Scan a link <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('qr')}
            className="text-left p-5 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] hover:border-blue-400 dark:hover:border-[#42dcbe] rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <QrCode className="w-5 h-5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa] group-hover:text-blue-700 dark:group-hover:text-[#42dcbe] transition-colors">
                {copy.navQr}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                Decode QR images safely without opening them—catch fraudulent UPI collect requests and phishing links.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 dark:text-[#42dcbe] inline-flex items-center gap-1">
              Inspect QR code <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="text-left p-5 bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] hover:border-blue-400 dark:hover:border-[#42dcbe] rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <Users className="w-5 h-5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa] group-hover:text-blue-700 dark:group-hover:text-[#42dcbe] transition-colors">
                {copy.navCommunity}
              </h3>
              <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                Search verified regional scam alerts and report new fraud links or UPI handles to protect others.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 dark:text-[#42dcbe] inline-flex items-center gap-1">
              View community alerts <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>

        {/* Dedicated Multilingual Scam & Warning Translator Bar */}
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copy.translateBtn}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Recent Scan History Table */}
      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#243b57] flex flex-wrap items-center justify-between gap-3">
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

        {scanHistory.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800 dark:text-[#e6f0fa]">
              No inspections recorded yet
            </p>
            <p className="text-xs text-slate-500 dark:text-[#9cb2c9] max-w-md mx-auto">
              Run your first message, URL, or QR code inspection to see your risk history here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('message')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap"
            >
              Run First Check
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
                {scanHistory.slice(0, 8).map((item) => (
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
                      <span className={riskTextColor(item.riskLevel)}>
                        {item.riskScore}/100 · {item.riskLevel}
                      </span>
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
