import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore/lite';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AnalysisReport,
  CommunityScamReport,
  ScamReportCategory,
  ScamReportStatus,
  ScanHistoryItem,
  SupportedLanguage,
  TextTranslationResult,
  TranslationHistoryItem,
  UserPreferences,
} from '../types/cyberkavach';
import {
  analyzeMessageHeuristics,
  analyzeQrPayload,
  analyzeUrlHeuristics,
  buildOfflineHeuristicReport,
  classifyRiskLevel,
  type RiskLevel,
  type ScanType,
} from '../utils/threatEngine';
import { redactSensitiveInfo } from '../utils/privacy';
import {
  isSupportedTranslationLanguage,
  mergeTranslatedReportFields,
  type TranslatedReportPayload,
  type TranslationLanguageCode,
} from '../utils/translationHelpers';

const LOCAL_HISTORY_KEY = 'cyberkavach_local_scan_history_v1';
const LOCAL_TRANSLATIONS_KEY = 'cyberkavach_local_translation_history_v1';
export const ADMIN_EMAIL = 'yuvimyuvarajyuva@gmail.com';

export function isAdminUser(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

function makeCleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toIsoDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function analyzeDigitalContent(params: {
  scanType: ScanType;
  content: string;
  language: SupportedLanguage;
  redactPii: boolean;
  localOnly?: boolean;
}): Promise<AnalysisReport> {
  const { scanType, content, language, redactPii, localOnly = false } = params;
  const trimmed = content.trim();

  if (localOnly) {
    const redaction = redactPii
      ? redactSensitiveInfo(trimmed)
      : { redactedText: trimmed, redactionCount: 0, detectedTypes: [] };
    const offline = buildOfflineHeuristicReport(scanType, trimmed);
    return {
      scanType,
      language,
      ...offline,
      redaction,
      analyzedAt: new Date().toISOString(),
      analysisMode: 'local_only',
    };
  }

  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scanType,
      content: trimmed,
      language,
      redactPii,
    }),
  });

  const payload = await response.json().catch(() => ({ error: 'Invalid server response' }));

  if (response.ok) {
    return {
      ...(payload as AnalysisReport),
      analysisMode: 'ai_hybrid',
    };
  }

  // Honest fallback: display exact upstream error banner alongside deterministic structural signals
  const redaction = redactPii
    ? redactSensitiveInfo(trimmed)
    : { redactedText: trimmed, redactionCount: 0, detectedTypes: [] };
  const urlHeuristic = scanType === 'url' ? analyzeUrlHeuristics(trimmed) : undefined;
  const msgHeuristic = scanType === 'message' ? analyzeMessageHeuristics(trimmed) : undefined;
  const qrHeuristic = scanType === 'qr' ? analyzeQrPayload(trimmed) : undefined;
  const score = urlHeuristic?.riskScore ?? msgHeuristic?.riskScore ?? qrHeuristic?.riskScore ?? 0;
  const signals = urlHeuristic?.signals ?? msgHeuristic?.signals ?? qrHeuristic?.signals ?? [];
  const level = classifyRiskLevel(score);

  return {
    scanType,
    language,
    riskScore: score,
    heuristicScore: score,
    riskLevel: level,
    scamType:
      msgHeuristic?.detectedCategory ??
      (score >= 60 ? 'High-Risk Threat Pattern' : score >= 35 ? 'Suspicious Pattern' : 'No Structural Red Flags'),
    verdictHeadline:
      score >= 60
        ? 'High-Risk Signals Detected — Do Not Proceed'
        : score >= 35
          ? 'Suspicious Elements Found — Verify Carefully'
          : 'No Rule-Based Threats Detected',
    summary:
      'Local structural and rule-based inspection completed. AI narrative analysis was unavailable for this request.',
    confidence: signals.length > 0 ? 'Medium' : 'Low',
    redFlags: signals.map((s) => ({
      title: s.title,
      explanation: s.detail,
      severity: s.severity,
    })),
    recommendedActions:
      score >= 35
        ? [
            'Do not click links, install apps, or share OTP/PIN numbers.',
            'Verify independently through the official app or helpline printed on your card.',
            'Report this indicator in Community Watch to help protect others.',
          ]
        : [
            'Even when structural checks pass, confirm the sender identity before transferring money.',
            'Never enter your UPI PIN to receive a refund or prize.',
          ],
    heuristicSignals: signals,
    urlHeuristic,
    msgHeuristic,
    qrHeuristic,
    redaction,
    analyzedAt: new Date().toISOString(),
    analysisMode: 'local_only',
    aiNotice:
      typeof payload.error === 'string'
        ? payload.error
        : 'AI explanation service returned an error. Showing rule-based structural analysis.',
  };
}

export async function translateTextContent(params: {
  content: string;
  targetLanguage: TranslationLanguageCode;
  sourceLanguage?: TranslationLanguageCode | 'auto';
  redactPii: boolean;
}): Promise<TextTranslationResult> {
  const response = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'text',
      content: params.content.trim(),
      targetLanguage: params.targetLanguage,
      sourceLanguage: params.sourceLanguage ?? 'auto',
      redactPii: params.redactPii,
    }),
  });

  const payload = await response.json().catch(() => ({ error: 'Invalid server response.' }));
  if (!response.ok) {
    throw new Error(
      typeof payload.error === 'string'
        ? payload.error
        : 'Unable to translate this text right now.'
    );
  }

  return payload as TextTranslationResult;
}

export async function translateAnalysisReport(params: {
  report: AnalysisReport;
  targetLanguage: TranslationLanguageCode;
}): Promise<{
  report: AnalysisReport;
  targetLanguage: TranslationLanguageCode;
  targetLanguageLabel: string;
}> {
  const response = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'report',
      targetLanguage: params.targetLanguage,
      report: {
        scamType: params.report.scamType,
        verdictHeadline: params.report.verdictHeadline,
        summary: params.report.summary,
        redFlags: params.report.redFlags,
        recommendedActions: params.report.recommendedActions,
      },
    }),
  });

  const payload = await response.json().catch(() => ({ error: 'Invalid server response.' }));
  if (!response.ok) {
    throw new Error(
      typeof payload.error === 'string'
        ? payload.error
        : 'Unable to translate this security report right now.'
    );
  }

  const merged = mergeTranslatedReportFields(
    params.report,
    payload.translatedReport as TranslatedReportPayload
  );

  return {
    report: merged,
    targetLanguage: params.targetLanguage,
    targetLanguageLabel: String(payload.targetLanguageLabel ?? params.targetLanguage),
  };
}

// --- Local Scan History (Privacy-first browser fallback when signed out) ---
export function loadLocalScanHistory(): ScanHistoryItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function saveLocalScanHistory(item: ScanHistoryItem): ScanHistoryItem[] {
  const existing = loadLocalScanHistory();
  const updated = [item, ...existing.filter((x) => x.id !== item.id)].slice(0, 20);
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function clearLocalScanHistory(): void {
  try {
    localStorage.removeItem(LOCAL_HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}

// --- Local Translation History (Privacy-first browser fallback) ---
export function loadLocalTranslationHistory(): TranslationHistoryItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRANSLATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function saveLocalTranslationHistory(item: TranslationHistoryItem): TranslationHistoryItem[] {
  const existing = loadLocalTranslationHistory();
  const updated = [item, ...existing.filter((x) => x.id !== item.id)].slice(0, 20);
  try {
    localStorage.setItem(LOCAL_TRANSLATIONS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function clearLocalTranslationHistory(): void {
  try {
    localStorage.removeItem(LOCAL_TRANSLATIONS_KEY);
  } catch {
    // Ignore storage errors
  }
}

// --- Firestore User Profile & Preferences ---
const UI_LANG_SET = new Set<SupportedLanguage>(['en', 'hi', 'ta', 'te', 'bn', 'mr']);

export async function syncUserProfile(
  user: User,
  defaults: UserPreferences
): Promise<UserPreferences> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Member').slice(0, 100);
    const email = (user.email || 'unknown@user.local').slice(0, 200);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        preferredLanguage: defaults.preferredLanguage,
        defaultTranslationTarget: defaults.defaultTranslationTarget,
        largeTextMode: defaults.largeTextMode,
        darkMode: defaults.darkMode,
        localOnlyMode: defaults.localOnlyMode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return defaults;
    }

    const data = snap.data();
    const hydrated: UserPreferences = {
      preferredLanguage: UI_LANG_SET.has(data.preferredLanguage as SupportedLanguage)
        ? (data.preferredLanguage as SupportedLanguage)
        : defaults.preferredLanguage,
      defaultTranslationTarget:
        typeof data.defaultTranslationTarget === 'string' &&
        isSupportedTranslationLanguage(data.defaultTranslationTarget)
          ? data.defaultTranslationTarget
          : defaults.defaultTranslationTarget,
      largeTextMode:
        typeof data.largeTextMode === 'boolean' ? data.largeTextMode : defaults.largeTextMode,
      darkMode: typeof data.darkMode === 'boolean' ? data.darkMode : defaults.darkMode,
      localOnlyMode:
        typeof data.localOnlyMode === 'boolean' ? data.localOnlyMode : defaults.localOnlyMode,
    };

    // Only write back if profile metadata or missing preference fields need backfilling
    const needsBackfill =
      data.displayName !== displayName ||
      data.email !== email ||
      typeof data.darkMode !== 'boolean' ||
      typeof data.localOnlyMode !== 'boolean' ||
      typeof data.defaultTranslationTarget !== 'string';

    if (needsBackfill) {
      await updateDoc(userRef, {
        displayName,
        email,
        preferredLanguage: hydrated.preferredLanguage,
        defaultTranslationTarget: hydrated.defaultTranslationTarget,
        largeTextMode: hydrated.largeTextMode,
        darkMode: hydrated.darkMode,
        localOnlyMode: hydrated.localOnlyMode,
        updatedAt: serverTimestamp(),
      });
    }

    return hydrated;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudUserPreferences(
  user: User,
  prefs: UserPreferences
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, {
      preferredLanguage: prefs.preferredLanguage,
      defaultTranslationTarget: prefs.defaultTranslationTarget,
      largeTextMode: prefs.largeTextMode,
      darkMode: prefs.darkMode,
      localOnlyMode: prefs.localOnlyMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Firestore Private Translation History ---
export async function fetchCloudTranslationHistory(uid: string): Promise<TranslationHistoryItem[]> {
  const path = `users/${uid}/translations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'translations'),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const rawTarget = String(data.targetLanguage ?? 'en');
        return {
          id: d.id,
          detectedLanguage: String(data.detectedLanguage ?? 'Detected').slice(0, 60),
          targetLanguage: isSupportedTranslationLanguage(rawTarget) ? rawTarget : 'en',
          sourceSnippet: String(data.sourceSnippet ?? '').slice(0, 240),
          translatedSnippet: String(data.translatedSnippet ?? '').slice(0, 400),
          safetyToneNote: String(data.safetyToneNote ?? '').slice(0, 240),
          createdAt: toIsoDate(data.createdAt),
          source: 'cloud' as const,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudTranslationRecord(
  uid: string,
  rawSourceText: string,
  result: TextTranslationResult
): Promise<TranslationHistoryItem> {
  const translationId = makeCleanId('trn');
  const path = `users/${uid}/translations/${translationId}`;

  // Strict privacy-first redaction & blueprint volumetric bounds
  const sourceSnippet = (redactSensitiveInfo(rawSourceText.trim()).redactedText || 'Translated text').slice(0, 235);
  const translatedSnippet = (redactSensitiveInfo(result.translatedText.trim()).redactedText || 'Translated output').slice(0, 395);
  const detectedLanguage = (result.detectedLanguage || 'Detected').trim().slice(0, 58) || 'Detected';
  const safetyToneNote = (result.safetyToneNote || '').trim().slice(0, 235);

  try {
    await setDoc(doc(db, 'users', uid, 'translations', translationId), {
      userId: uid,
      detectedLanguage,
      targetLanguage: result.targetLanguage,
      sourceSnippet,
      translatedSnippet,
      safetyToneNote,
      createdAt: serverTimestamp(),
    });

    return {
      id: translationId,
      detectedLanguage,
      targetLanguage: result.targetLanguage,
      sourceSnippet,
      translatedSnippet,
      safetyToneNote,
      createdAt: new Date().toISOString(),
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudTranslationRecord(
  uid: string,
  translationId: string
): Promise<void> {
  const path = `users/${uid}/translations/${translationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'translations', translationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Firestore Private Scan History ---
export async function fetchCloudScanHistory(uid: string): Promise<ScanHistoryItem[]> {
  const path = `users/${uid}/scans`;
  try {
    const q = query(
      collection(db, 'users', uid, 'scans'),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          scanType: data.scanType as ScanType,
          previewSnippet: String(data.previewSnippet ?? ''),
          riskScore: Number(data.riskScore ?? 0),
          riskLevel: (data.riskLevel ?? 'Low') as RiskLevel,
          scamType: String(data.scamType ?? 'Scan'),
          language: (data.language ?? 'en') as SupportedLanguage,
          createdAt: toIsoDate(data.createdAt),
          source: 'cloud' as const,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudScanRecord(
  uid: string,
  report: AnalysisReport,
  rawInput: string
): Promise<ScanHistoryItem> {
  const scanId = makeCleanId('scan');
  const path = `users/${uid}/scans/${scanId}`;
  // Always strip PII before persisting to cloud history
  const scrubbed = redactSensitiveInfo(rawInput.trim()).redactedText;
  const previewSnippet = (scrubbed || 'Scanned content').slice(0, 235);
  const scamType = (report.scamType || 'Security Scan').slice(0, 118);

  try {
    await setDoc(doc(db, 'users', uid, 'scans', scanId), {
      userId: uid,
      scanType: report.scanType,
      previewSnippet,
      riskScore: Math.max(0, Math.min(100, Math.round(report.riskScore))),
      riskLevel: report.riskLevel,
      scamType,
      language: report.language,
      createdAt: serverTimestamp(),
    });

    return {
      id: scanId,
      scanType: report.scanType,
      previewSnippet,
      riskScore: report.riskScore,
      riskLevel: report.riskLevel,
      scamType,
      language: report.language,
      createdAt: new Date().toISOString(),
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudScanRecord(uid: string, scanId: string): Promise<void> {
  const path = `users/${uid}/scans/${scanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'scans', scanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Firestore Community Scam Reports ---
export async function fetchCommunityScamReports(): Promise<CommunityScamReport[]> {
  const path = 'scamReports';
  try {
    const q = query(
      collection(db, 'scamReports'),
      where('visibility', '==', 'public'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title ?? ''),
          category: data.category as ScamReportCategory,
          indicator: String(data.indicator ?? ''),
          description: String(data.description ?? ''),
          riskLevel: (data.riskLevel ?? 'High') as RiskLevel,
          status: (data.status ?? 'pending_review') as ScamReportStatus,
          visibility: 'public' as const,
          reporterId: String(data.reporterId ?? ''),
          reporterAlias: String(data.reporterAlias ?? 'Community Member'),
          confirmCount: Number(data.confirmCount ?? 1),
          createdAt: toIsoDate(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCommunityScamReport(
  user: User,
  input: {
    title: string;
    category: ScamReportCategory;
    indicator: string;
    description: string;
    riskLevel: RiskLevel;
  }
): Promise<CommunityScamReport> {
  const reportId = makeCleanId('rpt');
  const path = `scamReports/${reportId}`;

  // Privacy-first sanitization adhering strictly to blueprint maxLength
  const title = redactSensitiveInfo(input.title.trim()).redactedText.slice(0, 120);
  const indicator = redactSensitiveInfo(input.indicator.trim()).redactedText.slice(0, 280);
  const description = redactSensitiveInfo(input.description.trim()).redactedText.slice(0, 600);
  const reporterAlias = (user.displayName || 'Community Member').trim().slice(0, 60);

  try {
    await setDoc(doc(db, 'scamReports', reportId), {
      title,
      category: input.category,
      indicator,
      description,
      riskLevel: input.riskLevel,
      status: 'pending_review',
      visibility: 'public',
      reporterId: user.uid,
      reporterAlias,
      confirmCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: reportId,
      title,
      category: input.category,
      indicator,
      description,
      riskLevel: input.riskLevel,
      status: 'pending_review',
      visibility: 'public',
      reporterId: user.uid,
      reporterAlias,
      confirmCount: 1,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function confirmCommunityScamSighting(user: User, reportId: string): Promise<void> {
  const path = `scamReports/${reportId}/confirmations/${user.uid}`;
  try {
    const confirmRef = doc(db, 'scamReports', reportId, 'confirmations', user.uid);
    const existingSnap = await getDoc(confirmRef);
    if (existingSnap.exists()) {
      throw new Error('You have already confirmed this scam sighting.');
    }

    const reportRef = doc(db, 'scamReports', reportId);
    const batch = writeBatch(db);
    batch.set(confirmRef, {
      userId: user.uid,
      reportId,
      createdAt: serverTimestamp(),
    });
    batch.update(reportRef, {
      confirmCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('already confirmed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function moderateCommunityScamReport(
  reportId: string,
  status: ScamReportStatus,
  riskLevel: RiskLevel
): Promise<void> {
  const path = `scamReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'scamReports', reportId), {
      status,
      riskLevel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
