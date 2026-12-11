import React, { useMemo, useState } from 'react';
import { Lock, RotateCcw, Search } from 'lucide-react';
import type { AnalysisReport, SupportedLanguage } from '../types/cyberkavach';
import { SAMPLE_MESSAGES, type UiCopy } from '../data/translations';
import { redactSensitiveInfo } from '../utils/privacy';
import { analyzeDigitalContent } from '../services/cyberkavachService';
import { RiskReportPanel } from './RiskReportPanel';

interface MessageScannerViewProps {
  language: SupportedLanguage;
  copy: UiCopy;
  onScanCompleted: (report: AnalysisReport, rawInput: string) => void;
  onPrefillCommunityReport: (prefill: {
    title: string;
    category: 'Scam SMS / Email';
    indicator: string;
    description: string;
    riskLevel: AnalysisReport['riskLevel'];
  }) => void;
}

export const MessageScannerView: React.FC<MessageScannerViewProps> = ({
  language,
  copy,
  onScanCompleted,
  onPrefillCommunityReport,
}) => {
  const [messageText, setMessageText] = useState('');
  const [redactPii, setRedactPii] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);

  const liveRedaction = useMemo(
    () => (redactPii ? redactSensitiveInfo(messageText) : { redactedText: messageText, redactionCount: 0, detectedTypes: [] }),
    [messageText, redactPii]
  );

  const runAnalysis = async (textOverride?: string) => {
    const targetText = (textOverride ?? messageText).trim();
    if (targetText.length < 8) {
      setValidationError('Please paste a message of at least 8 characters to analyze.');
      return;
    }

    setValidationError(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeDigitalContent({
        scanType: 'message',
        content: targetText,
        language,
        redactPii,
      });
      setReport(result);
      onScanCompleted(result, targetText);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{copy.navMessage}</h1>
        <p className="text-sm text-slate-600">
          Paste any suspicious SMS, WhatsApp forward, or email to detect phishing, fake KYC threats, and social engineering before replying.
        </p>
      </header>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {/* Sample Preset Selector */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500 block">
            Try a realistic example:
          </span>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_MESSAGES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setMessageText(sample.content);
                  setValidationError(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="scam-message-input" className="text-sm font-medium text-slate-900">
                Suspicious SMS, Email, or Chat Message
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {messageText.length}/4000
              </span>
            </div>
            <textarea
              id="scam-message-input"
              rows={5}
              maxLength={4000}
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Paste the exact text of the SMS, email, or WhatsApp message here…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {validationError}
              </p>
            )}
          </div>

          {/* Privacy-First PII Redaction Control */}
          <div className="flex flex-col gap-2 py-3 px-4 bg-slate-50 border border-slate-200 rounded-lg">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={redactPii}
                onChange={(e) => setRedactPii(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="text-xs font-medium text-slate-800">{copy.privacyToggleLabel}</span>
            </label>

            {redactPii && liveRedaction.redactionCount > 0 && (
              <div
                data-testid="pii-redaction-preview"
                className="pt-2 border-t border-slate-200 space-y-1 text-xs"
              >
                <div className="flex items-center gap-1.5 text-blue-800 font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {liveRedaction.redactionCount} sensitive item
                    {liveRedaction.redactionCount === 1 ? '' : 's'} will be masked before scanning (
                    {liveRedaction.detectedTypes.join(' · ')})
                  </span>
                </div>
                <p className="font-mono text-slate-600 bg-white border border-slate-200 rounded p-2 break-words">
                  {liveRedaction.redactedText}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              {isAnalyzing ? copy.scanningLabel : copy.analyzeBtn}
            </button>
            {messageText.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessageText('');
                  setReport(null);
                  setValidationError(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </form>
      </section>

      {isAnalyzing && (
        <div
          aria-live="polite"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse"
        >
          <div className="h-5 w-48 bg-slate-200 rounded" />
          <div className="h-4 w-full max-w-xl bg-slate-100 rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div className="h-24 bg-slate-100 rounded" />
            <div className="h-24 bg-slate-100 rounded" />
          </div>
        </div>
      )}

      {!isAnalyzing && report && (
        <RiskReportPanel
          report={report}
          copy={copy}
          onRetryAi={() => void runAnalysis()}
          onReportToCommunity={() =>
            onPrefillCommunityReport({
              title: report.scamType.slice(0, 110),
              category: 'Scam SMS / Email',
              indicator: liveRedaction.redactedText.slice(0, 220),
              description: report.summary.slice(0, 550),
              riskLevel: report.riskLevel,
            })
          }
        />
      )}
    </div>
  );
};
