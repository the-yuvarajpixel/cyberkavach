import type { ScanHistoryItem, ScanType } from '../types/cyberkavach';

export interface QuickCheckDetection {
  valid: boolean;
  channel: ScanType;
  label: string;
  normalized: string;
  error?: string;
}

const UPI_SCHEME_PATTERN = /^(upi|paytmmp|phonepe|gpay):\/\//i;
const SINGLE_UPI_VPA_PATTERN = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;
const URL_SCHEME_PATTERN = /^https?:\/\/\S+$/i;
const BARE_DOMAIN_PATTERN = /^(?:www\.)?[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s]*)?$/;

export function detectQuickCheckTarget(rawInput: string): QuickCheckDetection {
  const trimmed = rawInput.trim();
  if (trimmed.length < 4) {
    return {
      valid: false,
      channel: 'message',
      label: 'Scam Message',
      normalized: trimmed,
      error: 'Paste a suspicious link, UPI handle, or message (at least 4 characters).',
    };
  }

  if (UPI_SCHEME_PATTERN.test(trimmed) || SINGLE_UPI_VPA_PATTERN.test(trimmed)) {
    return {
      valid: true,
      channel: 'qr',
      label: 'QR / UPI Payload',
      normalized: trimmed,
    };
  }

  if (
    !trimmed.includes(' ') &&
    (URL_SCHEME_PATTERN.test(trimmed) || BARE_DOMAIN_PATTERN.test(trimmed))
  ) {
    return {
      valid: true,
      channel: 'url',
      label: 'Website Link',
      normalized: trimmed,
    };
  }

  return {
    valid: true,
    channel: 'message',
    label: 'Scam Message',
    normalized: trimmed,
  };
}

export function filterScanHistory(
  items: ScanHistoryItem[],
  channelFilter: 'all' | ScanType,
  searchQuery: string
): ScanHistoryItem[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (channelFilter !== 'all' && item.scanType !== channelFilter) {
      return false;
    }
    if (!q) return true;
    return (
      item.previewSnippet.toLowerCase().includes(q) ||
      item.scamType.toLowerCase().includes(q) ||
      item.riskLevel.toLowerCase().includes(q)
    );
  });
}
