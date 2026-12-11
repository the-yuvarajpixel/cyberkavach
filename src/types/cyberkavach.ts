import type {
  MessageHeuristicResult,
  QrInspectionResult,
  RiskLevel,
  ScanType,
  ThreatSignal,
  UrlInspectionResult,
} from '../utils/threatEngine';
import type { RedactionResult } from '../utils/privacy';

export type SupportedLanguage = 'en' | 'hi' | 'ta' | 'te' | 'bn' | 'mr';

export type ActiveModule = 'overview' | 'message' | 'url' | 'qr' | 'community';

export interface AiRedFlag {
  title: string;
  explanation: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical' | string;
}

export interface AnalysisReport {
  scanType: ScanType;
  language: SupportedLanguage;
  riskScore: number;
  heuristicScore: number;
  aiRiskScore?: number;
  riskLevel: RiskLevel;
  scamType: string;
  verdictHeadline: string;
  summary: string;
  confidence: 'High' | 'Medium' | 'Low';
  redFlags: AiRedFlag[];
  recommendedActions: string[];
  heuristicSignals: ThreatSignal[];
  urlHeuristic?: UrlInspectionResult;
  msgHeuristic?: MessageHeuristicResult;
  qrHeuristic?: QrInspectionResult;
  redaction: RedactionResult;
  analyzedAt: string;
  aiNotice?: string;
  analysisMode?: 'ai_hybrid' | 'local_only';
}

export interface ScanHistoryItem {
  id: string;
  scanType: ScanType;
  previewSnippet: string;
  riskScore: number;
  riskLevel: RiskLevel;
  scamType: string;
  language: SupportedLanguage;
  createdAt: string;
  source: 'local' | 'cloud';
}

export type ScamReportCategory =
  | 'Phishing URL'
  | 'Scam SMS / Email'
  | 'QR / UPI Fraud'
  | 'Impersonation Call'
  | 'Fake Job / Investment';

export type ScamReportStatus = 'pending_review' | 'verified_threat' | 'dismissed';

export interface CommunityScamReport {
  id: string;
  title: string;
  category: ScamReportCategory;
  indicator: string;
  description: string;
  riskLevel: RiskLevel;
  status: ScamReportStatus;
  visibility: 'public';
  reporterId: string;
  reporterAlias: string;
  confirmCount: number;
  createdAt: string;
  isSeeded?: boolean;
}
