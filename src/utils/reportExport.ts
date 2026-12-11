import type { ScanHistoryItem } from '../types/cyberkavach';

export interface ExportReportParams {
  scanHistory: ScanHistoryItem[];
  totalRedactions: number;
  generatedAt?: Date;
  accountLabel?: string;
}

function formatChannelLabel(scanType: ScanHistoryItem['scanType']): string {
  if (scanType === 'message') return 'Scam Message';
  if (scanType === 'url') return 'Phishing URL';
  return 'QR Code';
}

export function getReportFilename(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `cyberkavach-safety-report-${yyyy}-${mm}-${dd}.txt`;
}

export function buildScanHistoryTextReport({
  scanHistory,
  totalRedactions,
  generatedAt = new Date(),
  accountLabel = 'Local Session',
}: ExportReportParams): string {
  const totalScans = scanHistory.length;
  const criticalCount = scanHistory.filter((s) => s.riskLevel === 'Critical').length;
  const highCount = scanHistory.filter((s) => s.riskLevel === 'High').length;
  const mediumCount = scanHistory.filter((s) => s.riskLevel === 'Medium').length;
  const lowOrSafeCount = scanHistory.filter(
    (s) => s.riskLevel === 'Low' || s.riskLevel === 'Safe'
  ).length;
  const highOrCriticalTotal = criticalCount + highCount;

  const averageScore =
    totalScans > 0
      ? Math.round(
          scanHistory.reduce((sum, item) => sum + item.riskScore, 0) / totalScans
        )
      : 0;

  const messageCount = scanHistory.filter((s) => s.scanType === 'message').length;
  const urlCount = scanHistory.filter((s) => s.scanType === 'url').length;
  const qrCount = scanHistory.filter((s) => s.scanType === 'qr').length;

  const divider = '====================================================================';
  const subDivider = '--------------------------------------------------------------------';

  const lines: string[] = [
    divider,
    'CYBERKAVACH — DIGITAL SAFETY & RISK SUMMARY REPORT',
    'Detect. Defend. Stay Secure.',
    divider,
    `Generated On   : ${generatedAt.toISOString()}`,
    `Profile Scope  : ${accountLabel}`,
    '',
    '1. RISK SUMMARY',
    subDivider,
    `Total Checks Run             : ${totalScans}`,
    `Average Cyber Risk Score     : ${averageScore}/100`,
    `High & Critical Threats      : ${highOrCriticalTotal} (Critical: ${criticalCount}, High: ${highCount})`,
    `Medium Risk Advisories       : ${mediumCount}`,
    `Safe & Low Risk Checks       : ${lowOrSafeCount}`,
    `Personal Details Masked      : ${totalRedactions} (OTPs, phones, cards, IDs)`,
    '',
    'Breakdown by Channel:',
    `  - Scam Messages            : ${messageCount}`,
    `  - Phishing URLs            : ${urlCount}`,
    `  - QR Code Safety           : ${qrCount}`,
    '',
    '2. PRIVACY-REDACTED SCAN HISTORY',
    subDivider,
  ];

  if (totalScans === 0) {
    lines.push('No inspections have been recorded yet.');
  } else {
    scanHistory.forEach((item, index) => {
      const idx = String(index + 1).padStart(2, '0');
      lines.push(
        `${idx}. [${item.riskLevel.toUpperCase()} — ${item.riskScore}/100] ${item.scamType}`
      );
      lines.push(
        `    Channel   : ${formatChannelLabel(item.scanType)} | Language: ${item.language.toUpperCase()} | Date: ${item.createdAt}`
      );
      lines.push(`    Snippet   : ${item.previewSnippet}`);
      if (index < totalScans - 1) {
        lines.push('');
      }
    });
  }

  lines.push(
    '',
    subDivider,
    'SAFETY REMINDER',
    '- Never share OTPs, ATM/UPI PINs, or CVV codes with anyone.',
    '- Scanning a QR code sends money out; you never need a QR code or PIN to receive a refund.',
    '- All personal numbers in this report are automatically masked by CYBERKAVACH Privacy Shield.',
    divider
  );

  return lines.join('\n');
}

export function downloadTextReport(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
