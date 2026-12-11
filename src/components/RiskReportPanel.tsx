import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Info,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AnalysisReport } from '../types/cyberkavach';
import type { UiCopy } from '../data/translations';
import type { RiskLevel } from '../utils/threatEngine';

interface RiskReportPanelProps {
  report: AnalysisReport;
  copy: UiCopy;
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
  onReportToCommunity,
  onRetryAi,
}) => {
  const visuals = getRiskVisuals(report.riskLevel);
  const VerdictIcon = visuals.Icon;

  return (
    <section
      aria-label="Threat analysis report"
      data-testid="risk-report-panel"
      className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden"
    >
      {/* Top Verdict Banner */}
      <div className={`p-6 border-b ${visuals.borderTint} ${visuals.bgTint}`}>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className={`flex flex-wrap items-center gap-2 text-sm font-semibold ${visuals.textColor}`}>
              <VerdictIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{copy.riskLabels[report.riskLevel]}</span>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">
                ·
              </span>
              <span className="text-slate-700 dark:text-slate-200 font-medium">{report.scamType}</span>
              {report.analysisMode === 'local_only' && (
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
            <h3 className="text-xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight text-balance">
              {report.verdictHeadline}
            </h3>
            <p className="text-sm text-slate-700 dark:text-[#c7d7e8] leading-relaxed">{report.summary}</p>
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
                {report.riskScore}
                <span className="text-sm font-normal text-slate-500 dark:text-[#8ea5bc]">/100</span>
              </span>
            </div>
            <div
              className="w-full h-2.5 bg-white/80 dark:bg-[#0c192b] border border-slate-200 dark:border-[#2a4362] rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={report.riskScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Cyber Risk Score"
            >
              <div
                className={`h-full transition-all duration-300 ${visuals.barColor}`}
                style={{ width: `${Math.max(4, report.riskScore)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#b6c7d8] font-mono tabular-nums">
              <span>Rules: {report.heuristicScore}</span>
              {typeof report.aiRiskScore === 'number' && <span>AI: {report.aiRiskScore}</span>}
              <span>Confidence: {report.confidence}</span>
            </div>
          </div>
        </div>

        {/* Privacy Redaction Confirmation */}
        {report.redaction.redactionCount > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-[#243b57] flex items-center gap-2 text-xs text-slate-700 dark:text-[#c7d7e8]">
            <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
            <span>
              Privacy Protection masked{' '}
              <strong className="font-mono tabular-nums">{report.redaction.redactionCount}</strong>{' '}
              personal detail{report.redaction.redactionCount === 1 ? '' : 's'} before analysis (
              {report.redaction.detectedTypes.join(', ')}).
            </span>
          </div>
        )}

        {/* Honest AI Error Banner if fallback occurred */}
        {report.aiNotice && (
          <div
            role="alert"
            className="mt-4 pt-3 border-t border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <span>{report.aiNotice}</span>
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
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#243b57]">
        {/* Left: Explainable AI Red Flags */}
        <div className="lg:col-span-7 p-6 space-y-4">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-[#e6f0fa]">
            {copy.explainableHeading}
          </h4>
          {report.redFlags.length === 0 ? (
            <div className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-[#b6c7d8]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#42dcbe] mt-0.5 shrink-0" aria-hidden="true" />
              <p>No deceptive language, phishing indicators, or fraudulent payment commands were found.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1d324c]">
              {report.redFlags.map((flag, idx) => (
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
            {copy.actionsHeading}
          </h4>
          <ol className="space-y-3">
            {report.recommendedActions.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-[#c7d7e8] leading-relaxed">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-[#42dcbe] mt-0.5 tabular-nums shrink-0">
                  0{idx + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          {report.riskScore >= 35 && onReportToCommunity && (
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
