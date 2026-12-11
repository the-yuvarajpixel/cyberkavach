export type RiskLevel = 'Safe' | 'Low' | 'Medium' | 'High' | 'Critical';
export type ScanType = 'message' | 'url' | 'qr';

export interface ThreatSignal {
  id: string;
  title: string;
  detail: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  weight: number;
}

export interface UrlInspectionResult {
  originalInput: string;
  normalizedUrl: string;
  protocol: string;
  hostname: string;
  tld: string;
  path: string;
  isValidUrl: boolean;
  isTrustedDomain: boolean;
  riskScore: number;
  riskLevel: RiskLevel;
  signals: ThreatSignal[];
}

export interface MessageHeuristicResult {
  riskScore: number;
  riskLevel: RiskLevel;
  detectedCategory: string;
  signals: ThreatSignal[];
  extractedUrls: UrlInspectionResult[];
}

export interface UpiPaymentDetails {
  payeeVpa: string;
  payeeName: string;
  amount: string | null;
  currency: string;
  note: string;
  merchantCode: string | null;
  mode: string | null;
}

export interface QrInspectionResult {
  rawPayload: string;
  payloadType: 'upi_payment' | 'url' | 'tel_sms' | 'wifi' | 'plain_text';
  riskScore: number;
  riskLevel: RiskLevel;
  signals: ThreatSignal[];
  upiDetails?: UpiPaymentDetails;
  urlAnalysis?: UrlInspectionResult;
}

const TRUSTED_ROOT_DOMAINS = new Set([
  'google.com',
  'sbi.co.in',
  'onlinesbi.sbi',
  'hdfcbank.com',
  'icicibank.com',
  'axisbank.com',
  'npci.org.in',
  'uidai.gov.in',
  'incometax.gov.in',
  'rbi.org.in',
  'gov.in',
  'nic.in',
  'amazon.in',
  'amazon.com',
  'flipkart.com',
  'paytm.com',
  'phonepe.com',
  'paypal.com',
  'microsoft.com',
  'apple.com',
  'github.com',
  'wikipedia.org',
]);

const BRAND_TARGETS: Array<{ keyword: string; officialDomains: string[]; display: string }> = [
  { keyword: 'sbi', officialDomains: ['sbi.co.in', 'onlinesbi.sbi'], display: 'State Bank of India (SBI)' },
  { keyword: 'hdfc', officialDomains: ['hdfcbank.com'], display: 'HDFC Bank' },
  { keyword: 'icici', officialDomains: ['icicibank.com'], display: 'ICICI Bank' },
  { keyword: 'axis', officialDomains: ['axisbank.com'], display: 'Axis Bank' },
  { keyword: 'paytm', officialDomains: ['paytm.com'], display: 'Paytm' },
  { keyword: 'phonepe', officialDomains: ['phonepe.com'], display: 'PhonePe' },
  { keyword: 'gpay', officialDomains: ['google.com', 'pay.google.com'], display: 'Google Pay' },
  { keyword: 'npci', officialDomains: ['npci.org.in'], display: 'NPCI / UPI' },
  { keyword: 'uidai', officialDomains: ['uidai.gov.in'], display: 'UIDAI / Aadhaar' },
  { keyword: 'aadhaar', officialDomains: ['uidai.gov.in'], display: 'Aadhaar Portal' },
  { keyword: 'incometax', officialDomains: ['incometax.gov.in'], display: 'Income Tax Department' },
  { keyword: 'amazon', officialDomains: ['amazon.com', 'amazon.in'], display: 'Amazon' },
  { keyword: 'flipkart', officialDomains: ['flipkart.com'], display: 'Flipkart' },
  { keyword: 'paypal', officialDomains: ['paypal.com'], display: 'PayPal' },
  { keyword: 'fedex', officialDomains: ['fedex.com'], display: 'FedEx' },
  { keyword: 'dhl', officialDomains: ['dhl.com'], display: 'DHL' },
  { keyword: 'apple', officialDomains: ['apple.com'], display: 'Apple' },
  { keyword: 'microsoft', officialDomains: ['microsoft.com'], display: 'Microsoft' },
];

const HIGH_RISK_TLDS = new Set([
  'xyz', 'top', 'click', 'tk', 'ml', 'ga', 'cf', 'gq', 'buzz',
  'loan', 'work', 'support', 'club', 'icu', 'vip', 'shop', 'online', 'site', 'cc', 'pw',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'cutt.ly', 'is.gd',
  'shorturl.at', 'ow.ly', 'goo.gl', 'tiny.cc', 'rebrand.ly',
]);

const PHISHING_URL_KEYWORDS = [
  'kyc', 'verify', 'verification', 'update', 'suspended', 'blocked',
  'unlock', 'login', 'signin', 'secure-account', 'refund', 'claim',
  'reward', 'prize', 'cashback', 'wallet', 'bonus', 'banking', 'pan-link',
];

export function classifyRiskLevel(score: number): RiskLevel {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 80) return 'Critical';
  if (clamped >= 60) return 'High';
  if (clamped >= 35) return 'Medium';
  if (clamped >= 15) return 'Low';
  return 'Safe';
}

function getRootDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/^www\./, '');
  const parts = clean.split('.');
  if (parts.length <= 2) return clean;
  // Handle common two-part public suffixes (.co.in, .gov.in, .org.in, .co.uk)
  const lastTwo = parts.slice(-2).join('.');
  if (['co.in', 'gov.in', 'org.in', 'nic.in', 'ac.in', 'co.uk'].includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function analyzeUrlHeuristics(rawInput: string): UrlInspectionResult {
  const trimmed = rawInput.trim();
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      originalInput: rawInput,
      normalizedUrl: trimmed,
      protocol: 'invalid',
      hostname: '',
      tld: '',
      path: '',
      isValidUrl: false,
      isTrustedDomain: false,
      riskScore: 45,
      riskLevel: 'Medium',
      signals: [
        {
          id: 'malformed-url',
          title: 'Malformed or Obfuscated Link',
          detail: 'The entered address could not be parsed as a standard website URL. Scammers sometimes obfuscate links to bypass filters.',
          severity: 'medium',
          weight: 45,
        },
      ],
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const rootDomain = getRootDomain(hostname);
  const parts = hostname.split('.');
  const tld = parts.length > 1 ? parts[parts.length - 1] : '';
  const isTrustedDomain = TRUSTED_ROOT_DOMAINS.has(rootDomain);
  const signals: ThreatSignal[] = [];
  let score = 0;

  // 1. Insecure HTTP protocol
  if (parsed.protocol === 'http:') {
    score += 20;
    signals.push({
      id: 'insecure-http',
      title: 'Unencrypted Connection (HTTP)',
      detail: 'This link uses plain HTTP instead of HTTPS encryption. Legitimate banks and payment portals always use HTTPS.',
      severity: 'medium',
      weight: 20,
    });
  }

  // 2. Direct IPv4 address host
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    score += 40;
    signals.push({
      id: 'ip-address-host',
      title: 'Direct IP Address Hosting',
      detail: `The link points directly to an IP address (${hostname}) rather than a registered domain name—a strong indicator of temporary phishing infrastructure.`,
      severity: 'critical',
      weight: 40,
    });
  }

  // 3. Punycode / IDN Homograph attack
  if (hostname.includes('xn--')) {
    score += 40;
    signals.push({
      id: 'punycode-homograph',
      title: 'Lookalike Character Encoding (Punycode)',
      detail: 'The domain uses internationalized punycode encoding (xn--), often used to mimic trusted brand names with visually identical characters.',
      severity: 'critical',
      weight: 40,
    });
  }

  // 4. Credential '@' redirection trick
  if (parsed.username || trimmed.includes('@')) {
    score += 35;
    signals.push({
      id: 'at-symbol-obfuscation',
      title: 'Address Redirection Trick (@)',
      detail: 'The URL contains an "@" symbol, which browsers interpret as user credentials to disguise the real destination server.',
      severity: 'high',
      weight: 35,
    });
  }

  // 5. URL Shortener masking destination
  if (URL_SHORTENERS.has(rootDomain)) {
    score += 25;
    signals.push({
      id: 'url-shortener',
      title: 'Hidden Destination (URL Shortener)',
      detail: `Shortened links via ${rootDomain} conceal the actual destination website until clicked.`,
      severity: 'medium',
      weight: 25,
    });
  }

  // 6. High-risk TLD
  if (HIGH_RISK_TLDS.has(tld) && !isTrustedDomain) {
    score += 22;
    signals.push({
      id: 'suspicious-tld',
      title: `High-Abuse Top-Level Domain (.${tld})`,
      detail: `The ".${tld}" domain extension is frequently used for disposable scam pages and rarely used by official banks or government agencies.`,
      severity: 'high',
      weight: 22,
    });
  }

  // 7. Brand impersonation check
  const fullLower = `${hostname}${parsed.pathname}${parsed.search}`.toLowerCase();
  for (const brand of BRAND_TARGETS) {
    const matchedOfficial = brand.officialDomains.some(
      (official) => hostname === official || hostname.endsWith(`.${official}`)
    );
    if (!matchedOfficial && fullLower.includes(brand.keyword)) {
      score += 38;
      signals.push({
        id: `brand-impersonation-${brand.keyword}`,
        title: `Possible ${brand.display} Impersonation`,
        detail: `The link references "${brand.keyword}" but is hosted on "${rootDomain}" instead of the official domain (${brand.officialDomains.join(' or ')}).`,
        severity: 'critical',
        weight: 38,
      });
      break;
    }
  }

  // 8. Suspicious phishing keywords in hostname or path
  if (!isTrustedDomain) {
    const matchedKeywords = PHISHING_URL_KEYWORDS.filter((kw) => fullLower.includes(kw));
    if (matchedKeywords.length > 0) {
      const weight = Math.min(30, 12 + matchedKeywords.length * 6);
      score += weight;
      signals.push({
        id: 'phishing-keywords',
        title: 'Credential or Urgency Keywords in Link',
        detail: `Contains common phishing terms (${matchedKeywords.slice(0, 4).join(', ')}) designed to pressure quick logins or account updates.`,
        severity: matchedKeywords.length >= 2 ? 'high' : 'medium',
        weight,
      });
    }
  }

  // 9. Excessive subdomains or hyphens in domain
  if (parts.length >= 4 && !isTrustedDomain) {
    score += 14;
    signals.push({
      id: 'excessive-subdomains',
      title: 'Deeply Nested Subdomains',
      detail: `The hostname contains ${parts.length} nested segments, a technique used to push the true untrusted domain out of view on mobile screens.`,
      severity: 'medium',
      weight: 14,
    });
  }

  if (hostname.split('-').length >= 3 && !isTrustedDomain) {
    score += 12;
    signals.push({
      id: 'hyphenated-domain',
      title: 'Multiple Hyphens in Domain Name',
      detail: 'Legitimate institutions rarely register multi-hyphenated domains like "bank-kyc-verify-now".',
      severity: 'low',
      weight: 12,
    });
  }

  // Trusted domain baseline reassurance
  if (isTrustedDomain && signals.length === 0) {
    signals.push({
      id: 'trusted-domain',
      title: 'Recognized Official Domain',
      detail: `"${rootDomain}" matches a known legitimate institution domain with HTTPS encryption enabled.`,
      severity: 'info',
      weight: 0,
    });
  }

  const finalScore = Math.min(100, Math.max(0, score));
  return {
    originalInput: rawInput,
    normalizedUrl: parsed.href,
    protocol: parsed.protocol,
    hostname,
    tld,
    path: `${parsed.pathname}${parsed.search}`,
    isValidUrl: true,
    isTrustedDomain,
    riskScore: finalScore,
    riskLevel: classifyRiskLevel(finalScore),
    signals,
  };
}

export function extractUrlsFromText(text: string): string[] {
  const regex = /(?:https?:\/\/|www\.)[^\s<>"{}|\\^`[\]]+/gi;
  const matches = text.match(regex) ?? [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;:!?)]+$/, ''))));
}

export function analyzeMessageHeuristics(text: string): MessageHeuristicResult {
  const lower = text.toLowerCase();
  const signals: ThreatSignal[] = [];
  let score = 0;
  let detectedCategory = 'General Communication';

  // Extract and analyze any embedded URLs
  const rawUrls = extractUrlsFromText(text);
  const extractedUrls = rawUrls.map((u) => analyzeUrlHeuristics(u));

  const maxUrlScore = extractedUrls.reduce((acc, u) => Math.max(acc, u.riskScore), 0);
  if (maxUrlScore >= 35) {
    const added = Math.round(maxUrlScore * 0.55);
    score += added;
    detectedCategory = 'Phishing Link Scam';
    signals.push({
      id: 'embedded-risky-url',
      title: 'Suspicious Link Embedded in Message',
      detail: `Detected ${extractedUrls.length} link(s) with heuristic risk up to ${maxUrlScore}/100. Avoid tapping links inside unexpected messages.`,
      severity: maxUrlScore >= 60 ? 'critical' : 'high',
      weight: added,
    });
  } else if (extractedUrls.some((u) => u.protocol === 'http:')) {
    score += 20;
    signals.push({
      id: 'embedded-insecure-http',
      title: 'Unencrypted HTTP Link in Message',
      detail: 'Contains a plain HTTP link without HTTPS encryption. Legitimate account portals always use HTTPS.',
      severity: 'medium',
      weight: 20,
    });
  }

  // Urgency & Fear engineering
  const urgencyTerms = [
    'blocked', 'suspended', 'deactivated', 'frozen', 'immediately', 'within 24 hours',
    'today only', 'urgent', 'act now', 'final warning', 'last notice', 'electricity will be disconnected',
    'legal action', 'arrest warrant', 'customs seized', 'digital arrest', 'police case',
  ];
  const matchedUrgency = urgencyTerms.filter((t) => lower.includes(t));
  if (matchedUrgency.length > 0) {
    const weight = Math.min(32, 16 + matchedUrgency.length * 6);
    score += weight;
    if (detectedCategory === 'General Communication') {
      detectedCategory = 'Account Suspension / Extortion Scam';
    }
    signals.push({
      id: 'urgency-pressure',
      title: 'Artificial Urgency & Fear Tactics',
      detail: `Uses pressure phrases (${matchedUrgency.slice(0, 3).join(', ')}) to rush you into acting before verifying independently.`,
      severity: 'high',
      weight,
    });
  }

  // Sensitive credential / remote access harvesting
  const credentialTerms = [
    'otp', 'cvv', 'atm pin', 'upi pin', 'password', 'kyc', 'pan card', 'aadhaar',
    'anydesk', 'teamviewer', 'quicksupport', 'rustdesk', 'screen share', 'bank account number',
  ];
  const matchedCreds = credentialTerms.filter((t) => lower.includes(t));
  if (matchedCreds.length > 0) {
    const weight = Math.min(35, 18 + matchedCreds.length * 7);
    score += weight;
    if (lower.includes('kyc') || lower.includes('pan') || lower.includes('aadhaar')) {
      detectedCategory = 'Fake KYC / Banking Fraud';
    } else if (lower.includes('anydesk') || lower.includes('teamviewer') || lower.includes('quicksupport')) {
      detectedCategory = 'Remote Access Tech Support Scam';
    } else {
      detectedCategory = 'Credential & OTP Harvesting';
    }
    signals.push({
      id: 'credential-request',
      title: 'Requests Sensitive Credentials or Remote Control',
      detail: `Mentions restricted data or tools (${matchedCreds.slice(0, 3).join(', ')}). Genuine banks and support agents never ask for OTPs, PINs, or screen-sharing apps.`,
      severity: 'critical',
      weight,
    });
  }

  // Reward / Lottery / Job / Cashback lures
  const lureTerms = [
    'lottery', 'congratulations you won', 'won rs', 'won ₹', 'claim your prize', 'prize',
    'reward', 'free gift', 'cashback', 'receive money', 'refund approved', 'part-time job',
    'earn daily', 'work from home', 'guaranteed return', 'double your money',
  ];
  const matchedLures = lureTerms.filter((t) => lower.includes(t));
  if (matchedLures.length > 0) {
    const weight = Math.min(30, 16 + matchedLures.length * 6);
    score += weight;
    if (detectedCategory === 'General Communication') {
      detectedCategory = lower.includes('job') || lower.includes('earn daily')
        ? 'Fake Job / Task Scam'
        : 'Lottery / Cashback Lure';
    }
    signals.push({
      id: 'financial-lure',
      title: 'Unsolicited Reward or Easy-Income Lure',
      detail: `Offers unexpected money, prizes, or unusually high daily earnings (${matchedLures.slice(0, 3).join(', ')}).`,
      severity: 'high',
      weight,
    });
  }

  // Call-back number pressure
  if (/(?:call|contact|whatsapp)\s*(?:immediately|now|us\s+at|on)?\s*(?:\+?\d[\d\s-]{8,})/i.test(text)) {
    score += 14;
    signals.push({
      id: 'unverified-callback',
      title: 'Directs You to Call an Unverified Number',
      detail: 'Scammers include personal mobile numbers pretending to be customer care. Always dial the official number printed on the back of your card or official website.',
      severity: 'medium',
      weight: 14,
    });
  }

  const finalScore = Math.min(100, Math.max(0, score));
  return {
    riskScore: finalScore,
    riskLevel: classifyRiskLevel(finalScore),
    detectedCategory: finalScore < 20 ? 'Likely Legitimate Message' : detectedCategory,
    signals,
    extractedUrls,
  };
}

export function analyzeQrPayload(rawPayload: string): QrInspectionResult {
  const trimmed = rawPayload.trim();
  const lower = trimmed.toLowerCase();

  // 1. UPI Payment URI
  if (lower.startsWith('upi://pay')) {
    const signals: ThreatSignal[] = [];
    let score = 15; // Payment QR always merits payee verification

    let params: URLSearchParams;
    try {
      const normalized = trimmed.replace(/^upi:\/\/pay/i, 'https://upi.local/pay');
      params = new URL(normalized).searchParams;
    } catch {
      params = new URLSearchParams(trimmed.split('?')[1] ?? '');
    }

    const payeeVpa = params.get('pa') ?? 'Unknown VPA';
    const payeeName = params.get('pn') ?? 'Unspecified Payee';
    const amount = params.get('am');
    const currency = params.get('cu') ?? 'INR';
    const note = params.get('tn') ?? '';
    const merchantCode = params.get('mc');
    const mode = params.get('mode');

    const combinedText = `${payeeVpa} ${payeeName} ${note}`.toLowerCase();
    const numericAmount = amount ? Number.parseFloat(amount) : 0;

    // Critical UPI Scam Pattern: "Refund / Cashback / Prize" QR code
    const refundLureKeywords = ['refund', 'cashback', 'prize', 'reward', 'lottery', 'claim', 'credit', 'receive', 'kyc'];
    const matchedRefundTerms = refundLureKeywords.filter((k) => combinedText.includes(k));
    if (matchedRefundTerms.length > 0) {
      score += 65;
      signals.push({
        id: 'upi-refund-scam',
        title: 'Classic UPI "Receive Money" QR Fraud',
        detail: `This QR code initiates an OUTGOING payment (upi://pay) while mentioning "${matchedRefundTerms.join(', ')}". Entering your UPI PIN will DEDUCT money from your account—you never need to scan a QR code or enter a PIN to receive money.`,
        severity: 'critical',
        weight: 65,
      });
    }

    // Preset locked amount check
    if (!Number.isNaN(numericAmount) && numericAmount > 0) {
      const weight = numericAmount >= 5000 ? 22 : 12;
      score += weight;
      signals.push({
        id: 'upi-preset-amount',
        title: `Pre-Filled Debit Amount (${currency} ${numericAmount.toLocaleString('en-IN')})`,
        detail: `The QR code automatically requests ${currency} ${numericAmount.toLocaleString('en-IN')} to be paid to "${payeeName}". Verify this amount matches what you intend to pay.`,
        severity: numericAmount >= 5000 ? 'high' : 'medium',
        weight,
      });
    }

    // Unverified personal VPA pretending to be official support/bank
    if (/(support|helpdesk|customercare|refund|kyc|sbi|hdfc|paytmcare|officer)/i.test(payeeVpa) && !merchantCode) {
      score += 30;
      signals.push({
        id: 'upi-impersonation-vpa',
        title: 'Suspicious Impersonation VPA Handle',
        detail: `The payment address "${payeeVpa}" uses institutional or support wording without a verified merchant category code.`,
        severity: 'critical',
        weight: 30,
      });
    }

    // Legitimate merchant check
    if (merchantCode && matchedRefundTerms.length === 0 && !/(support|helpdesk|refund|kyc)/i.test(payeeVpa)) {
      score = Math.min(score, 12);
      signals.push({
        id: 'upi-merchant-code',
        title: 'Registered Merchant Code Present',
        detail: `Includes Merchant Category Code (${merchantCode}) for "${payeeName}". Still confirm the payee name shown in your payment app matches the shop sign.`,
        severity: 'info',
        weight: 0,
      });
    }

    const finalScore = Math.min(100, Math.max(0, score));
    return {
      rawPayload: trimmed,
      payloadType: 'upi_payment',
      riskScore: finalScore,
      riskLevel: classifyRiskLevel(finalScore),
      signals,
      upiDetails: {
        payeeVpa,
        payeeName,
        amount,
        currency,
        note,
        merchantCode,
        mode,
      },
    };
  }

  // 2. Website URL QR
  if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) {
    const urlAnalysis = analyzeUrlHeuristics(trimmed);
    return {
      rawPayload: trimmed,
      payloadType: 'url',
      riskScore: urlAnalysis.riskScore,
      riskLevel: urlAnalysis.riskLevel,
      signals: urlAnalysis.signals,
      urlAnalysis,
    };
  }

  // 3. Phone / SMS trigger QR
  if (/^(tel:|smsto:|sms:)/i.test(trimmed)) {
    return {
      rawPayload: trimmed,
      payloadType: 'tel_sms',
      riskScore: 42,
      riskLevel: 'Medium',
      signals: [
        {
          id: 'qr-tel-sms',
          title: 'Triggers Automated Call or SMS',
          detail: 'This QR code tries to launch your dialer or pre-fill an SMS. Do not send verification SMS messages from unknown QR codes.',
          severity: 'medium',
          weight: 42,
        },
      ],
    };
  }

  // 4. Wi-Fi Auto-connect QR
  if (/^wifi:/i.test(trimmed)) {
    return {
      rawPayload: trimmed,
      payloadType: 'wifi',
      riskScore: 28,
      riskLevel: 'Low',
      signals: [
        {
          id: 'qr-wifi',
          title: 'Wi-Fi Network Configuration',
          detail: 'Connects your device to a Wi-Fi network. Avoid banking or entering passwords on unverified public Wi-Fi hotspots.',
          severity: 'low',
          weight: 28,
        },
      ],
    };
  }

  // 5. Plain text QR
  const msgCheck = analyzeMessageHeuristics(trimmed);
  return {
    rawPayload: trimmed,
    payloadType: 'plain_text',
    riskScore: msgCheck.riskScore,
    riskLevel: msgCheck.riskLevel,
    signals:
      msgCheck.signals.length > 0
        ? msgCheck.signals
        : [
            {
              id: 'qr-plain-text',
              title: 'Plain Text Content',
              detail: 'This QR code contains plain text without an active web link or payment command.',
              severity: 'info',
              weight: 0,
            },
          ],
  };
}

/**
 * Deterministic risk fusion: combines rule-based heuristic risk with AI risk score
 * while enforcing a safety floor when high-confidence structural red flags exist.
 */
export function mergeAiAndHeuristicScores(heuristicScore: number, aiScore: number): number {
  const h = Math.max(0, Math.min(100, heuristicScore));
  const a = Math.max(0, Math.min(100, aiScore));
  const blended = Math.round(h * 0.4 + a * 0.6);
  // Safety floor: never let a critical structural threat (>= 75) be downgraded below High (65)
  if (h >= 75) {
    return Math.max(blended, Math.round(h * 0.85));
  }
  return Math.max(0, Math.min(100, blended));
}

export interface OfflineHeuristicReportData {
  riskScore: number;
  heuristicScore: number;
  riskLevel: RiskLevel;
  scamType: string;
  verdictHeadline: string;
  summary: string;
  confidence: 'High' | 'Medium' | 'Low';
  redFlags: Array<{
    title: string;
    explanation: string;
    severity: ThreatSignal['severity'];
  }>;
  recommendedActions: string[];
  heuristicSignals: ThreatSignal[];
  urlHeuristic?: UrlInspectionResult;
  msgHeuristic?: MessageHeuristicResult;
  qrHeuristic?: QrInspectionResult;
}

/**
 * Pure, zero-transmission browser-local heuristic evaluation for Offline / Local-Only mode.
 */
export function buildOfflineHeuristicReport(
  scanType: ScanType,
  content: string
): OfflineHeuristicReportData {
  const trimmed = content.trim();
  const urlHeuristic = scanType === 'url' ? analyzeUrlHeuristics(trimmed) : undefined;
  const msgHeuristic = scanType === 'message' ? analyzeMessageHeuristics(trimmed) : undefined;
  const qrHeuristic = scanType === 'qr' ? analyzeQrPayload(trimmed) : undefined;
  const score = urlHeuristic?.riskScore ?? msgHeuristic?.riskScore ?? qrHeuristic?.riskScore ?? 0;
  const signals = urlHeuristic?.signals ?? msgHeuristic?.signals ?? qrHeuristic?.signals ?? [];
  const riskLevel = classifyRiskLevel(score);

  return {
    riskScore: score,
    heuristicScore: score,
    riskLevel,
    scamType:
      msgHeuristic?.detectedCategory ??
      (score >= 60
        ? 'High-Risk Threat Pattern'
        : score >= 35
          ? 'Suspicious Pattern'
          : 'Few Local Indicators'),
    verdictHeadline:
      score >= 60
        ? 'High-Risk Indicators Detected — Do Not Proceed'
        : score >= 35
          ? 'Elevated Warning Signals — Verify Independently'
          : 'Few Rule-Based Indicators Found',
    summary:
      'Analyzed entirely on your device using deterministic rules with zero network or AI transmission. A low score does not establish safety.',
    confidence: signals.length >= 2 ? 'Medium' : 'Low',
    redFlags: signals.map((s) => ({
      title: s.title,
      explanation: s.detail,
      severity: s.severity,
    })),
    recommendedActions:
      score >= 35
        ? [
            'Do not share OTPs, PINs, passwords, or card details.',
            'Verify the request through an independently obtained official phone number or app.',
            'Do not open links or scan payment QR codes sent by unverified contacts.',
          ]
        : [
            'A low local indicator score does not guarantee safety—always verify unexpected requests independently.',
            'Never enter your UPI PIN or share an OTP to receive money, refunds, or prizes.',
          ],
    heuristicSignals: signals,
    urlHeuristic,
    msgHeuristic,
    qrHeuristic,
  };
}

