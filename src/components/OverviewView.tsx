import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  Globe,
  MessageSquareWarning,
  QrCode,
  Shield,
  Trash2,
  Users,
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
  onNavigate: (module: ActiveModule) => void;
  onDeleteHistoryItem: (item: ScanHistoryItem) => void;
  onClearLocalHistory: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/cyberkavach_shield_hero_1796981810266.jpg';

function riskTextColor(level: string): string {
  if (level === 'Critical' || level === 'High') return 'text-red-700 font-semibold';
  if (level === 'Medium') return 'text-amber-700 font-semibold';
  if (level === 'Safe') return 'text-emerald-700 font-semibold';
  return 'text-slate-700 font-medium';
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
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-blue-700">
              {copy.tagline} · Privacy-First Digital Protection
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
              {copy.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {copy.heroSubtitle}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('message')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copy.primaryCta}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('qr')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <QrCode className="w-4 h-4 text-slate-600" aria-hidden="true" />
                {copy.secondaryCta}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>Explainable AI Warnings</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>6 Indian &amp; English Languages</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>Automatic PII Masking</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-100 relative min-h-[220px] lg:min-h-full">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="CYBERKAVACH brushed cobalt geometric protective shield"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-blue-50 text-blue-900">
              <Shield className="w-16 h-16 mb-3 stroke-[1.5]" aria-hidden="true" />
              <span className="text-sm font-semibold">CYBERKAVACH Shield</span>
            </div>
          )}
        </div>
      </section>

      {/* Full-Width 4-Column Operational Summary Strip */}
      <section
        aria-label="Protection overview metrics"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500">Checks Run</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {scanHistory.length}
          </div>
          <div className="text-xs text-slate-500">Saved in redacted log</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500">High-Risk Threats Blocked</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700">
            {highRiskCount}
          </div>
          <div className="text-xs text-slate-500">Score 60/100 or above</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500">Verified Community Alerts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700">
            {verifiedAlertsCount}
          </div>
          <div className="text-xs text-slate-500">Active scam advisories</div>
        </div>
        <div className="p-5 space-y-1">
          <div className="text-xs text-slate-500">Personal Details Masked</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {totalRedactions}
          </div>
          <div className="text-xs text-slate-500">OTPs, phones &amp; cards stripped</div>
        </div>
      </section>

      {/* Protection Modules Quick Launch */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900">Proactive Inspection Tools</h2>
          <span className="text-xs text-slate-500">Choose a channel to verify before taking action</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('message')}
            className="text-left p-5 bg-white border border-slate-200 hover:border-blue-400 rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <MessageSquareWarning className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                {copy.navMessage}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Analyze SMS, WhatsApp, and email texts for fake KYC threats, OTP traps, and social engineering.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 inline-flex items-center gap-1">
              Open analyzer <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('url')}
            className="text-left p-5 bg-white border border-slate-200 hover:border-blue-400 rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <Globe className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                {copy.navUrl}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Inspect website addresses for brand lookalikes, punycode tricks, risky domains, and unencrypted logins.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 inline-flex items-center gap-1">
              Scan a link <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('qr')}
            className="text-left p-5 bg-white border border-slate-200 hover:border-blue-400 rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <QrCode className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                {copy.navQr}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Decode QR images safely without opening them—catch fraudulent UPI collect requests and phishing links.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 inline-flex items-center gap-1">
              Inspect QR code <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="text-left p-5 bg-white border border-slate-200 hover:border-blue-400 rounded-xl transition-colors flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-2">
              <Users className="w-5 h-5 text-blue-700" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                {copy.navCommunity}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Search verified regional scam alerts and report new fraud links or UPI handles to protect others.
              </p>
            </div>
            <span className="text-xs font-medium text-blue-700 inline-flex items-center gap-1">
              View community alerts <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* Recent Scan History Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent Scan History</h2>
            <p className="text-xs text-slate-500">
              Only privacy-redacted summaries are kept. Never includes unmasked OTPs or card numbers.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={scanHistory.length === 0}
              onClick={handleExportReport}
              aria-label="Export scan history and risk summary as text report"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {exportedRecently ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Report Downloaded
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  Export Report (.txt)
                </>
              )}
            </button>
            {scanHistory.some((item) => item.source === 'local') && (
              <button
                type="button"
                onClick={onClearLocalHistory}
                className="text-xs font-medium text-slate-600 hover:text-red-700 transition-colors whitespace-nowrap shrink-0"
              >
                Clear local history
              </button>
            )}
          </div>
        </div>

        {scanHistory.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">No inspections recorded yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Run your first message, URL, or QR code inspection to see your risk history here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('message')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Run First Check
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Channel</th>
                  <th className="py-2.5 px-4">Redacted Content</th>
                  <th className="py-2.5 px-4">Classification</th>
                  <th className="py-2.5 px-4 text-right">Risk Score</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {scanHistory.slice(0, 8).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-6 whitespace-nowrap text-xs font-medium text-slate-700">
                      {formatScanType(item.scanType)}
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="truncate text-slate-800 font-mono text-xs">
                        {item.previewSnippet}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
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
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors"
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
