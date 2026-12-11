import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Languages,
  Lock,
  RotateCcw,
  ShieldAlert,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type {
  SupportedLanguage,
  TextTranslationResult,
  TranslationHistoryItem,
} from '../types/cyberkavach';
import type { UiCopy } from '../data/translations';
import { redactSensitiveInfo } from '../utils/privacy';
import {
  getTranslationLanguageOption,
  TRANSLATION_LANGUAGES,
  validateTranslationText,
  type TranslationLanguageCode,
} from '../utils/translationHelpers';
import { translateTextContent } from '../services/cyberkavachService';

interface TranslatorViewProps {
  language: SupportedLanguage;
  copy: UiCopy;
  localOnlyMode: boolean;
  defaultTargetLanguage: TranslationLanguageCode;
  onDefaultTargetLanguageChange: (lang: TranslationLanguageCode) => void;
  translationHistory: TranslationHistoryItem[];
  onTranslationCompleted: (rawSourceText: string, result: TextTranslationResult) => void;
  onDeleteTranslationItem: (item: TranslationHistoryItem) => void;
  onClearLocalTranslations: () => void;
  onDisableLocalOnly: () => void;
  onSendToMessageScanner: (text: string) => void;
}

const SAMPLE_MULTILINGUAL_TEXTS: Array<{
  id: string;
  label: string;
  source: TranslationLanguageCode | 'auto';
  suggestedTarget: TranslationLanguageCode;
  text: string;
}> = [
  {
    id: 'hindi-kyc',
    label: 'Hindi Fake KYC SMS',
    source: 'hi',
    suggestedTarget: 'en',
    text: 'तत्काल सूचना: प्रिय SBI ग्राहक, आपका PAN KYC अपडेट न होने के कारण आज रात 9 बजे आपका खाता बंद हो जाएगा। अभी http://sbi-kyc-verify-update.xyz पर जाएं और अपना OTP 482910 दर्ज करें।',
  },
  {
    id: 'tamil-reward',
    label: 'Tamil Prize Scam SMS',
    source: 'ta',
    suggestedTarget: 'en',
    text: 'வாழ்த்துகள்! உங்களுக்கு ₹25,000 கேஷ்பேக் பரிசு கிடைத்துள்ளது. உடனே பெற https://bit.ly/claim-cashback-reward-2026 இணைப்பைத் திறந்து உங்கள் UPI PIN ஐ உள்ளிடவும்.',
  },
  {
    id: 'english-electricity',
    label: 'English Utility Threat → Hindi',
    source: 'en',
    suggestedTarget: 'hi',
    text: 'Final Notice: Your electricity power will be disconnected tonight at 9:30 PM because your bill was not updated. Immediately install QuickSupport app and call +91 9123456780.',
  },
  {
    id: 'spanish-bank',
    label: 'Spanish Phishing Alert',
    source: 'es',
    suggestedTarget: 'en',
    text: 'Aviso urgente: Su cuenta bancaria ha sido bloqueada temporalmente. Verifique su identidad ahora en http://banco-seguro-verificar.xyz o perderá el acceso en 2 horas.',
  },
];

export const TranslatorView: React.FC<TranslatorViewProps> = ({
  language,
  copy,
  localOnlyMode,
  defaultTargetLanguage,
  onDefaultTargetLanguageChange,
  translationHistory,
  onTranslationCompleted,
  onDeleteTranslationItem,
  onClearLocalTranslations,
  onDisableLocalOnly,
  onSendToMessageScanner,
}) => {
  const [sourceLanguage, setSourceLanguage] = useState<TranslationLanguageCode | 'auto'>('auto');
  const [targetLanguage, setTargetLanguage] = useState<TranslationLanguageCode>(
    defaultTargetLanguage
  );
  const [sourceText, setSourceText] = useState('');
  const [redactPii, setRedactPii] = useState(true);
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TextTranslationResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Sync default target language when cloud preferences hydrate
  useEffect(() => {
    setTargetLanguage(defaultTargetLanguage);
  }, [defaultTargetLanguage]);

  // Keep target aligned if user explicitly switches global UI language to a regional language
  useEffect(() => {
    if (language !== 'en') {
      setTargetLanguage(language);
    }
  }, [language]);

  const liveRedaction = useMemo(
    () =>
      redactPii
        ? redactSensitiveInfo(sourceText)
        : { redactedText: sourceText, redactionCount: 0, detectedTypes: [] },
    [sourceText, redactPii]
  );

  const targetLangMeta = getTranslationLanguageOption(targetLanguage);

  const handleSwapLanguages = () => {
    if (sourceLanguage === 'auto') return;
    const prevSource = sourceLanguage;
    setSourceLanguage(targetLanguage);
    setTargetLanguage(prevSource);
    if (result?.translatedText) {
      setSourceText(result.translatedText);
      setResult(null);
    }
  };

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (localOnlyMode) {
      setError('Turn off Local-Only Mode to translate messages using AI translation.');
      return;
    }

    const validation = validateTranslationText(sourceText);
    if (!validation.valid) {
      setError(validation.error ?? 'Please enter text to translate.');
      return;
    }

    setError(null);
    setIsTranslating(true);
    try {
      const translated = await translateTextContent({
        content: validation.normalizedText,
        targetLanguage,
        sourceLanguage,
        redactPii,
      });
      setResult(translated);
      onTranslationCompleted(validation.normalizedText, translated);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to translate this message right now. Please try again.'
      );
    } finally {
      setIsTranslating(false);
    }
  };

  const handleCopyTranslation = async () => {
    if (!result?.translatedText) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are restricted
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-[#e6f0fa] tracking-tight">
          {copy.navTranslate}
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#b6c7d8]">
          {copy.translateSubtitle}
        </p>
      </header>

      <section className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-5">
        {localOnlyMode && (
          <div className="p-3.5 rounded-lg bg-blue-50 dark:bg-[#18314f] border border-blue-200 dark:border-[#2c4666] flex flex-wrap items-center justify-between gap-3 text-xs text-blue-900 dark:text-[#e6f0fa]">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-blue-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
              <span>
                Local-Only Mode is active. Live language translation requires AI server connectivity.
              </span>
            </div>
            <button
              type="button"
              onClick={onDisableLocalOnly}
              className="px-3 py-1.5 font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Enable Online Translation
            </button>
          </div>
        )}

        {/* Multilingual Sample Presets */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-500 dark:text-[#9cb2c9] block">
            Try a multilingual scam message:
          </span>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_MULTILINGUAL_TEXTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  setSourceText(sample.text);
                  setSourceLanguage(sample.source);
                  setTargetLanguage(sample.suggestedTarget);
                  setError(null);
                  setResult(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#c7d7e8] bg-slate-100 dark:bg-[#162942] hover:bg-slate-200 dark:hover:bg-[#1d3452] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={(e) => void handleTranslate(e)} className="space-y-4">
          {/* Language Pair Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="translator-source-lang"
                className="text-xs font-medium text-slate-600 dark:text-[#b6c7d8] block"
              >
                From Language
              </label>
              <select
                id="translator-source-lang"
                value={sourceLanguage}
                onChange={(e) =>
                  setSourceLanguage(e.target.value as TranslationLanguageCode | 'auto')
                }
                className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3 py-2.5 text-sm text-slate-900 dark:text-[#e6f0fa] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
              >
                <option value="auto">Auto-detect language</option>
                {TRANSLATION_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwapLanguages}
              disabled={sourceLanguage === 'auto'}
              aria-label="Swap source and target languages"
              title="Swap languages"
              className="h-[42px] px-3 inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#162942] text-slate-600 dark:text-[#c7d7e8] hover:bg-slate-50 dark:hover:bg-[#1d3452] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="space-y-1.5">
              <label
                htmlFor="translator-target-lang"
                className="text-xs font-medium text-slate-600 dark:text-[#b6c7d8] block"
              >
                Translate To
              </label>
              <select
                id="translator-target-lang"
                value={targetLanguage}
                onChange={(e) => {
                  const nextLang = e.target.value as TranslationLanguageCode;
                  setTargetLanguage(nextLang);
                  onDefaultTargetLanguageChange(nextLang);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3 py-2.5 text-sm text-slate-900 dark:text-[#e6f0fa] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none"
              >
                {TRANSLATION_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Source Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="translator-source-input"
                className="text-sm font-medium text-slate-900 dark:text-[#e6f0fa]"
              >
                Message or Security Warning to Translate
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#8ea5bc]">
                {sourceText.length}/4000
              </span>
            </div>
            <textarea
              id="translator-source-input"
              rows={5}
              maxLength={4000}
              value={sourceText}
              onChange={(e) => {
                setSourceText(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste any suspicious SMS, WhatsApp forward, email, or security notice in any language…"
              className="w-full rounded-lg border border-slate-300 dark:border-[#2c4666] bg-white dark:bg-[#0c192b] px-3.5 py-2.5 text-sm text-slate-900 dark:text-[#e6f0fa] placeholder:text-slate-400 dark:placeholder:text-[#7f97b0] focus:border-blue-600 dark:focus:border-[#42dcbe] focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:focus:ring-[#42dcbe]/25"
            />
            {error && (
              <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
          </div>

          {/* Privacy-First PII Redaction */}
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
                data-testid="translator-pii-preview"
                className="pt-2 border-t border-slate-200 dark:border-[#243b57] space-y-1 text-xs"
              >
                <div className="flex items-center gap-1.5 text-blue-800 dark:text-[#42dcbe] font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {liveRedaction.redactionCount} sensitive item
                    {liveRedaction.redactionCount === 1 ? '' : 's'} will be masked before translation (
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
              disabled={isTranslating || localOnlyMode}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] disabled:opacity-55 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Languages className="w-4 h-4" aria-hidden="true" />
              {isTranslating ? copy.translatingLabel : copy.translateBtn}
            </button>
            {sourceText.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSourceText('');
                  setResult(null);
                  setError(null);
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

      {isTranslating && (
        <div
          aria-live="polite"
          className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl p-6 space-y-3 animate-pulse"
        >
          <div className="h-4 w-56 bg-slate-200 dark:bg-[#1d3452] rounded" />
          <div className="h-20 w-full bg-slate-100 dark:bg-[#162942] rounded" />
        </div>
      )}

      {!isTranslating && result && (
        <section
          aria-label="Translated text output"
          data-testid="translation-result-panel"
          className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-[#243b57] bg-slate-50/70 dark:bg-[#0e1d31] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-[#b6c7d8]">
              <span className="font-semibold text-slate-900 dark:text-[#e6f0fa]">
                Detected: {result.detectedLanguage}
              </span>
              <span aria-hidden="true">→</span>
              <span className="font-semibold text-blue-700 dark:text-[#42dcbe]">
                {result.targetLanguageLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyTranslation()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#42dcbe]" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Translation
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onSendToMessageScanner(result.translatedText)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-[#0c192b] bg-blue-700 dark:bg-[#42dcbe] hover:bg-blue-800 dark:hover:bg-[#36c7ab] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Scan Translated Message
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <p
              dir={targetLangMeta.dir}
              data-testid="translated-output-text"
              className="text-base text-slate-900 dark:text-[#e6f0fa] leading-relaxed whitespace-pre-wrap"
            >
              {result.translatedText}
            </p>

            {result.safetyToneNote && (
              <div className="pt-4 border-t border-slate-200 dark:border-[#243b57] text-xs text-slate-700 dark:text-[#c7d7e8] leading-relaxed">
                <span className="font-semibold text-slate-900 dark:text-[#e6f0fa]">
                  Safety tone check:{' '}
                </span>
                <span dir={targetLangMeta.dir}>{result.safetyToneNote}</span>
              </div>
            )}

            {result.redaction.redactionCount > 0 && (
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#9cb2c9]">
                <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe] shrink-0" aria-hidden="true" />
                <span>
                  {result.redaction.redactionCount} sensitive detail
                  {result.redaction.redactionCount === 1 ? '' : 's'} remained masked during translation.
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Synced Recent Translations History */}
      <section
        aria-label="Recent redacted translations"
        data-testid="translation-history-section"
        className="bg-white dark:bg-[#112238] border border-slate-200 dark:border-[#243b57] rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#243b57] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#e6f0fa]">
              Recent Redacted Translations
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9cb2c9]">
              Synced privately when signed in. Personal numbers and OTPs are always stripped before saving.
            </p>
          </div>
          {translationHistory.some((item) => item.source === 'local') && (
            <button
              type="button"
              onClick={onClearLocalTranslations}
              className="text-xs font-medium text-slate-600 dark:text-[#9cb2c9] hover:text-red-700 dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0"
            >
              Clear local history
            </button>
          )}
        </div>

        {translationHistory.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-[#9cb2c9]">
            No translations recorded yet. Translate a message above to save a redacted summary here.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-[#1d324c]">
            {translationHistory.slice(0, 8).map((item) => {
              const targetMeta = getTranslationLanguageOption(item.targetLanguage);
              return (
                <li
                  key={item.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#162942]/60 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#9cb2c9]">
                      <span className="font-semibold text-slate-800 dark:text-[#e6f0fa]">
                        {item.detectedLanguage}
                      </span>
                      <span aria-hidden="true">→</span>
                      <span className="font-medium text-blue-700 dark:text-[#42dcbe]">
                        {targetMeta.nativeLabel} ({targetMeta.label})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.source === 'cloud' ? 'Cloud synced' : 'Local browser'}</span>
                    </div>
                    <p
                      dir={targetMeta.dir}
                      className="text-sm text-slate-900 dark:text-[#e6f0fa] leading-relaxed line-clamp-2"
                    >
                      {item.translatedSnippet}
                    </p>
                    <p className="text-xs font-mono text-slate-500 dark:text-[#8ea5bc] truncate">
                      Source: {item.sourceSnippet}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSendToMessageScanner(item.translatedSnippet)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-[#e6f0fa] bg-white dark:bg-[#162942] border border-slate-300 dark:border-[#2f4b6e] hover:bg-slate-50 dark:hover:bg-[#1d3452] rounded-md transition-colors whitespace-nowrap"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-blue-700 dark:text-[#42dcbe]" aria-hidden="true" />
                      Scan
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTranslationItem(item)}
                      aria-label={`Delete translation to ${targetMeta.label}`}
                      className="p-1.5 text-slate-400 dark:text-[#8ea5bc] hover:text-red-700 dark:hover:text-red-300 rounded transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
