import React, { useEffect, useRef, useState } from 'react';
import { ClipboardPaste, Globe, RotateCcw, Search, WifiOff } from 'lucide-react';
import type { AnalysisReport, SupportedLanguage } from '../types/cyberkavach';
import { SAMPLE_URLS, type UiCopy } from '../data/translations';
import { analyzeDigitalContent } from '../services/cyberkavachService';
import { RiskReportPanel } from './RiskReportPanel';

interface UrlScannerViewProps {
  language: SupportedLanguage;
  copy: UiCopy;
  localOnlyMode: boolean;
  prefillUrl?: string | null;
  onClearPrefill?: () => void;
  onScanCompleted: (report: AnalysisReport, rawInput: string) => void;
  onPrefillCommunityReport: (prefill: {
    title: string;
    category: 'Phishing URL';
    indicator: string;
    description: string;
    riskLevel: AnalysisReport['riskLevel'];
  }) => void;
}

export const UrlScannerView: React.FC<UrlScannerViewProps> = ({
  language,
  copy,
  localOnlyMode,
  prefillUrl,
  onClearPrefill,
  onScanCompleted,
  onPrefillCommunityReport,
}) => {
  const [urlInput, setUrlInput] = useState(prefillUrl ?? '');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const handledPrefillRef = useRef<string | null>(null);

  useEffect(() => {
    if (prefillUrl && handledPrefillRef.current !== prefillUrl) {
      handledPrefillRef.current = prefillUrl;
      setUrlInput(prefillUrl);
      setValidationError(null);
      setReport(null);
      onClearPrefill?.();
      void runScan(prefillUrl);
    }
  }, [prefillUrl, onClearPrefill]);

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrlInput(text.trim());
        setValidationError(null);
      }
    } catch {
      // Clipboard access denied or unavailable
    }
  };

  const runScan = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (target.length < 4 || !target.includes('.')) {
      setValidationError('Enter a valid website address (for example, https://example.com).');
      return;
    }

    setValidationError(null);
    setIsAnalyzing(true);
    try {
      const result = await analyzeDigitalContent({
        scanType: 'url',
        content: target,
        language,
        redactPii: false,
        localOnly: localOnlyMode,
      });
      setReport(result);
      onScanCompleted(result, target);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan();
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight">
          {copy.navUrl}
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#b6c7d8]">
          Inspect any web link without opening it. CYBERKAVACH checks brand lookalikes, punycode spoofing, direct IP hosts, shorteners, and encryption.
        </p>
      </header>

      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-5">
        {localOnlyMode && (
          <div className="flex items-center gap-2 text-xs font-medium text-blue-800 dark:text-[#42dcbe]">
            <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Local-Only Mode is active — URL rules run strictly on your device with zero network requests.
            </span>
          </div>
        )}

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500 dark:text-[#9cb2c9] block">
            Test with a sample link:
          </span>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_URLS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setUrlInput(sample.url);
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
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="phishing-url-input"
                className="text-sm font-medium text-slate-900 dark:text-[#e6f0fa]"
              >
                Website URL to Inspect
              </label>
              <button
                type="button"
                onClick={() => void handlePasteClipboard()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-[#42dcbe] hover:underline whitespace-nowrap"
              >
                <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                Paste
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Globe
                  className="w-4 h-4 text-slate-400 dark:text-[#7f97b0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="phishing-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="https://suspicious-link.example/login"
                  className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] pl-10 pr-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
                />
              </div>
              <button
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                {isAnalyzing ? copy.scanningLabel : 'Scan URL'}
              </button>
              {urlInput && (
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput('');
                    setReport(null);
                    setValidationError(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                {validationError}
              </p>
            )}
          </div>
        </form>
      </section>

      {isAnalyzing && (
        <div
          aria-live="polite"
          className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-4 animate-pulse"
        >
          <div className="h-5 w-52 bg-slate-200 dark:bg-[#1d3452] rounded" />
          <div className="h-4 w-full max-w-xl bg-slate-100 dark:bg-[#162942] rounded" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="h-14 bg-slate-100 dark:bg-[#162942] rounded" />
            <div className="h-14 bg-slate-100 dark:bg-[#162942] rounded" />
            <div className="h-14 bg-slate-100 dark:bg-[#162942] rounded" />
            <div className="h-14 bg-slate-100 dark:bg-[#162942] rounded" />
          </div>
        </div>
      )}

      {!isAnalyzing && report && (
        <RiskReportPanel
          report={report}
          copy={copy}
          localOnlyMode={localOnlyMode}
          onRetryAi={() => void runScan()}
          onReportToCommunity={() =>
            onPrefillCommunityReport({
              title: `${report.scamType}: ${report.urlHeuristic?.hostname || 'Suspicious Link'}`.slice(0, 115),
              category: 'Phishing URL',
              indicator: urlInput.trim().slice(0, 260),
              description: report.summary.slice(0, 550),
              riskLevel: report.riskLevel,
            })
          }
        />
      )}
    </div>
  );
};
