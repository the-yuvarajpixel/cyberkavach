import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardPaste, Lock, RotateCcw, Search, WifiOff } from 'lucide-react';
import type { AnalysisReport, SupportedLanguage } from '../types/cyberkavach';
import { SAMPLE_MESSAGES, type UiCopy } from '../data/translations';
import { redactSensitiveInfo } from '../utils/privacy';
import { analyzeDigitalContent } from '../services/cyberkavachService';
import { RiskReportPanel } from './RiskReportPanel';

interface MessageScannerViewProps {
  language: SupportedLanguage;
  copy: UiCopy;
  localOnlyMode: boolean;
  prefillText?: string | null;
  onClearPrefill?: () => void;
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
  localOnlyMode,
  prefillText,
  onClearPrefill,
  onScanCompleted,
  onPrefillCommunityReport,
}) => {
  const [messageText, setMessageText] = useState(prefillText ?? '');
  const [redactPii, setRedactPii] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const handledPrefillRef = useRef<string | null>(null);

  useEffect(() => {
    if (prefillText && handledPrefillRef.current !== prefillText) {
      handledPrefillRef.current = prefillText;
      setMessageText(prefillText);
      setValidationError(null);
      setReport(null);
      onClearPrefill?.();
      void runAnalysis(prefillText);
    }
  }, [prefillText, onClearPrefill]);

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setMessageText(text.trim());
        setValidationError(null);
      }
    } catch {
      // Clipboard access denied or unavailable
    }
  };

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
        localOnly: localOnlyMode,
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
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight">
          {copy.navMessage}
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#b6c7d8]">
          Paste any suspicious SMS, WhatsApp forward, or email to detect phishing, fake KYC threats, and social engineering before replying.
        </p>
      </header>

      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-5">
        {localOnlyMode && (
          <div className="flex items-center gap-2 text-xs font-medium text-blue-800 dark:text-[#42dcbe]">
            <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Local-Only Mode is active — analysis runs strictly in your browser with zero data transmission.
            </span>
          </div>
        )}

        {/* Sample Preset Selector */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500 dark:text-[#9cb2c9] block">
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
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#c7d7e8] bg-slate-100 dark:bg-[#162942] hover:bg-slate-200 dark:hover:bg-[#1d3452] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="scam-message-input"
                className="text-sm font-medium text-slate-900 dark:text-[#e6f0fa]"
              >
                Suspicious SMS, Email, or Chat Message
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handlePasteClipboard()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-[#42dcbe] hover:underline whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                  Paste
                </button>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#8ea5bc]">
                  {messageText.length}/4000
                </span>
              </div>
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
              className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3.5 py-2.5 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
            />
            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                {validationError}
              </p>
            )}
          </div>

          {/* Privacy-First PII Redaction Control */}
          <div className="flex flex-col gap-2 py-3 px-4 bg-slate-50 dark:bg-[#0e1d31] border border-slate-200 dark:border-[#243b57] rounded-lg">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={redactPii}
                onChange={(e) => setRedactPii(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-[#2c4666] text-blue-700 focus:ring-blue-600"
              />
              <span className="text-xs font-medium text-slate-800 dark:text-[#c7d7e8]">
                {copy.privacyToggleLabel}
              </span>
            </label>

            {redactPii && liveRedaction.redactionCount > 0 && (
              <div
                data-testid="pii-redaction-preview"
                className="pt-2 border-t border-slate-200 dark:border-[#243b57] space-y-1 text-xs"
              >
                <div className="flex items-center gap-1.5 text-blue-800 dark:text-[#42dcbe] font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {liveRedaction.redactionCount} sensitive item
                    {liveRedaction.redactionCount === 1 ? '' : 's'} will be masked before scanning (
                    {liveRedaction.detectedTypes.join(' · ')})
                  </span>
                </div>
                <p className="font-mono text-slate-600 dark:text-[#c7d7e8] bg-white dark:bg-[#0c192b] border border-slate-200 dark:border-[#243b57] rounded p-2 break-words">
                  {liveRedaction.redactedText}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap shrink-0"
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
          className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-4 animate-pulse"
        >
          <div className="h-5 w-48 bg-slate-200 dark:bg-[#1d3452] rounded" />
          <div className="h-4 w-full max-w-xl bg-slate-100 dark:bg-[#162942] rounded" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div className="h-24 bg-slate-100 dark:bg-[#162942] rounded" />
            <div className="h-24 bg-slate-100 dark:bg-[#162942] rounded" />
          </div>
        </div>
      )}

      {!isAnalyzing && report && (
        <RiskReportPanel
          report={report}
          copy={copy}
          localOnlyMode={localOnlyMode}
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
