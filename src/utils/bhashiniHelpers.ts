import { analyzeMessageHeuristics } from './threatEngine.ts';
import type { TranslationLanguageCode } from './translationHelpers.ts';

export type TranslationProvider = 'auto' | 'bhashini' | 'gemini';
export type ResolvedTranslationProvider = 'bhashini' | 'gemini';

export const DEFAULT_BHASHINI_PIPELINE_ID = '64392f96daac500b55c543cd';
export const BHASHINI_PIPELINE_CONFIG_URL =
  'https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline';
export const BHASHINI_DEFAULT_INFERENCE_URL =
  'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';

export const BHASHINI_SUPPORTED_CODES: readonly TranslationLanguageCode[] = [
  'en',
  'hi',
  'ta',
  'te',
  'bn',
  'mr',
  'kn',
  'ml',
  'gu',
  'pa',
] as const;

const BHASHINI_SET = new Set<string>(BHASHINI_SUPPORTED_CODES);

const ALLOWED_BHASHINI_HOST_SUFFIXES = ['.bhashini.gov.in', '.ulcacontrib.org'] as const;
const ALLOWED_BHASHINI_EXACT_HOSTS = new Set<string>([
  'dhruva-api.bhashini.gov.in',
  'meity-auth.ulcacontrib.org',
  'bhashini.gov.in',
  'ulcacontrib.org',
]);

export function isBhashiniSupportedLanguage(code: string): boolean {
  return BHASHINI_SET.has(code);
}

export function isBhashiniSupportedPair(sourceLanguage: string, targetLanguage: string): boolean {
  if (!isBhashiniSupportedLanguage(sourceLanguage) || !isBhashiniSupportedLanguage(targetLanguage)) {
    return false;
  }
  return sourceLanguage !== targetLanguage;
}

/**
 * Detects the dominant language script locally so Bhashini NMT always receives
 * an explicit ISO-639 sourceLanguage code when the user leaves source on "auto".
 */
export function detectLanguageFromScript(text: string): TranslationLanguageCode {
  const counts: Record<TranslationLanguageCode, number> = {
    en: 0,
    hi: 0,
    ta: 0,
    te: 0,
    bn: 0,
    mr: 0,
    kn: 0,
    ml: 0,
    gu: 0,
    pa: 0,
    es: 0,
    fr: 0,
    ar: 0,
  };

  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0900 && code <= 0x097f) {
      counts.hi += 1;
    } else if (code >= 0x0b80 && code <= 0x0bff) {
      counts.ta += 1;
    } else if (code >= 0x0c00 && code <= 0x0c7f) {
      counts.te += 1;
    } else if (code >= 0x0980 && code <= 0x09ff) {
      counts.bn += 1;
    } else if (code >= 0x0c80 && code <= 0x0cff) {
      counts.kn += 1;
    } else if (code >= 0x0d00 && code <= 0x0d7f) {
      counts.ml += 1;
    } else if (code >= 0x0a80 && code <= 0x0aff) {
      counts.gu += 1;
    } else if (code >= 0x0a00 && code <= 0x0a7f) {
      counts.pa += 1;
    } else if (code >= 0x0600 && code <= 0x06ff) {
      counts.ar += 1;
    } else if ((code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a)) {
      counts.en += 1;
    }
  }

  let bestLang: TranslationLanguageCode = 'en';
  let bestCount = 0;

  // Prefer non-Latin scripts whenever substantial Indic/Arabic text is present
  // (messages often include English brand names or URLs alongside regional script).
  const nonLatinOrder: TranslationLanguageCode[] = [
    'hi',
    'ta',
    'te',
    'bn',
    'kn',
    'ml',
    'gu',
    'pa',
    'ar',
  ];

  for (const lang of nonLatinOrder) {
    if (counts[lang] > bestCount) {
      bestCount = counts[lang];
      bestLang = lang;
    }
  }

  if (bestCount >= 3) {
    return bestLang;
  }

  return 'en';
}

/**
 * Validates any dynamic callbackUrl returned by ULCA getModelsPipeline against
 * a strict HTTPS Bhashini/ULCA host allowlist to prevent outbound SSRF.
 */
export function validateBhashiniCallbackUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return BHASHINI_DEFAULT_INFERENCE_URL;
  }

  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return BHASHINI_DEFAULT_INFERENCE_URL;
    }
    if (parsed.username || parsed.password) {
      return BHASHINI_DEFAULT_INFERENCE_URL;
    }

    const host = parsed.hostname.toLowerCase();
    // Reject IP literals, localhost, or internal hostnames
    if (
      host === 'localhost' ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.includes(':')
    ) {
      return BHASHINI_DEFAULT_INFERENCE_URL;
    }

    const isAllowed =
      ALLOWED_BHASHINI_EXACT_HOSTS.has(host) ||
      ALLOWED_BHASHINI_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));

    if (!isAllowed) {
      return BHASHINI_DEFAULT_INFERENCE_URL;
    }

    return parsed.toString();
  } catch {
    return BHASHINI_DEFAULT_INFERENCE_URL;
  }
}

const PROTECTED_TOKEN_REGEX = /(\[REDACTED_[A-Z0-9_]+\]|https?:\/\/[^\s<>"']+)/g;

export function protectTokensForNmt(text: string): {
  protectedText: string;
  tokens: string[];
} {
  const tokens: string[] = [];
  const protectedText = text.replace(PROTECTED_TOKEN_REGEX, (match) => {
    const index = tokens.length;
    tokens.push(match);
    return `CKTOK${index}CK`;
  });
  return { protectedText, tokens };
}

export function restoreProtectedTokens(translatedText: string, tokens: string[]): string {
  if (tokens.length === 0) return translatedText;
  let output = translatedText;
  tokens.forEach((original, idx) => {
    const markerPattern = new RegExp(`CK\\s*TOK\\s*${idx}\\s*CK`, 'gi');
    output = output.replace(markerPattern, original);
  });
  return output;
}

export function buildBhashiniPipelineConfigBody(
  sourceLanguage: TranslationLanguageCode,
  targetLanguage: TranslationLanguageCode,
  pipelineId: string = DEFAULT_BHASHINI_PIPELINE_ID
) {
  return {
    pipelineTasks: [
      {
        taskType: 'translation',
        config: {
          language: {
            sourceLanguage,
            targetLanguage,
          },
        },
      },
    ],
    pipelineRequestConfig: {
      pipelineId: pipelineId.trim() || DEFAULT_BHASHINI_PIPELINE_ID,
    },
  };
}

export function buildBhashiniComputeBody(
  sourceLanguage: TranslationLanguageCode,
  targetLanguage: TranslationLanguageCode,
  serviceId: string,
  texts: string[]
) {
  return {
    pipelineTasks: [
      {
        taskType: 'translation',
        config: {
          language: {
            sourceLanguage,
            targetLanguage,
          },
          serviceId,
        },
      },
    ],
    inputData: {
      input: texts.map((source) => ({ source })),
    },
  };
}

export interface ParsedBhashiniPipelineConfig {
  serviceId: string;
  callbackUrl: string;
  authHeaderName: string;
  authHeaderValue: string;
}

export function parseBhashiniPipelineConfig(
  payload: unknown
): ParsedBhashiniPipelineConfig | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;

  const pipelineResponseConfig = Array.isArray(record.pipelineResponseConfig)
    ? record.pipelineResponseConfig
    : [];

  let serviceId = '';
  for (const task of pipelineResponseConfig) {
    if (!task || typeof task !== 'object') continue;
    const taskObj = task as Record<string, unknown>;
    if (taskObj.taskType !== 'translation') continue;
    const configs = Array.isArray(taskObj.config) ? taskObj.config : [];
    const firstConfig = configs[0];
    if (firstConfig && typeof firstConfig === 'object') {
      const candidate = (firstConfig as Record<string, unknown>).serviceId;
      if (typeof candidate === 'string' && candidate.trim()) {
        serviceId = candidate.trim();
        break;
      }
    }
  }

  if (!serviceId) return null;

  const endpoint =
    record.pipelineInferenceAPIEndPoint &&
    typeof record.pipelineInferenceAPIEndPoint === 'object'
      ? (record.pipelineInferenceAPIEndPoint as Record<string, unknown>)
      : {};

  const callbackUrl = validateBhashiniCallbackUrl(endpoint.callbackUrl);

  const keyObj =
    endpoint.inferenceApiKey && typeof endpoint.inferenceApiKey === 'object'
      ? (endpoint.inferenceApiKey as Record<string, unknown>)
      : {};

  const rawHeaderName =
    typeof keyObj.name === 'string' && /^[A-Za-z0-9-]+$/.test(keyObj.name.trim())
      ? keyObj.name.trim()
      : 'Authorization';

  const authHeaderValue =
    typeof keyObj.value === 'string' ? keyObj.value.trim() : '';

  return {
    serviceId,
    callbackUrl,
    authHeaderName: rawHeaderName,
    authHeaderValue,
  };
}

export function extractBhashiniTranslations(
  payload: unknown,
  expectedCount: number
): string[] | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const responses = Array.isArray(record.pipelineResponse) ? record.pipelineResponse : [];

  const translationResp = responses.find(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      (entry as Record<string, unknown>).taskType === 'translation'
  ) as Record<string, unknown> | undefined;

  const firstResp = translationResp ?? (responses[0] as Record<string, unknown> | undefined);
  if (!firstResp || !Array.isArray(firstResp.output)) return null;

  const outputs = firstResp.output
    .map((item) => {
      if (!item || typeof item !== 'object') return '';
      const target = (item as Record<string, unknown>).target;
      return typeof target === 'string' ? target.trim() : '';
    });

  if (outputs.length < expectedCount || outputs.slice(0, expectedCount).some((val) => !val)) {
    return null;
  }

  return outputs.slice(0, expectedCount);
}

export function buildDeterministicSafetyToneNote(text: string): string {
  const analysis = analyzeMessageHeuristics(text);
  if (analysis.riskScore >= 60) {
    return 'This message uses high-pressure urgency or sensitive credential/payment triggers commonly seen in fraud.';
  }
  if (analysis.riskScore >= 30) {
    return 'This message contains cautionary links or account-action wording; verify directly through official channels.';
  }
  return 'The message tone appears routine with no obvious automated scam triggers detected.';
}
