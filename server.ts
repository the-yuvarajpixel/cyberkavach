import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  analyzeMessageHeuristics,
  analyzeQrPayload,
  analyzeUrlHeuristics,
  classifyRiskLevel,
  mergeAiAndHeuristicScores,
  type ScanType,
} from './src/utils/threatEngine.ts';
import { redactSensitiveInfo } from './src/utils/privacy.ts';
import {
  getLanguagePromptName,
  getTranslationLanguageOption,
  isSupportedTranslationLanguage,
  validateTranslationText,
} from './src/utils/translationHelpers.ts';
import {
  classifyGeminiError,
  extractJsonFromModelText,
} from './src/utils/geminiHelpers.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Short cooldown so repeated requests skip a quota-exhausted primary model immediately
let primaryModelCooldownUntil = 0;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateGeminiJson(params: {
  ai: GoogleGenAI;
  prompt: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}): Promise<string> {
  const { ai, prompt, systemInstruction, responseSchema } = params;

  const callModelWithTimeout = async (
    model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
    timeoutMs: number
  ) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          abortSignal: controller.signal,
          systemInstruction,
          thinkingConfig: {
            thinkingLevel:
              model === 'gemini-4-hydrogen' ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL,
          },
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
    } finally {
      clearTimeout(timer);
    }
  };

  const now = Date.now();
  const attemptOrder: Array<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'> =
    now < primaryModelCooldownUntil
      ? ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite']
      : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite'];

  let lastError: unknown = null;

  for (let i = 0; i < attemptOrder.length; i += 1) {
    const model = attemptOrder[i];
    try {
      const aiResponse = await callModelWithTimeout(model, 15000);
      const cleaned = extractJsonFromModelText(aiResponse.text ?? '');
      if (!cleaned) {
        throw new Error('Empty response returned by AI model');
      }
      return cleaned;
    } catch (err: unknown) {
      lastError = err;
      const classification = classifyGeminiError(err);

      if (model === 'gemini-4-hydrogen' && classification.isQuotaExhausted) {
        // Avoid hitting an exhausted free-tier daily quota repeatedly for 15 minutes
        primaryModelCooldownUntil = Date.now() + 15 * 60 * 1000;
      }

      const hasNextAttempt = i < attemptOrder.length - 1;
      if (!classification.shouldFailover || !hasNextAttempt) {
        throw err;
      }

      const backoffMs = i === 0 ? 500 : 1000;
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw lastError ?? new Error('AI service unavailable');
}

function mapGeminiErrorMessage(error: unknown, fallbackLabel: string): string {
  const rawMessage = error instanceof Error ? error.message : '';
  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE') || rawMessage.includes('high demand')) {
    return `${fallbackLabel} is experiencing temporary high demand. Please retry in a moment.`;
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return `${fallbackLabel} quota limit was reached. Please retry shortly or select a billing-enabled key in Settings > Secrets.`;
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    return 'AI service authorization failed. Please verify the API key configuration in Settings > Secrets.';
  }
  return `${fallbackLabel} is temporarily unavailable. Please try again.`;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/analyze', async (req, res) => {
    try {
      const { scanType, content, language = 'en', redactPii = true } = req.body as {
        scanType?: ScanType;
        content?: string;
        language?: string;
        redactPii?: boolean;
      };

      if (!scanType || !['message', 'url', 'qr'].includes(scanType)) {
        res.status(400).json({ error: 'Invalid scanType. Must be message, url, or qr.' });
        return;
      }

      if (typeof content !== 'string' || content.trim().length < 3) {
        res.status(400).json({ error: 'Please provide content to inspect (at least 3 characters).' });
        return;
      }

      const trimmedContent = content.trim().slice(0, 4000);
      const redaction = redactPii
        ? redactSensitiveInfo(trimmedContent)
        : { redactedText: trimmedContent, redactionCount: 0, detectedTypes: [] as string[] };
      const sanitizedContent = redaction.redactedText;

      // 1. Run deterministic heuristic & structural inspection first
      const urlHeuristic = scanType === 'url' ? analyzeUrlHeuristics(trimmedContent) : undefined;
      const msgHeuristic = scanType === 'message' ? analyzeMessageHeuristics(trimmedContent) : undefined;
      const qrHeuristic = scanType === 'qr' ? analyzeQrPayload(trimmedContent) : undefined;

      const heuristicScore =
        urlHeuristic?.riskScore ?? msgHeuristic?.riskScore ?? qrHeuristic?.riskScore ?? 0;
      const heuristicSignals =
        urlHeuristic?.signals ?? msgHeuristic?.signals ?? qrHeuristic?.signals ?? [];

      const targetLanguage = getLanguagePromptName(language);

      // 2. Call Gemini 4 Hydrogen for Explainable AI & Multilingual Safety Guidance
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'AI explanation service is unavailable because GEMINI_API_KEY is not configured. Showing local rule-based structural analysis only.',
          heuristicFallback: {
            scanType,
            riskScore: heuristicScore,
            riskLevel: classifyRiskLevel(heuristicScore),
            heuristicSignals,
            urlHeuristic,
            msgHeuristic,
            qrHeuristic,
            redaction,
          },
        });
        return;
      }

      const systemInstruction = `You are CYBERKAVACH, a calm, trustworthy, privacy-first cybersecurity analyst built to protect everyday people, students, and elderly citizens from digital financial fraud, phishing links, fake SMS/WhatsApp/email scams, and fraudulent UPI/QR codes.
Write ALL user-facing text fields strictly in ${targetLanguage}.
Use clear, plain, jargon-free language that a non-technical or elderly person can understand immediately.
Never exaggerate safe content as dangerous, and never downplay phishing, fake KYC, fake refund QR codes (upi://pay), or OTP requests.
Remember: scanning a UPI payment QR code (upi://pay) ALWAYS sends money out of the user's account; it can NEVER be used to receive a refund or prize.`;

      const prompt = `Analyze the following ${scanType.toUpperCase()} submission for fraud, phishing, or social engineering risk.

Submitted content (PII redacted where applicable):
"""
${sanitizedContent}
"""

Local rule-based inspection signals already detected (heuristic risk score: ${heuristicScore}/100):
${JSON.stringify(heuristicSignals.map((s) => ({ title: s.title, detail: s.detail, severity: s.severity })), null, 2)}

${qrHeuristic?.upiDetails ? `Parsed UPI QR fields: ${JSON.stringify(qrHeuristic.upiDetails)}` : ''}
${urlHeuristic ? `Parsed URL metadata: hostname=${urlHeuristic.hostname}, protocol=${urlHeuristic.protocol}, trusted=${urlHeuristic.isTrustedDomain}` : ''}

Respond in valid JSON strictly matching the schema. All explanations, redFlags, scamType, verdictHeadline, summary, and recommendedActions MUST be written in ${targetLanguage}.`;

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          aiRiskScore: {
            type: Type.INTEGER,
            description: 'Fraud/phishing risk score from 0 (completely safe) to 100 (confirmed scam/critical threat).',
          },
          scamType: {
            type: Type.STRING,
            description: 'Short category label in the target language (e.g. "Phishing Link", "Fake KYC Scam", "UPI Refund Fraud", "Safe Official Link").',
          },
          verdictHeadline: {
            type: Type.STRING,
            description: 'Clear, direct 4-10 word warning or reassurance headline in the target language.',
          },
          summary: {
            type: Type.STRING,
            description: '2-3 plain-language sentences in the target language explaining why this was flagged or cleared.',
          },
          confidence: {
            type: Type.STRING,
            description: 'Must be one of: High, Medium, Low',
          },
          redFlags: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                severity: {
                  type: Type.STRING,
                  description: 'One of: info, low, medium, high, critical',
                },
              },
              required: ['title', 'explanation', 'severity'],
            },
            description: '2 to 4 specific explainable AI reasons supporting the verdict in the target language.',
          },
          recommendedActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 4 concrete, actionable steps the user should take next, in the target language.',
          },
        },
        required: [
          'aiRiskScore',
          'scamType',
          'verdictHeadline',
          'summary',
          'confidence',
          'redFlags',
          'recommendedActions',
        ],
      };

      const rawText = await generateGeminiJson({
        ai,
        prompt,
        systemInstruction,
        responseSchema,
      });

      const parsedAi = JSON.parse(rawText) as {
        aiRiskScore: number;
        scamType: string;
        verdictHeadline: string;
        summary: string;
        confidence: string;
        redFlags: Array<{ title: string; explanation: string; severity: string }>;
        recommendedActions: string[];
      };

      const finalScore = mergeAiAndHeuristicScores(heuristicScore, parsedAi.aiRiskScore);
      const riskLevel = classifyRiskLevel(finalScore);

      res.json({
        scanType,
        language,
        riskScore: finalScore,
        heuristicScore,
        aiRiskScore: Math.max(0, Math.min(100, Math.round(parsedAi.aiRiskScore))),
        riskLevel,
        scamType: parsedAi.scamType,
        verdictHeadline: parsedAi.verdictHeadline,
        summary: parsedAi.summary,
        confidence: ['High', 'Medium', 'Low'].includes(parsedAi.confidence)
          ? parsedAi.confidence
          : 'High',
        redFlags: parsedAi.redFlags.slice(0, 5),
        recommendedActions: parsedAi.recommendedActions.slice(0, 5),
        heuristicSignals,
        urlHeuristic,
        msgHeuristic,
        qrHeuristic,
        redaction,
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      console.error('Error in /api/analyze:', error);
      res.status(502).json({
        error: mapGeminiErrorMessage(error, 'AI threat explanation'),
      });
    }
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const {
        mode = 'text',
        targetLanguage,
        sourceLanguage = 'auto',
        content,
        redactPii = true,
        report,
      } = req.body as {
        mode?: 'text' | 'report';
        targetLanguage?: string;
        sourceLanguage?: string;
        content?: string;
        redactPii?: boolean;
        report?: {
          scamType: string;
          verdictHeadline: string;
          summary: string;
          redFlags: Array<{ title: string; explanation: string; severity: string }>;
          recommendedActions: string[];
        };
      };

      if (!targetLanguage || !isSupportedTranslationLanguage(targetLanguage)) {
        res.status(400).json({ error: 'Please select a supported target language.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Language translation service is unavailable because GEMINI_API_KEY is not configured.',
        });
        return;
      }

      const targetLangOption = getTranslationLanguageOption(targetLanguage);
      const targetLangPrompt = getLanguagePromptName(targetLanguage);

      if (mode === 'report') {
        if (!report || typeof report.verdictHeadline !== 'string' || typeof report.summary !== 'string') {
          res.status(400).json({ error: 'A valid threat report payload is required for report translation.' });
          return;
        }

        const systemInstruction = `You are a precise cybersecurity safety translator for CYBERKAVACH.
Translate EVERY user-facing string (scamType, verdictHeadline, summary, every redFlags title and explanation, and every recommendedActions step) strictly into ${targetLangPrompt} using ONLY standard ${targetLangOption.label} script.
Never mix characters or words from other regional languages or scripts.
Keep warnings calm, accurate, and easy to understand for students, elderly citizens, and non-technical users.
Preserve the exact number of redFlags and recommendedActions, keep severity values unchanged in English (info, low, medium, high, critical), and do not alter URLs or [REDACTED_*] tokens.`;

        const prompt = `Translate every field of this CYBERKAVACH threat report strictly into ${targetLangPrompt} (using only ${targetLangOption.label} script):
${JSON.stringify(
  {
    scamType: report.scamType,
    verdictHeadline: report.verdictHeadline,
    summary: report.summary,
    redFlags: (report.redFlags ?? []).slice(0, 6),
    recommendedActions: (report.recommendedActions ?? []).slice(0, 6),
  },
  null,
  2
)}`;

        const responseSchema = {
          type: Type.OBJECT,
          properties: {
            scamType: {
              type: Type.STRING,
              description: `Short scam category label written strictly in ${targetLangPrompt}.`,
            },
            verdictHeadline: {
              type: Type.STRING,
              description: `Direct warning or reassurance headline written strictly in ${targetLangPrompt}.`,
            },
            summary: {
              type: Type.STRING,
              description: `Plain-language summary written strictly in ${targetLangPrompt}.`,
            },
            redFlags: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: `Red flag title written strictly in ${targetLangPrompt}.`,
                  },
                  explanation: {
                    type: Type.STRING,
                    description: `Red flag explanation written strictly in ${targetLangPrompt}.`,
                  },
                  severity: { type: Type.STRING },
                },
                required: ['title', 'explanation', 'severity'],
              },
            },
            recommendedActions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: `Action steps written strictly in ${targetLangPrompt}.`,
            },
          },
          required: ['scamType', 'verdictHeadline', 'summary', 'redFlags', 'recommendedActions'],
        };

        const rawText = await generateGeminiJson({
          ai,
          prompt,
          systemInstruction,
          responseSchema,
        });

        const translatedReport = JSON.parse(rawText);
        res.json({
          mode: 'report',
          targetLanguage,
          targetLanguageLabel: `${targetLangOption.nativeLabel} (${targetLangOption.label})`,
          translatedReport,
          translatedAt: new Date().toISOString(),
        });
        return;
      }

      // Default mode: 'text' (message / suspicious content translator)
      const validation = validateTranslationText(content);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const redaction = redactPii
        ? redactSensitiveInfo(validation.normalizedText)
        : { redactedText: validation.normalizedText, redactionCount: 0, detectedTypes: [] as string[] };

      const sourceHint =
        sourceLanguage && sourceLanguage !== 'auto' && isSupportedTranslationLanguage(sourceLanguage)
          ? `The source language is ${getLanguagePromptName(sourceLanguage)}.`
          : 'Auto-detect the source language of the input text.';

      const systemInstruction = `You are a privacy-first multilingual translator inside CYBERKAVACH, a digital fraud prevention platform.
Translate the user's message faithfully and clearly into ${targetLangPrompt}.
${sourceHint}
Preserve any [REDACTED_*] privacy tokens (such as [REDACTED_OTP], [REDACTED_PHONE], [REDACTED_CARD], [REDACTED_PAN], [REDACTED_AADHAAR]) and URLs exactly as written so they are not corrupted.
Also provide a brief 1-sentence safetyToneNote in ${targetLangPrompt} noting whether the message uses urgency, impersonation, or payment pressure (or state that the tone appears routine).`;

      const prompt = `Translate the following text into ${targetLangPrompt}:
"""
${redaction.redactedText}
"""`;

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          detectedLanguage: {
            type: Type.STRING,
            description: 'Name of the detected source language in English (e.g. "Hindi", "Tamil", "English", "Spanish").',
          },
          translatedText: {
            type: Type.STRING,
            description: 'Faithful, natural translation strictly in the target language.',
          },
          safetyToneNote: {
            type: Type.STRING,
            description: 'One concise plain-language sentence in the target language summarizing whether the tone looks urgent, deceptive, or routine.',
          },
        },
        required: ['detectedLanguage', 'translatedText', 'safetyToneNote'],
      };

      const rawText = await generateGeminiJson({
        ai,
        prompt,
        systemInstruction,
        responseSchema,
      });

      const parsed = JSON.parse(rawText) as {
        detectedLanguage: string;
        translatedText: string;
        safetyToneNote: string;
      };

      res.json({
        mode: 'text',
        detectedLanguage: parsed.detectedLanguage || 'Detected',
        targetLanguage,
        targetLanguageLabel: `${targetLangOption.nativeLabel} (${targetLangOption.label})`,
        translatedText: parsed.translatedText,
        safetyToneNote: parsed.safetyToneNote,
        redaction,
        translatedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      console.error('Error in /api/translate:', error);
      res.status(502).json({
        error: mapGeminiErrorMessage(error, 'Language translation'),
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CYBERKAVACH server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
