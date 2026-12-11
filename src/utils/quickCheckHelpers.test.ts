import test from 'node:test';
import assert from 'node:assert/strict';
import { detectQuickCheckTarget, filterScanHistory } from './quickCheckHelpers';
import type { ScanHistoryItem } from '../types/cyberkavach';

test('detectQuickCheckTarget routes URLs, UPI QR payloads, and SMS messages accurately', () => {
  const empty = detectQuickCheckTarget('   ');
  assert.equal(empty.valid, false);
  assert.ok(empty.error);

  const upi = detectQuickCheckTarget('upi://pay?pa=refund.desk@okaxis&pn=Refund&am=5000');
  assert.equal(upi.valid, true);
  assert.equal(upi.channel, 'qr');

  const vpa = detectQuickCheckTarget('scammer.kyc@ybl');
  assert.equal(vpa.valid, true);
  assert.equal(vpa.channel, 'qr');

  const fullUrl = detectQuickCheckTarget('http://sbi-kyc-update.xyz/login');
  assert.equal(fullUrl.valid, true);
  assert.equal(fullUrl.channel, 'url');

  const bareDomain = detectQuickCheckTarget('www.bank-verify-alert.top/pan');
  assert.equal(bareDomain.valid, true);
  assert.equal(bareDomain.channel, 'url');

  const sms = detectQuickCheckTarget('URGENT: Your account is suspended. Click http://fake.xyz and share OTP 123456.');
  assert.equal(sms.valid, true);
  assert.equal(sms.channel, 'message');
});

test('filterScanHistory filters by channel and keyword case-insensitively', () => {
  const items: ScanHistoryItem[] = [
    {
      id: '1',
      scanType: 'url',
      previewSnippet: 'http://fake-sbi-kyc.xyz',
      riskScore: 88,
      riskLevel: 'Critical',
      scamType: 'Brand Impersonation Phishing',
      language: 'en',
      createdAt: '2026-12-11T10:00:00Z',
      source: 'local',
    },
    {
      id: '2',
      scanType: 'message',
      previewSnippet: 'Urgent electricity disconnection notice',
      riskScore: 76,
      riskLevel: 'High',
      scamType: 'Utility Bill Threat',
      language: 'en',
      createdAt: '2026-12-11T10:05:00Z',
      source: 'local',
    },
    {
      id: '3',
      scanType: 'qr',
      previewSnippet: 'upi://pay?pa=merchant@icici',
      riskScore: 10,
      riskLevel: 'Safe',
      scamType: 'Verified Merchant Payment',
      language: 'en',
      createdAt: '2026-12-11T10:10:00Z',
      source: 'local',
    },
  ];

  assert.equal(filterScanHistory(items, 'all', '').length, 3);
  assert.equal(filterScanHistory(items, 'url', '').length, 1);
  assert.equal(filterScanHistory(items, 'all', 'electricity')[0]?.id, '2');
  assert.equal(filterScanHistory(items, 'qr', 'safe')[0]?.id, '3');
  assert.equal(filterScanHistory(items, 'message', 'sbi').length, 0);
});
