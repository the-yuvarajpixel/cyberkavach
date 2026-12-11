import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BHASHINI_DEFAULT_INFERENCE_URL,
  buildBhashiniComputeBody,
  buildBhashiniPipelineConfigBody,
  buildDeterministicSafetyToneNote,
  detectLanguageFromScript,
  extractBhashiniTranslations,
  isBhashiniSupportedLanguage,
  isBhashiniSupportedPair,
  parseBhashiniPipelineConfig,
  protectTokensForNmt,
  restoreProtectedTokens,
  validateBhashiniCallbackUrl,
} from './bhashiniHelpers.ts';

test('isBhashiniSupportedLanguage and isBhashiniSupportedPair allow Indic+English pairs only', () => {
  assert.equal(isBhashiniSupportedLanguage('hi'), true);
  assert.equal(isBhashiniSupportedLanguage('ta'), true);
  assert.equal(isBhashiniSupportedLanguage('en'), true);
  assert.equal(isBhashiniSupportedLanguage('es'), false);
  assert.equal(isBhashiniSupportedLanguage('ar'), false);

  assert.equal(isBhashiniSupportedPair('hi', 'en'), true);
  assert.equal(isBhashiniSupportedPair('en', 'ta'), true);
  assert.equal(isBhashiniSupportedPair('hi', 'hi'), false);
  assert.equal(isBhashiniSupportedPair('es', 'en'), false);
});

test('detectLanguageFromScript identifies Indic scripts even alongside URLs or brand names', () => {
  assert.equal(
    detectLanguageFromScript('तत्काल सूचना: SBI KYC http://sbi-kyc.xyz पर अपडेट करें।'),
    'hi'
  );
  assert.equal(
    detectLanguageFromScript('வாழ்த்துகள்! உங்களுக்கு ₹25,000 பரிசு கிடைத்துள்ளது https://bit.ly/x'),
    'ta'
  );
  assert.equal(detectLanguageFromScript('మీ ఖాతా బ్లాక్ చేయబడింది'), 'te');
  assert.equal(detectLanguageFromScript('আপনার ব্যাংক অ্যাকাউন্ট বন্ধ হয়ে যাবে'), 'bn');
  assert.equal(detectLanguageFromScript('ನಿಮ್ಮ ಖಾತೆಯನ್ನು ತಕ್ಷಣ ನವೀಕರಿಸಿ'), 'kn');
  assert.equal(detectLanguageFromScript('നിങ്ങളുടെ അക്കൗണ്ട് ഉടൻ സ്ഥിരീകരിക്കുക'), 'ml');
  assert.equal(detectLanguageFromScript('તમારું ખાતું આજે બંધ થશે'), 'gu');
  assert.equal(detectLanguageFromScript('ਤੁਹਾਡਾ ਬੈਂਕ ਖਾਤਾ ਬੰਦ ਹੋ ਜਾਵੇਗਾ'), 'pa');
  assert.equal(detectLanguageFromScript('تنبيه عاجل بخصوص حسابك'), 'ar');
  assert.equal(detectLanguageFromScript('Your electricity bill is overdue.'), 'en');
});

test('validateBhashiniCallbackUrl strictly allowlists official HTTPS Bhashini/ULCA hosts', () => {
  assert.equal(
    validateBhashiniCallbackUrl('https://dhruva-api.bhashini.gov.in/services/inference/pipeline'),
    'https://dhruva-api.bhashini.gov.in/services/inference/pipeline'
  );
  assert.equal(
    validateBhashiniCallbackUrl('https://inference.ulcacontrib.org/v1/pipeline'),
    'https://inference.ulcacontrib.org/v1/pipeline'
  );
  // Reject non-HTTPS, localhost, cloud metadata IPs, and untrusted domains
  assert.equal(
    validateBhashiniCallbackUrl('http://dhruva-api.bhashini.gov.in/services/inference/pipeline'),
    BHASHINI_DEFAULT_INFERENCE_URL
  );
  assert.equal(
    validateBhashiniCallbackUrl('https://169.254.169.254/latest/meta-data'),
    BHASHINI_DEFAULT_INFERENCE_URL
  );
  assert.equal(
    validateBhashiniCallbackUrl('https://localhost:8080/internal'),
    BHASHINI_DEFAULT_INFERENCE_URL
  );
  assert.equal(
    validateBhashiniCallbackUrl('https://evil.example.com/steal'),
    BHASHINI_DEFAULT_INFERENCE_URL
  );
});

test('protectTokensForNmt and restoreProtectedTokens preserve redaction tokens and URLs', () => {
  const input =
    'Verify at http://sbi-kyc-update.xyz with OTP [REDACTED_OTP] or call [REDACTED_PHONE].';
  const { protectedText, tokens } = protectTokensForNmt(input);
  assert.equal(tokens.length, 3);
  assert.ok(protectedText.includes('CKTOK0CK'));
  assert.ok(!protectedText.includes('[REDACTED_OTP]'));

  const simulatedTranslated = 'CKTOK0CK पर CKTOK1CK के साथ सत्यापित करें या CKTOK2CK पर कॉल करें।';
  const restored = restoreProtectedTokens(simulatedTranslated, tokens);
  assert.ok(restored.includes('http://sbi-kyc-update.xyz'));
  assert.ok(restored.includes('[REDACTED_OTP]'));
  assert.ok(restored.includes('[REDACTED_PHONE]'));
});

test('Bhashini request builders and response parsers handle ULCA & Dhruva payloads', () => {
  const cfgReq = buildBhashiniPipelineConfigBody('hi', 'en');
  assert.equal(cfgReq.pipelineTasks[0].config.language.sourceLanguage, 'hi');
  assert.equal(cfgReq.pipelineTasks[0].config.language.targetLanguage, 'en');

  const parsedCfg = parseBhashiniPipelineConfig({
    pipelineResponseConfig: [
      {
        taskType: 'translation',
        config: [{ serviceId: 'ai4bharat/indictrans-v2-all-gpu--t4' }],
      },
    ],
    pipelineInferenceAPIEndPoint: {
      callbackUrl: 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline',
      inferenceApiKey: {
        name: 'Authorization',
        value: 'test-token-value',
      },
    },
  });

  assert.ok(parsedCfg);
  assert.equal(parsedCfg.serviceId, 'ai4bharat/indictrans-v2-all-gpu--t4');
  assert.equal(parsedCfg.authHeaderName, 'Authorization');
  assert.equal(parsedCfg.authHeaderValue, 'test-token-value');

  const computeReq = buildBhashiniComputeBody('hi', 'en', parsedCfg.serviceId, ['नमस्ते']);
  assert.equal(computeReq.inputData.input[0].source, 'नमस्ते');

  const extracted = extractBhashiniTranslations(
    {
      pipelineResponse: [
        {
          taskType: 'translation',
          output: [{ source: 'नमस्ते', target: 'Hello' }],
        },
      ],
    },
    1
  );
  assert.deepEqual(extracted, ['Hello']);
});

test('buildDeterministicSafetyToneNote distinguishes scam urgency from routine text', () => {
  const highRiskNote = buildDeterministicSafetyToneNote(
    'URGENT: Your KYC expired. Account blocked today! Share OTP 123456 at http://kyc-bank.xyz immediately.'
  );
  assert.match(highRiskNote, /urgency|fraud/i);

  const safeNote = buildDeterministicSafetyToneNote('Let us meet at the library tomorrow at 4 PM.');
  assert.match(safeNote, /routine/i);
});
