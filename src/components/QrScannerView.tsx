import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { Camera, CameraOff, QrCode, ShieldCheck, Upload } from 'lucide-react';
import type { AnalysisReport, SupportedLanguage } from '../types/cyberkavach';
import { SAMPLE_QR_PAYLOADS, type UiCopy } from '../data/translations';
import { analyzeDigitalContent } from '../services/cyberkavachService';
import { RiskReportPanel } from './RiskReportPanel';

interface QrScannerViewProps {
  language: SupportedLanguage;
  copy: UiCopy;
  onScanCompleted: (report: AnalysisReport, rawInput: string) => void;
  onPrefillCommunityReport: (prefill: {
    title: string;
    category: 'QR / UPI Fraud';
    indicator: string;
    description: string;
    riskLevel: AnalysisReport['riskLevel'];
  }) => void;
}

const QR_GUIDE_IMAGE = '/src/assets/images/qr_safety_guide_1796981811654.jpg';

export const QrScannerView: React.FC<QrScannerViewProps> = ({
  language,
  copy,
  onScanCompleted,
  onPrefillCommunityReport,
}) => {
  const [decodedPayload, setDecodedPayload] = useState('');
  const [manualPayload, setManualPayload] = useState('');
  const [qrPreviewDataUrl, setQrPreviewDataUrl] = useState<string | null>(null);
  const [decodeStatus, setDecodeStatus] = useState<string | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [guideImgFailed, setGuideImgFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const inspectDecodedPayload = async (payload: string) => {
    const trimmed = payload.trim();
    if (trimmed.length < 3) {
      setDecodeError('Enter or scan a valid QR destination before analyzing.');
      return;
    }
    setDecodeError(null);
    setDecodedPayload(trimmed);
    setManualPayload(trimmed);
    setIsAnalyzing(true);
    try {
      const result = await analyzeDigitalContent({
        scanType: 'qr',
        content: trimmed,
        language,
        redactPii: false,
      });
      setReport(result);
      onScanCompleted(result, trimmed);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const decodeImageDataUrl = (dataUrl: string, sourceLabel: string) => {
    setDecodeError(null);
    setQrPreviewDataUrl(dataUrl);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setDecodeError('Unable to initialize image decoder.');
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qrResult = jsQR(imageData.data, imageData.width, imageData.height);
      if (!qrResult || !qrResult.data) {
        setDecodeError('No readable QR code was detected in that image. Try a clearer photo or paste the payload below.');
        setDecodeStatus(null);
        return;
      }
      setDecodeStatus(`Decoded from ${sourceLabel} without opening destination.`);
      void inspectDecodedPayload(qrResult.data);
    };
    img.onerror = () => {
      setDecodeError('Could not load the selected image file.');
    };
    img.src = dataUrl;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        decodeImageDataUrl(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSampleQr = async (sample: (typeof SAMPLE_QR_PAYLOADS)[number]) => {
    stopCamera();
    setDecodeError(null);
    try {
      const dataUrl = await QRCode.toDataURL(sample.payload, {
        width: 280,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      decodeImageDataUrl(dataUrl, sample.label);
    } catch {
      setDecodeError('Could not render sample QR code.');
    }
  };

  const startCamera = async () => {
    setDecodeError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setDecodeError('Camera access is not available in this browser. Upload a QR image or try a sample QR instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      const scanCanvas = document.createElement('canvas');
      scanTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) return;
        scanCanvas.width = video.videoWidth;
        scanCanvas.height = video.videoHeight;
        const ctx = scanCanvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, scanCanvas.width, scanCanvas.height);
        const frame = ctx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
        const found = jsQR(frame.data, frame.width, frame.height);
        if (found?.data) {
          setQrPreviewDataUrl(scanCanvas.toDataURL('image/png'));
          setDecodeStatus('Decoded live from camera without opening destination.');
          stopCamera();
          void inspectDecodedPayload(found.data);
        }
      }, 350);
    } catch {
      setDecodeError('Camera permission was denied or no camera was found. You can upload a QR screenshot or test a sample QR code.');
      stopCamera();
    }
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{copy.navQr}</h1>
        <p className="text-sm text-slate-600">
          Decode QR codes safely inside CYBERKAVACH before opening any link or payment app. Catch fake UPI refund traps and tampered stickers.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: QR Input, Upload, Camera & Sample Generator */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload QR code image"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Upload QR Image
            </button>
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {cameraActive ? (
                <>
                  <CameraOff className="w-4 h-4 text-red-600" aria-hidden="true" />
                  Stop Camera
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4 text-slate-600" aria-hidden="true" />
                  Scan with Camera
                </>
              )}
            </button>
          </div>

          {/* Live Camera Viewport */}
          {cameraActive && (
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-900 relative max-w-md">
              <video ref={videoRef} playsInline muted className="w-full h-64 object-cover" />
              <div className="p-2.5 bg-slate-900 text-xs text-slate-200 text-center">
                Point your camera at a QR code — destination will be inspected without opening
              </div>
            </div>
          )}

          {/* Realistic Scannable Sample QR Codes */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-medium text-slate-500 block">
              Or generate &amp; decode a realistic test QR code:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SAMPLE_QR_PAYLOADS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => void handleLoadSampleQr(sample)}
                  className="text-left p-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors space-y-1"
                >
                  <div className="text-xs font-semibold text-slate-900">{sample.label}</div>
                  <div className="text-xs text-slate-600 leading-snug">{sample.caption}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Decoded Bitmap + Raw Destination Preview */}
          {(qrPreviewDataUrl || decodedPayload) && (
            <div
              data-testid="qr-decoded-preview"
              className="flex flex-col sm:flex-row items-start gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg"
            >
              {qrPreviewDataUrl && (
                <img
                  src={qrPreviewDataUrl}
                  alt="Scanned QR code bitmap preview"
                  referrerPolicy="no-referrer"
                  className="w-28 h-28 object-contain bg-white border border-slate-200 rounded-md p-1.5 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">
                  Safely Decoded QR Destination (Not Opened)
                </div>
                {decodeStatus && <p className="text-xs text-emerald-700">{decodeStatus}</p>}
                <div className="p-2.5 bg-white border border-slate-200 rounded font-mono text-xs text-slate-800 break-all">
                  {decodedPayload}
                </div>
              </div>
            </div>
          )}

          {/* Manual QR Payload Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void inspectDecodedPayload(manualPayload);
            }}
            className="pt-2 border-t border-slate-100 space-y-2"
          >
            <label htmlFor="manual-qr-payload" className="text-xs font-medium text-slate-700 block">
              Or paste a raw decoded QR string (e.g., upi://pay?pa=... or URL):
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="manual-qr-payload"
                type="text"
                value={manualPayload}
                onChange={(e) => setManualPayload(e.target.value)}
                placeholder="upi://pay?pa=merchant@bank&pn=Shop&am=500"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                Inspect Payload
              </button>
            </div>
          </form>

          {decodeError && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {decodeError}
            </p>
          )}
        </section>

        {/* Right: Golden Rule of QR Safety Editorial Card */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="aspect-[4/3] bg-slate-100">
            {!guideImgFailed ? (
              <img
                src={QR_GUIDE_IMAGE}
                alt="Person scanning a cafe tabletop QR payment standee"
                referrerPolicy="no-referrer"
                onError={() => setGuideImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-500">
                <QrCode className="w-12 h-12" aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Golden Rule of QR Payments</span>
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Never scan a QR code to receive money
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Scanning a payment QR code and entering your UPI PIN always sends money <strong>out</strong> of your bank account. Scammers posing as marketplace buyers or refund agents send debit QR codes disguised as cashback links.
            </p>
          </div>
        </aside>
      </div>

      {isAnalyzing && (
        <div
          aria-live="polite"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse"
        >
          <div className="h-5 w-48 bg-slate-200 rounded" />
          <div className="h-4 w-full max-w-xl bg-slate-100 rounded" />
        </div>
      )}

      {!isAnalyzing && report && (
        <RiskReportPanel
          report={report}
          copy={copy}
          onRetryAi={() => void inspectDecodedPayload(decodedPayload)}
          onReportToCommunity={() =>
            onPrefillCommunityReport({
              title: `${report.scamType}: ${report.qrHeuristic?.upiDetails?.payeeVpa || 'Fraudulent QR'}`.slice(0, 115),
              category: 'QR / UPI Fraud',
              indicator: decodedPayload.slice(0, 260),
              description: report.summary.slice(0, 550),
              riskLevel: report.riskLevel,
            })
          }
        />
      )}
    </div>
  );
};
