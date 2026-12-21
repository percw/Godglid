import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { X, Printer, Camera, QrCode, Upload, Search, CheckCircle2 } from 'lucide-react';
import { Ski } from '../types';
import { useI18n } from '../src/lib/i18n';

export function encodeSkiQrPayload(skiId: string): string {
  return `GODGLID:SKI:${skiId}`;
}

export function decodeSkiQrPayload(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.toUpperCase().startsWith('GODGLID:SKI:')) {
    return trimmed.slice('GODGLID:SKI:'.length).trim();
  }
  return trimmed;
}

interface QrStickerModalProps {
  skis: Ski[];
  teamName?: string;
  onClose: () => void;
}

export const QrStickerModal: React.FC<QrStickerModalProps> = ({ skis, teamName, onClose }) => {
  const { lang, tx, term } = useI18n();
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      skis.map(async (s) => {
        const url = await QRCode.toDataURL(encodeSkiQrPayload(s.id), {
          width: 180,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#0E1726', light: '#FFFFFF' },
        });
        return [s.id, url] as const;
      })
    ).then((pairs) => {
      if (!cancelled) {
        const map: Record<string, string> = {};
        pairs.forEach(([id, url]) => {
          map[id] = url;
        });
        setQrMap(map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [skis]);

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print sticky top-0 z-10 px-6 py-4 bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <QrCode size={18} className="text-[#0066FF] dark:text-[#00D2FF]" />
            <div>
              <h2 className="font-display font-extrabold text-lg">
                {lang === 'no' ? `QR-skilapper (${skis.length} par)` : `Printable QR Ski Stickers (${skis.length} pairs)`}
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                {lang === 'no'
                  ? 'Skriv ut på vannfaste klistrelapper og fest foran bindingen for 0,5-sekunders skanning.'
                  : 'Print on waterproof adhesive labels and place ahead of the binding for instant scan lookup.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={14} /> {lang === 'no' ? 'Skriv ut lapper' : 'Print Stickers'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 w-9 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="p-6 bg-white text-[#0E1726]">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {skis.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border-2 border-[#0E1726] bg-white flex items-center gap-3 break-inside-avoid"
              >
                <div className="w-20 h-20 shrink-0 flex items-center justify-center bg-white">
                  {qrMap[s.id] ? (
                    <img
                      src={qrMap[s.id]}
                      alt={tx(`QR-kode for ski ${s.id}`, `QR for ski ${s.id}`)}
                      className="w-20 h-20 object-contain"
                    />
                  ) : (
                    <div className="w-20 h-20 bg-slate-100 rounded" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[9px] font-mono uppercase tracking-wider text-slate-500 truncate">
                    {teamName || 'GODGLID'}
                  </div>
                  <div className="font-mono text-lg font-black leading-none">#{s.id}</div>
                  {s.nickname && (
                    <div className="text-xs font-bold truncate">{s.nickname}</div>
                  )}
                  <div className="text-[10px] font-mono text-slate-700 truncate">
                    {s.brand} · {s.grind || tx('ukjent slip', 'unknown grind')}
                  </div>
                  <div className="text-[9px] font-mono text-slate-500">
                    {term(s.technique)} · {term(s.construction)}
                    {s.fa ? ` · FA ${s.fa}` : ''}
                    {s.hr ? ` · HR ${s.hr}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface QrScannerModalProps {
  skis: Ski[];
  onDetectedSkiId: (skiId: string) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  skis,
  onDetectedSkiId,
  onClose,
}) => {
  const { lang, tx } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [manualId, setManualId] = useState('');
  const [decodedBanner, setDecodedBanner] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let rafId = 0;
    let active = true;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          lang === 'no'
            ? 'Kamera ikke støttet i denne nettleseren. Bruk bildeopplasting eller hurtigsøk under.'
            : 'Camera not supported in this browser. Use photo upload or quick lookup below.'
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraActive(true);
        }

        const scanFrame = () => {
          if (!active) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (code?.data) {
                const skiId = decodeSkiQrPayload(code.data);
                setDecodedBanner(skiId);
                active = false;
                if (stream) stream.getTracks().forEach((tr) => tr.stop());
                setTimeout(() => {
                  onDetectedSkiId(skiId);
                  onClose();
                }, 260);
                return;
              }
            }
          }
          rafId = requestAnimationFrame(scanFrame);
        };
        rafId = requestAnimationFrame(scanFrame);
      } catch (err: any) {
        setCameraError(
          err?.message ||
            (lang === 'no'
              ? 'Kameratilgang avslått. Last opp bilde av QR-lapp eller tast inn ski #.'
              : 'Camera access unavailable. Upload a QR photo or type a ski # below.')
        );
      }
    };

    startCamera();
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
    };
  }, [lang, onDetectedSkiId, onClose]);

  const handleUploadQrPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code?.data) {
          const skiId = decodeSkiQrPayload(code.data);
          onDetectedSkiId(skiId);
          onClose();
        } else {
          setCameraError(
            lang === 'no'
              ? 'Fant ingen QR-kode i bildet. Prøv nærmere foto eller tast inn ski #.'
              : 'No QR code detected in that photo. Try a closer shot or enter the ski # below.'
          );
        }
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const quickMatches = manualId.trim()
    ? skis
        .filter(
          (s) =>
            s.id.toLowerCase().includes(manualId.trim().toLowerCase()) ||
            (s.nickname || '').toLowerCase().includes(manualId.trim().toLowerCase())
        )
        .slice(0, 5)
    : [];

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-extrabold">
            <Camera size={17} className="text-[#0066FF] dark:text-[#00D2FF]" />
            <span>{lang === 'no' ? 'Skann ski-QR' : 'Instant Ski QR Scanner'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Live Video Viewfinder */}
          <div className="relative rounded-xl overflow-hidden bg-[#0B0F17] aspect-[4/3] flex items-center justify-center border border-[#1E293B]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive && !decodedBanner && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-44 h-44 rounded-xl border-2 border-[#00D2FF] shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>
            )}

            {decodedBanner && (
              <div className="absolute inset-0 bg-[#059669]/85 text-white flex flex-col items-center justify-center gap-2">
                <CheckCircle2 size={36} />
                <div className="font-mono text-lg font-black">#{decodedBanner}</div>
              </div>
            )}

            {!cameraActive && !decodedBanner && (
              <div className="p-4 text-center text-xs text-[#94A3B8]">
                {cameraError || (lang === 'no' ? 'Starter kamera...' : 'Starting rear camera...')}
              </div>
            )}
          </div>

          {/* Photo Upload Fallback + Manual Quick Lookup */}
          <div className="flex items-center gap-2">
            <label className="flex-1 h-9 px-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F7F9FC] dark:bg-[#161F30] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload size={14} /> {lang === 'no' ? 'Last opp QR-bilde' : 'Decode QR Photo'}
              <input type="file" accept="image/*" onChange={handleUploadQrPhoto} className="hidden" />
            </label>
          </div>

          <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && manualId.trim()) {
                    onDetectedSkiId(manualId.trim());
                    onClose();
                  }
                }}
                placeholder={lang === 'no' ? 'Eller skriv ski # direkte...' : 'Or type ski # directly...'}
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B] text-xs font-mono"
              />
            </div>

            {quickMatches.length > 0 && (
              <div className="space-y-1">
                {quickMatches.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onDetectedSkiId(s.id);
                      onClose();
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] hover:bg-[#0066FF]/10 text-left text-xs font-mono flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold">
                      #{s.id} {s.nickname ? `· ${s.nickname}` : ''}
                    </span>
                    <span className="text-[#64748B]">{s.grind || tx('ukjent slip', 'unknown grind')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
