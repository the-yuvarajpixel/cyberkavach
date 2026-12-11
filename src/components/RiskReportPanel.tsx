import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Info,
  Languages,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AnalysisReport, SupportedLanguage } from '../types/cyberkavach';
import { UI_TRANSLATIONS, type UiCopy } from '../data/translations';
import type { RiskLevel } from '../utils/threatEngine';
import {
  getTranslationLanguageOption,
  TRANSLATION_LANGUAGES,
  type TranslationLanguageCode,
} from '../utils/translationHelpers';
import { translateAnalysisReport } from '../services/cyberkavachService';

interface RiskReportPanelProps {
  report: AnalysisReport;
  copy: UiCopy;
  localOnlyMode?: boolean;
  onReportToCommunity?: () => void;
  onRetryAi?: () => void;
}

function getRiskVisuals(level: RiskLevel) {
  switch (level) {
    case 'Critical':
      return {
        textColor: 'text-red-700 dark:text-red-300',
        bgTint: 'bg-red-50 dark:bg-red-950/35',
        borderTint: 'border-red-200 dark:border-red-900/60',
        barColor: 'bg-red-600 dark:bg-red-400',
        label: 'Critical Risk — Do Not Proceed',
        Icon: ShieldAlert,
      };
    case 'High':
      return {
        textColor: 'text-red-700 dark:text-red-300',
        bgTint: 'bg-red-50 dark:bg-red-950/35',
        borderTint: 'border-red-200 dark:border-red-900/60',
        barColor: 'bg-red-600 dark:bg-red-400',
        label: 'High Risk — Likely Fraud',
        Icon: ShieldAlert,
      };
    case 'Medium':
      return {
        textColor: 'text-amber-800 dark:text-amber-300',
        bgTint: 'bg-amber-50 dark:bg-amber-950/30',
        borderTint: 'border-amber-200 dark:border-amber-900/60',
        barColor: 'bg-amber-500 dark:bg-amber-400',
        label: 'Medium Risk — Verify Carefully',
        Icon: AlertTriangle,
      };
    case 'Low':
      return {
        textColor: 'text-slate-700 dark:text-slate-200',
        bgTint: 'bg-slate-50 dark:bg-[#13233b]',
        borderTint: 'border-slate-200 dark:border-[#243b57]',
        barColor: 'bg-blue-600 dark:bg-[#42dcbe]',
        label: 'Low Risk — Minor Caution',
        Icon: Info,
      };
    default:
      return {
        textColor: 'text-emerald-800 dark:text-[#42dcbe]',
        bgTint: 'bg-emerald-50 dark:bg-emerald-950/30',
        borderTint: 'border-emerald-200 dark:border-emerald-900/50',
        barColor: 'bg-emerald-600 dark:bg-[#42dcbe]',
        label: 'Safe — No Threat Detected',
        Icon: ShieldCheck,
      };
  }
}

function getSeverityTextClass(severity: string): string {
  const s = severity.toLowerCase();
  if (s === 'critical' || s === 'high') return 'text-red-700 dark:text-red-300 font-semibold';
  if (s === 'medium') return 'text-amber-700 dark:text-amber-300 font-semibold';
  if (s === 'low') return 'text-slate-700 dark:text-slate-300 font-medium';
  return 'text-emerald-700 dark:text-[#42dcbe] font-medium';
}

export const RiskReportPanel: React.FC<RiskReportPanelProps> = ({
  report,
  copy,
  localOnlyMode = false,
  onReportToCommunity,
  onRetryAi,
}) => {
  const [targetLang, setTargetLang] = useState<TranslationLanguageCode>(
    report.language === 'en' ? 'hi' : 'en'
  );
  const [translatedReport, setTranslatedReport] = useState<AnalysisReport | null>(null);
  const [translatedLang, setTranslatedLang] = useState<TranslationLanguageCode | null>(null);
  const [translatedLabel, setTranslatedLabel] = useState<string | null>(null);
  const [translatedDir, setTranslatedDir] = useState<'ltr' | 'rtl'>('ltr');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  // Reset inline translation whenever a new scan report arrives
  useEffect(() => {
    setTranslatedReport(null);
    setTranslatedLang(null);
    setTranslatedLabel(null);
    setTranslatedDir('ltr');
    setTranslateError(null);
    setTargetLang(report.language === 'en' ? 'hi' : 'en');
  }, [report]);

  const activeReport = translatedReport ?? report;
  const reportCopy: UiCopy =
    translatedLang && translatedLang in UI_TRANSLATIONS
      ? UI_TRANSLATIONS[translatedLang as SupportedLanguage]
      : copy;
  const visuals = getRiskVisuals(activeReport.riskLevel);
  const VerdictIcon = visuals.Icon;

  const handleTranslateReport = async () => {
    if (localOnlyMode) {
      setTranslateError('Turn off Local-Only Mode to translate this report using AI.');
      return;
    }
    setTranslateError(null);
    setIsTranslating(true);
    try {
      const res = await translateAnalysisReport({
        report,
        targetLanguage: targetLang,
      });
      setTranslatedReport(res.report);
      setTranslatedLang(res.targetLanguage);
      setTranslatedLabel(res.targetLanguageLabel);
      setTranslatedDir(getTranslationLanguageOption(res.targetLanguage).dir);
    } catch (err: unknown) {
      setTranslateError(
        err instanceof Error
          ? err.message
          : 'Unable to translate this report right now.'
      );
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <section
      aria-label="Threat analysis report"
      data-testid="risk-report-panel"
      className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden"
    >
      {/* Top Verdict Banner */}
      <div className={`p-6 border-b ${visuals.borderTint} ${visuals.bgTint}`}>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl" dir={translatedDir}>
            <div className={`flex flex-wrap items-center gap-2 text-sm font-semibold ${visuals.textColor}`}>
              <VerdictIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{reportCopy.riskLabels[activeReport.riskLevel]}</span>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">
                ·
              </span>
              <span className="text-slate-700 dark:text-slate-200 font-medium">{activeReport.scamType}</span>
              {activeReport.analysisMode === 'local_only' && (
                <>
                  <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">
                    ·
                  </span>
                  <span className="text-xs font-medium text-blue-700 dark:text-[#42dcbe]">
                    Local-Only (Zero Transmission)
                  </span>
                </>
              )}
            </div>
            <h3
              data-testid="report-verdict-headline"
              className="text-xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight text-balance"
            >
              {activeReport.verdictHeadline}
            </h3>
            <p className="text-sm text-slate-700 dark:text-[#c7d7e8] leading-relaxed">
              {activeReport.summary}
            </p>
          </div>

          {/* Cyber Risk Score Meter */}
          <div className="lg:w-64 shrink-0 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-[#b6c7d8]">
                {copy.riskScoreLabel}
              </span>
              <span
                data-testid="risk-score-value"
                className={`text-2xl font-bold font-mono tabular-nums ${visuals.textColor}`}
              >
                {activeReport.riskScore}
                <span className="text-sm font-normal text-slate-500 dark:text-[#8ea5bc]">/100</span>
              </span>
            </div>
            <div
              className="w-full h-2.5 bg-white/80 dark:bg-[#0c192b] border border-slate-200 dark:border-[#2a4362] rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={activeReport.riskScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Cyber Risk Score"
            >
              <div
                className={`h-full transition-all duration-300 ${visuals.barColor}`}
                style={{ width: `${Math.max(4, activeReport.riskScore)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#b6c7d8] font-mono tabular-nums">
              <span>Rules: {activeReport.heuristicScore}</span>
              {typeof activeReport.aiRiskScore === 'number' && <span>AI: {activeReport.aiRiskScore}</span>}
              <span>Confidence: {activeReport.confidence}</span>
            </div>
          </div>
        </div>

        {/* Inline On-Demand Report Translation Bar */}
        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-[#243b57] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-[#c7d7e8]">
            <Languages className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
            {translatedLabel ? (
              <span data-testid="report-translated-status">
                Translated to <strong className="text-slate-900 dark:text-[#e6f0fa]">{translatedLabel}</strong>
              </span>
            ) : (
              <span>Read this warning in another language:</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="report-translate-lang" className="sr-only">
              Select language to translate report
            </label>
            <select
              id="report-translate-lang"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as TranslationLanguageCode)}
              disabled={isTranslating || localOnlyMode}
              className="rounded-md border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-[#e6f0fa] disabled:opacity-55 focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
            >
              {TRANSLATION_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleTranslateReport()}
              disabled={isTranslating || localOnlyMode}
              title={localOnlyMode ? 'Disable Local-Only Mode to translate reports' : undefined}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-55 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5" aria-hidden="true" />
              {isTranslating ? copy.translatingLabel : copy.translateBtn}
            </button>
            {translatedReport && (
              <button
                type="button"
                onClick={() => {
                  setTranslatedReport(null);
                  setTranslatedLang(null);
                  setTranslatedLabel(null);
                  setTranslatedDir('ltr');
                  setTranslateError(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Original
              </button>
            )}
          </div>
        </div>

        {translateError && (
          <p role="alert" className="mt-2 text-xs font-medium text-red-700 dark:text-red-300">
            {translateError}
          </p>
        )}

        {/* Privacy Redaction Confirmation */}
        {activeReport.redaction.redactionCount > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-[#243b57] flex items-center gap-2 text-xs text-slate-700 dark:text-[#c7d7e8]">
            <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
            <span>
              Privacy Protection masked{' '}
              <strong className="font-mono tabular-nums">{activeReport.redaction.redactionCount}</strong>{' '}
              personal detail{activeReport.redaction.redactionCount === 1 ? '' : 's'} before analysis (
              {activeReport.redaction.detectedTypes.join(', ')}).
            </span>
          </div>
        )}

        {/* Honest AI Error Banner if fallback occurred */}
        {activeReport.aiNotice && (
          <div
            role="alert"
            className="mt-4 pt-3 border-t border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <span>{activeReport.aiNotice}</span>
            {onRetryAi && (
              <button
                type="button"
                onClick={onRetryAi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-amber-950 dark:text-[#0c192b] bg-white dark:bg-[#42dcbe] border border-amber-300 dark:border-transparent rounded-md hover:bg-amber-50 dark:hover:bg-[#36c7ab] transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry AI Analysis
              </button>
            )}
          </div>
        )}
      </div>

      {/* Explainable AI & Recommended Actions Split */}
      <div
        dir={translatedDir}
        className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#243b57]"
      >
        {/* Left: Explainable AI Red Flags */}
        <div className="lg:col-span-7 p-6 space-y-4">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-[#e6f0fa]">
            {reportCopy.explainableHeading}
          </h4>
          {activeReport.redFlags.length === 0 ? (
            <div className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-[#b6c7d8]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#42dcbe] mt-0.5 shrink-0" aria-hidden="true" />
              <p>No deceptive language, phishing indicators, or fraudulent payment commands were found.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1d324c]">
              {activeReport.redFlags.map((flag, idx) => (
                <li key={`${flag.title}-${idx}`} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900 dark:text-[#e6f0fa]">
                      {flag.title}
                    </span>
                    <span className={`text-xs capitalize shrink-0 ${getSeverityTextClass(flag.severity)}`}>
                      {flag.severity}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-[#b6c7d8] leading-relaxed">
                    {flag.explanation}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Recommended Next Actions */}
        <div className="lg:col-span-5 p-6 space-y-5 bg-slate-50/40 dark:bg-[#0e1d31]">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-[#e6f0fa]">
            {reportCopy.actionsHeading}
          </h4>
          <ol className="space-y-3">
            {activeReport.recommendedActions.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-[#c7d7e8] leading-relaxed">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-[#42dcbe] mt-0.5 tabular-nums shrink-0">
                  0{idx + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          {activeReport.riskScore >= 35 && onReportToCommunity && (
            <div className="pt-4 border-t border-slate-200 dark:border-[#243b57]">
              <button
                type="button"
                onClick={onReportToCommunity}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap"
              >
                <Flag className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                {copy.reportScamCta}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Technical Structural Inspection & Epistemic Safety Disclaimer Footer */}
      <div className="border-t border-slate-200 dark:border-[#243b57] p-6 bg-slate-50/60 dark:bg-[#0e1d31] space-y-4">
        {(report.urlHeuristic || report.qrHeuristic?.upiDetails || report.heuristicSignals.length > 0) && (
          <>
            <h4 className="text-xs font-semibold text-slate-700 dark:text-[#c7d7e8]">
              {copy.structuralHeading}
            </h4>

            {report.urlHeuristic && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Protocol</div>
                  <div className="mt-1 font-mono font-medium text-slate-900 dark:text-[#e6f0fa]">
                    {report.urlHeuristic.protocol.replace(':', '').toUpperCase()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Domain Host</div>
                  <div className="mt-1 font-mono font-medium text-slate-900 dark:text-[#e6f0fa] break-all">
                    {report.urlHeuristic.hostname || 'Unparsed'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Extension (TLD)</div>
                  <div className="mt-1 font-mono font-medium text-slate-900 dark:text-[#e6f0fa]">
                    {report.urlHeuristic.tld ? `.${report.urlHeuristic.tld}` : 'None'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Known Official Domain</div>
                  <div className="mt-1 font-medium text-slate-900 dark:text-[#e6f0fa]">
                    {report.urlHeuristic.isTrustedDomain ? 'Verified Official' : 'Not in Official Allowlist'}
                  </div>
                </div>
              </div>
            )}

            {report.qrHeuristic?.upiDetails && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Payee Name</div>
                  <div className="mt-1 font-medium text-slate-900 dark:text-[#e6f0fa]">
                    {report.qrHeuristic.upiDetails.payeeName}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">UPI Address (VPA)</div>
                  <div className="mt-1 font-mono font-medium text-slate-900 dark:text-[#e6f0fa] break-all">
                    {report.qrHeuristic.upiDetails.payeeVpa}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Requested Debit</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-[#e6f0fa] tabular-nums">
                    {report.qrHeuristic.upiDetails.amount
                      ? `${report.qrHeuristic.upiDetails.currency} ${report.qrHeuristic.upiDetails.amount}`
                      : 'User-entered amount'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#8ea5bc]">Merchant Code</div>
                  <div className="mt-1 font-mono font-medium text-slate-900 dark:text-[#e6f0fa]">
                    {report.qrHeuristic.upiDetails.merchantCode || 'Unregistered / Personal'}
                  </div>
                </div>
              </div>
            )}

            {report.heuristicSignals.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-[#b6c7d8]">
                <span className="font-medium text-slate-700 dark:text-[#e6f0fa]">Rule triggers:</span>
                {report.heuristicSignals.map((sig, i) => (
                  <React.Fragment key={sig.id}>
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <span>
                      {sig.title} ({sig.weight > 0 ? `+${sig.weight}` : 'Safe'})
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </>
        )}

        <p
          data-testid="risk-disclaimer"
          className="pt-2 border-t border-slate-200/80 dark:border-[#1d324c] text-xs text-slate-500 dark:text-[#9cb2c9] leading-relaxed"
        >
          This risk score is an indicator, not a statistical probability. A low score does not establish safety—always verify requests through an independently obtained official contact.
        </p>
      </div>
    </section>
  );
};
