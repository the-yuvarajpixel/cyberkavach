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
        textColor: 'text-red-700',
        bgTint: 'bg-red-50',
        borderTint: 'border-red-200',
        barColor: 'bg-red-600',
        label: 'Critical Risk — Do Not Proceed',
        Icon: ShieldAlert,
      };
    case 'High':
      return {
        textColor: 'text-red-700',
        bgTint: 'bg-red-50',
        borderTint: 'border-red-200',
        barColor: 'bg-red-600',
        label: 'High Risk — Likely Fraud',
        Icon: ShieldAlert,
      };
    case 'Medium':
      return {
        textColor: 'text-amber-800',
        bgTint: 'bg-amber-50',
        borderTint: 'border-amber-200',
        barColor: 'bg-amber-500',
        label: 'Medium Risk — Verify Carefully',
        Icon: AlertTriangle,
      };
    case 'Low':
      return {
        textColor: 'text-slate-700',
        bgTint: 'bg-slate-50',
        borderTint: 'border-slate-200',
        barColor: 'bg-blue-600',
        label: 'Low Risk — Minor Caution',
        Icon: Info,
      };
    default:
      return {
        textColor: 'text-emerald-800',
        bgTint: 'bg-emerald-50',
        borderTint: 'border-emerald-200',
        barColor: 'bg-emerald-600',
        label: 'Safe — No Threat Detected',
        Icon: ShieldCheck,
      };
  }
}

function getSeverityTextClass(severity: string): string {
  const s = severity.toLowerCase();
  if (s === 'critical' || s === 'high') return 'text-red-700 font-semibold';
  if (s === 'medium') return 'text-amber-700 font-semibold';
  if (s === 'low') return 'text-slate-700 font-medium';
  return 'text-emerald-700 font-medium';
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
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Top Verdict Banner */}
      <div className={`p-6 border-b ${visuals.borderTint} ${visuals.bgTint}`}>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className={`flex items-center gap-2 text-sm font-semibold ${visuals.textColor}`}>
              <VerdictIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{copy.riskLabels[report.riskLevel]}</span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-slate-700 font-medium">{report.scamType}</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 tracking-tight text-balance">
              {report.verdictHeadline}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">{report.summary}</p>
          </div>

          {/* Cyber Risk Score Meter */}
          <div className="lg:w-64 shrink-0 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">{copy.riskScoreLabel}</span>
              <span
                data-testid="risk-score-value"
                className={`text-2xl font-bold font-mono tabular-nums ${visuals.textColor}`}
              >
                {report.riskScore}
                <span className="text-sm font-normal text-slate-500">/100</span>
              </span>
            </div>
            <div
              className="w-full h-2.5 bg-white/80 border border-slate-200 rounded-full overflow-hidden"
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
            <div className="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
              <span>Rules: {report.heuristicScore}</span>
              {typeof report.aiRiskScore === 'number' && <span>AI: {report.aiRiskScore}</span>}
              <span>Confidence: {report.confidence}</span>
            </div>
          </div>
        </div>

        {/* Privacy Redaction Confirmation */}
        {report.redaction.redactionCount > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center gap-2 text-xs text-slate-700">
            <Lock className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>
              Privacy Protection masked{' '}
              <strong className="font-mono tabular-nums">{report.redaction.redactionCount}</strong>{' '}
              personal detail{report.redaction.redactionCount === 1 ? '' : 's'} before AI analysis (
              {report.redaction.detectedTypes.join(', ')}).
            </span>
          </div>
        )}

        {/* Honest AI Error Banner if fallback occurred */}
        {report.aiNotice && (
          <div
            role="alert"
            className="mt-4 pt-3 border-t border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900"
          >
            <span>{report.aiNotice}</span>
            {onRetryAi && (
              <button
                type="button"
                onClick={onRetryAi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-amber-950 bg-white border border-amber-300 rounded-md hover:bg-amber-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry AI Analysis
              </button>
            )}
          </div>
        )}
      </div>

      {/* Explainable AI & Recommended Actions Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left: Explainable AI Red Flags */}
        <div className="lg:col-span-7 p-6 space-y-4">
          <h4 className="text-sm font-semibold text-slate-900">{copy.explainableHeading}</h4>
          {report.redFlags.length === 0 ? (
            <div className="flex items-start gap-2.5 text-sm text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
              <p>No deceptive language, phishing indicators, or fraudulent payment commands were found.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {report.redFlags.map((flag, idx) => (
                <li key={`${flag.title}-${idx}`} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900">{flag.title}</span>
                    <span className={`text-xs capitalize shrink-0 ${getSeverityTextClass(flag.severity)}`}>
                      {flag.severity}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{flag.explanation}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Recommended Next Actions */}
        <div className="lg:col-span-5 p-6 space-y-5 bg-slate-50/40">
          <h4 className="text-sm font-semibold text-slate-900">{copy.actionsHeading}</h4>
          <ol className="space-y-3">
            {report.recommendedActions.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums shrink-0">
                  0{idx + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          {report.riskScore >= 35 && onReportToCommunity && (
            <div className="pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onReportToCommunity}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Flag className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                {copy.reportScamCta}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Technical Structural Inspection Footer */}
      {(report.urlHeuristic || report.qrHeuristic?.upiDetails || report.heuristicSignals.length > 0) && (
        <div className="border-t border-slate-200 p-6 bg-slate-50/60 space-y-4">
          <h4 className="text-xs font-semibold text-slate-700">{copy.structuralHeading}</h4>

          {report.urlHeuristic && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-slate-500">Protocol</div>
                <div className="mt-1 font-mono font-medium text-slate-900">
                  {report.urlHeuristic.protocol.replace(':', '').toUpperCase()}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Domain Host</div>
                <div className="mt-1 font-mono font-medium text-slate-900 break-all">
                  {report.urlHeuristic.hostname || 'Unparsed'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Extension (TLD)</div>
                <div className="mt-1 font-mono font-medium text-slate-900">
                  {report.urlHeuristic.tld ? `.${report.urlHeuristic.tld}` : 'None'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Known Official Domain</div>
                <div className="mt-1 font-medium text-slate-900">
                  {report.urlHeuristic.isTrustedDomain ? 'Verified Official' : 'Not in Official Allowlist'}
                </div>
              </div>
            </div>
          )}

          {report.qrHeuristic?.upiDetails && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-slate-500">Payee Name</div>
                <div className="mt-1 font-medium text-slate-900">
                  {report.qrHeuristic.upiDetails.payeeName}
                </div>
              </div>
              <div>
                <div className="text-slate-500">UPI Address (VPA)</div>
                <div className="mt-1 font-mono font-medium text-slate-900 break-all">
                  {report.qrHeuristic.upiDetails.payeeVpa}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Requested Debit</div>
                <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                  {report.qrHeuristic.upiDetails.amount
                    ? `${report.qrHeuristic.upiDetails.currency} ${report.qrHeuristic.upiDetails.amount}`
                    : 'User-entered amount'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Merchant Code</div>
                <div className="mt-1 font-mono font-medium text-slate-900">
                  {report.qrHeuristic.upiDetails.merchantCode || 'Unregistered / Personal'}
                </div>
              </div>
            </div>
          )}

          {report.heuristicSignals.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              <span className="font-medium text-slate-700">Rule triggers:</span>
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
        </div>
      )}
    </section>
  );
};
