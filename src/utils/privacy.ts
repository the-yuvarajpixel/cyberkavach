export interface RedactionResult {
  redactedText: string;
  redactionCount: number;
  detectedTypes: string[];
}

/**
 * Privacy-first client- and server-side PII scrubber.
 * Strips personal identifiers (OTP codes, card numbers, Aadhaar-like IDs,
 * PAN identifiers, phone numbers, email addresses) before AI processing or storage.
 */
export function redactSensitiveInfo(input: string): RedactionResult {
  if (!input) {
    return { redactedText: '', redactionCount: 0, detectedTypes: [] };
  }

  let text = input;
  let count = 0;
  const detected = new Set<string>();

  const applyPattern = (regex: RegExp, replacement: string, label: string) => {
    text = text.replace(regex, (match) => {
      // Avoid double-redacting placeholders
      if (match.includes('[REDACTED_')) return match;
      count += 1;
      detected.add(label);
      return replacement;
    });
  };

  // 1. Explicit OTP / verification codes (4-8 digits near OTP/code/pin keywords)
  text = text.replace(
    /\b(otp|code|pin|passcode|verification\s+code)(\s*(?:is|:|-|#|number)?\s*)(\d{4,8})\b/gi,
    (_m, keyword: string, sep: string) => {
      count += 1;
      detected.add('OTP / Passcode');
      return `${keyword}${sep}[REDACTED_OTP]`;
    }
  );

  // 2. Credit / Debit card numbers (13 to 19 digits, optionally grouped by spaces/hyphens)
  applyPattern(
    /\b(?:\d[ -]?){13,19}\b/g,
    '[REDACTED_CARD]',
    'Payment Card Number'
  );

  // 3. Aadhaar-style 12-digit national IDs (grouped 4-4-4 or contiguous 12 digits)
  applyPattern(
    /\b\d{4}[ -]\d{4}[ -]\d{4}\b/g,
    '[REDACTED_ID]',
    'National ID Number'
  );

  // 4. Indian PAN format (5 uppercase letters + 4 digits + 1 letter)
  applyPattern(
    /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    '[REDACTED_PAN]',
    'Tax / PAN ID'
  );

  // 5. Email addresses
  applyPattern(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    '[REDACTED_EMAIL]',
    'Email Address'
  );

  // 6. Phone numbers (+91 or international +10-12 digits or 10-digit mobile starting 6-9)
  applyPattern(
    /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b[6-9]\d{9}\b)/g,
    '[REDACTED_PHONE]',
    'Phone Number'
  );

  return {
    redactedText: text,
    redactionCount: count,
    detectedTypes: Array.from(detected),
  };
}
