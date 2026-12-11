import type { AiRedFlag, AnalysisReport } from '../types/cyberkavach';

export type TranslationLanguageCode =
  | 'en'
  | 'hi'
  | 'ta'
  | 'te'
  | 'bn'
  | 'mr'
  | 'kn'
  | 'ml'
  | 'gu'
  | 'pa'
  | 'es'
  | 'fr'
  | 'ar';

export interface TranslationLanguageOption {
  code: TranslationLanguageCode;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
  bhashiniSupported: boolean;
}

export const TRANSLATION_LANGUAGES: TranslationLanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr', bhashiniSupported: true },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', dir: 'ltr', bhashiniSupported: true },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', dir: 'ltr', bhashiniSupported: true },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', dir: 'ltr', bhashiniSupported: true },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', dir: 'ltr', bhashiniSupported: true },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', dir: 'ltr', bhashiniSupported: true },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', dir: 'ltr', bhashiniSupported: true },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', dir: 'ltr', bhashiniSupported: true },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', dir: 'ltr', bhashiniSupported: true },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', dir: 'ltr', bhashiniSupported: true },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', dir: 'ltr', bhashiniSupported: false },
  { code: 'fr', label: 'French', nativeLabel: 'Français', dir: 'ltr', bhashiniSupported: false },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', dir: 'rtl', bhashiniSupported: false },
];

export interface TranslatedReportPayload {
  scamType: string;
  verdictHeadline: string;
  summary: string;
  redFlags: AiRedFlag[];
  recommendedActions: string[];
}

export function isSupportedTranslationLanguage(code: string): code is TranslationLanguageCode {
  return TRANSLATION_LANGUAGES.some((item) => item.code === code);
}

export function getTranslationLanguageOption(code: string): TranslationLanguageOption {
  return (
    TRANSLATION_LANGUAGES.find((item) => item.code === code) ?? TRANSLATION_LANGUAGES[0]
  );
}

export function getLanguagePromptName(code: string): string {
  const opt = getTranslationLanguageOption(code);
  return opt.code === 'en' ? 'English' : `${opt.label} (${opt.nativeLabel})`;
}

export function validateTranslationText(input: unknown): {
  valid: boolean;
  normalizedText: string;
  error?: string;
} {
  if (typeof input !== 'string') {
    return {
      valid: false,
      normalizedText: '',
      error: 'Please enter text to translate.',
    };
  }
  const trimmed = input.trim();
  if (trimmed.length < 2) {
    return {
      valid: false,
      normalizedText: trimmed,
      error: 'Please enter at least 2 characters to translate.',
    };
  }
  if (trimmed.length > 4000) {
    return {
      valid: false,
      normalizedText: trimmed.slice(0, 4000),
      error: 'Text must be 4,000 characters or fewer.',
    };
  }
  return { valid: true, normalizedText: trimmed };
}

export function mergeTranslatedReportFields(
  original: AnalysisReport,
  translated: TranslatedReportPayload
): AnalysisReport {
  const safeRedFlags: AiRedFlag[] =
    Array.isArray(translated.redFlags) && translated.redFlags.length > 0
      ? translated.redFlags.map((flag, idx) => ({
          title: typeof flag.title === 'string' && flag.title.trim() ? flag.title.trim() : original.redFlags[idx]?.title ?? 'Signal',
          explanation:
            typeof flag.explanation === 'string' && flag.explanation.trim()
              ? flag.explanation.trim()
              : original.redFlags[idx]?.explanation ?? '',
          severity: original.redFlags[idx]?.severity ?? flag.severity ?? 'medium',
        }))
      : original.redFlags;

  const safeActions =
    Array.isArray(translated.recommendedActions) && translated.recommendedActions.length > 0
      ? translated.recommendedActions.filter((step) => typeof step === 'string' && step.trim().length > 0)
      : original.recommendedActions;

  return {
    ...original,
    scamType: translated.scamType?.trim() || original.scamType,
    verdictHeadline: translated.verdictHeadline?.trim() || original.verdictHeadline,
    summary: translated.summary?.trim() || original.summary,
    redFlags: safeRedFlags,
    recommendedActions: safeActions,
  };
}
