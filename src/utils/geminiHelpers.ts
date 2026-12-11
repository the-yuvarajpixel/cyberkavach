export interface GeminiErrorClassification {
  shouldFailover: boolean;
  isQuotaExhausted: boolean;
  isRateLimited: boolean;
  isTransient: boolean;
}

export function classifyGeminiError(error: unknown): GeminiErrorClassification {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();

  const isQuotaExhausted =
    msg.includes('resource_exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('generaterequestsperday') ||
    msg.includes('429');

  const isRateLimited = msg.includes('429') || msg.includes('rate limit');

  const isTransient =
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('aborted') ||
    msg.includes('timeout') ||
    msg.includes('overloaded') ||
    msg.includes('500') ||
    msg.includes('internal');

  return {
    shouldFailover: isQuotaExhausted || isRateLimited || isTransient,
    isQuotaExhausted,
    isRateLimited,
    isTransient,
  };
}

export function extractJsonFromModelText(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';

  // Strip leading/trailing markdown code fences if the model wrapped JSON
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }

  return trimmed;
}
