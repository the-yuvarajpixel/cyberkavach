import React, { useState } from 'react';
import { Globe, RotateCcw, Search } from 'lucide-react';
import type { AnalysisReport, SupportedLanguage } from '../types/cyberkavach';
import { SAMPLE_URLS, type UiCopy } from '../data/translations';
import { analyzeDigitalContent } from '../services/cyberkavachService';
import { RiskReportPanel } from './RiskReportPanel';

interface UrlScannerViewProps {
  language: SupportedLanguage;
  copy: UiCopy;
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
  onScanCompleted,
  onPrefillCommunityReport,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);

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
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{copy.navUrl}</h1>
        <p className="text-sm text-slate-600">
          Inspect any web link without opening it. CYBERKAVACH checks brand lookalikes, punycode spoofing, direct IP hosts, shorteners, and encryption.
        </p>
      </header>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500 block">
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
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="phishing-url-input" className="text-sm font-medium text-slate-900">
              Website URL to Inspect
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Globe
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <button
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {validationError}
              </p>
            )}
          </div>
        </form>
      </section>

      {isAnalyzing && (
        <div
          aria-live="polite"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse"
        >
          <div className="h-5 w-52 bg-slate-200 rounded" />
          <div className="h-4 w-full max-w-xl bg-slate-100 rounded" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <div className="h-14 bg-slate-100 rounded" />
            <div className="h-14 bg-slate-100 rounded" />
            <div className="h-14 bg-slate-100 rounded" />
            <div className="h-14 bg-slate-100 rounded" />
          </div>
        </div>
      )}

      {!isAnalyzing && report && (
        <RiskReportPanel
          report={report}
          copy={copy}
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
