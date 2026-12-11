import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLanguagePromptName,
  getTranslationLanguageOption,
  isSupportedTranslationLanguage,
  mergeTranslatedReportFields,
  TRANSLATION_LANGUAGES,
  validateTranslationText,
} from './translationHelpers';
import type { AnalysisReport } from '../types/cyberkavach';

test('translation language catalog supports Indian and global languages with RTL metadata', () => {
  assert.ok(TRANSLATION_LANGUAGES.length >= 12);
  assert.equal(isSupportedTranslationLanguage('hi'), true);
  assert.equal(isSupportedTranslationLanguage('kn'), true);
  assert.equal(isSupportedTranslationLanguage('ar'), true);
  assert.equal(isSupportedTranslationLanguage('xx-invalid'), false);
  assert.equal(getTranslationLanguageOption('ar').dir, 'rtl');
  assert.equal(getTranslationLanguageOption('ta').dir, 'ltr');
  assert.equal(getLanguagePromptName('en'), 'English');
  assert.match(getLanguagePromptName('hi'), /Hindi/);
});

test('validateTranslationText rejects empty, too short, and overly long inputs', () => {
  assert.equal(validateTranslationText('').valid, false);
  assert.equal(validateTranslationText('a').valid, false);
  assert.equal(validateTranslationText('x'.repeat(4001)).valid, false);

  const ok = validateTranslationText('  Urgent KYC alert  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedText, 'Urgent KYC alert');
});

test('mergeTranslatedReportFields updates copy while keeping deterministic risk scores immutable', () => {
  const original: AnalysisReport = {
    scanType: 'message',
    language: 'en',
    riskScore: 88,
    heuristicScore: 80,
    aiRiskScore: 92,
    riskLevel: 'Critical',
    scamType: 'Fake KYC Scam',
    verdictHeadline: 'Do Not Click This Link',
    summary: 'This SMS impersonates your bank and requests an OTP.',
    confidence: 'High',
    redFlags: [
      {
        title: 'OTP request',
        explanation: 'Legitimate banks never ask for OTPs via links.',
        severity: 'critical',
      },
    ],
    recommendedActions: ['Block sender', 'Delete the SMS'],
    heuristicSignals: [
      {
        id: 'otp',
        title: 'OTP solicitation',
        detail: 'Asks for OTP',
        severity: 'critical',
        weight: 35,
      },
    ],
    redaction: {
      redactedText: 'Share [REDACTED_OTP]',
      redactionCount: 1,
      detectedTypes: ['OTP'],
    },
    analyzedAt: '2026-12-11T00:00:00.000Z',
    analysisMode: 'ai_hybrid',
  };

  const merged = mergeTranslatedReportFields(original, {
    scamType: 'नकली KYC घोटाला',
    verdictHeadline: 'इस लिंक पर क्लिक न करें',
    summary: 'यह SMS आपके बैंक का रूप धारण करता है और OTP मांगता है।',
    redFlags: [
      {
        title: 'OTP की मांग',
        explanation: 'असली बैंक कभी लिंक के माध्यम से OTP नहीं मांगते।',
        severity: 'low', // Should preserve original severity 'critical'
      },
    ],
    recommendedActions: ['भेजने वाले को ब्लॉक करें', 'संदेश हटा दें'],
  });

  assert.equal(merged.riskScore, 88);
  assert.equal(merged.heuristicScore, 80);
  assert.equal(merged.riskLevel, 'Critical');
  assert.equal(merged.scamType, 'नकली KYC घोटाला');
  assert.equal(merged.verdictHeadline, 'इस लिंक पर क्लिक न करें');
  assert.equal(merged.redFlags[0].severity, 'critical');
  assert.equal(merged.redFlags[0].title, 'OTP की मांग');
  assert.equal(merged.heuristicSignals.length, 1);
  assert.equal(merged.redaction.redactionCount, 1);
});
