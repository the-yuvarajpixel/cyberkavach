import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScanHistoryTextReport, getReportFilename } from './reportExport';
import type { ScanHistoryItem } from '../types/cyberkavach';

test('getReportFilename produces predictable YYYY-MM-DD .txt filename', () => {
  const fixedDate = new Date(2026, 11, 11); // Dec 11, 2026
  assert.equal(getReportFilename(fixedDate), 'cyberkavach-safety-report-2026-12-11.txt');
});

test('buildScanHistoryTextReport summarizes counts, average risk score, and redacted entries', () => {
  const history: ScanHistoryItem[] = [
    {
      id: 'scan-1',
      scanType: 'url',
      previewSnippet: 'http://sbi-kyc-verify-update.xyz/login',
      riskScore: 95,
      riskLevel: 'Critical',
      scamType: 'Fake KYC Phishing',
      language: 'en',
      createdAt: '2026-12-11T09:00:00.000Z',
      source: 'local',
    },
    {
      id: 'scan-2',
      scanType: 'message',
      previewSnippet: 'Your OTP is [REDACTED_OTP]',
      riskScore: 65,
      riskLevel: 'High',
      scamType: 'OTP Harvesting Scam',
      language: 'hi',
      createdAt: '2026-12-11T09:05:00.000Z',
      source: 'local',
    },
    {
      id: 'scan-3',
      scanType: 'qr',
      previewSnippet: 'upi://pay?pa=sharmacoffee@icici&mc=5814',
      riskScore: 10,
      riskLevel: 'Safe',
      scamType: 'Verified Merchant QR',
      language: 'en',
      createdAt: '2026-12-11T09:10:00.000Z',
      source: 'cloud',
    },
  ];

  const text = buildScanHistoryTextReport({
    scanHistory: history,
    totalRedactions: 4,
    generatedAt: new Date('2026-12-11T10:00:00.000Z'),
    accountLabel: 'Demo User',
  });

  assert.ok(text.includes('CYBERKAVACH — DIGITAL SAFETY & RISK SUMMARY REPORT'));
  assert.ok(text.includes('Total Checks Run             : 3'));
  assert.ok(text.includes('Average Cyber Risk Score     : 57/100'));
  assert.ok(text.includes('High & Critical Threats      : 2 (Critical: 1, High: 1)'));
  assert.ok(text.includes('Safe & Low Risk Checks       : 1'));
  assert.ok(text.includes('Personal Details Masked      : 4'));
  assert.ok(text.includes('01. [CRITICAL — 95/100] Fake KYC Phishing'));
  assert.ok(text.includes('02. [HIGH — 65/100] OTP Harvesting Scam'));
  assert.ok(text.includes('03. [SAFE — 10/100] Verified Merchant QR'));
  assert.ok(text.includes('[REDACTED_OTP]'));
});

test('buildScanHistoryTextReport handles empty history gracefully', () => {
  const text = buildScanHistoryTextReport({
    scanHistory: [],
    totalRedactions: 0,
    generatedAt: new Date('2026-12-11T10:00:00.000Z'),
  });

  assert.ok(text.includes('Total Checks Run             : 0'));
  assert.ok(text.includes('Average Cyber Risk Score     : 0/100'));
  assert.ok(text.includes('No inspections have been recorded yet.'));
});
