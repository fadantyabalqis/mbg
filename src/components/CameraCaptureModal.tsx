import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  compressAndUploadImage,
  formatUploadTimestamp,
  uploadCompressedCanvas,
} from '../lib/utils';

interface CameraCaptureModalProps {
  open: boolean;
  title?: string;
  onClose: () => void;
  onCapture: (result: { url: string; sizeBytes: number; uploadedAt: string }) => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  open,
  title = 'Ambil Foto Langsung',
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [starting, setStarting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [capturedAt, setCapturedAt] = useState('');
  const [processing, setProcessing] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setCameraError('');
      setStarting(true);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStarting(false);
        setCameraError(
          'Browser atau perangkat ini tidak mendukung akses kamera langsung. Gunakan tombol kamera bawaan / galeri di bawah.',
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch {
          // Fallback to any available camera if facingMode constraint fails
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
          setCameraReady(true);
        }
      } catch (err) {
        const message =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Izin kamera ditolak oleh browser. Aktifkan izin kamera atau gunakan unggah file di bawah.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'Perangkat kamera tidak ditemukan. Anda tetap bisa memilih foto dari perangkat di bawah.'
              : 'Kamera langsung tidak dapat dibuka. Gunakan kamera perangkat / pilih file di bawah.';
        setCameraError(message);
      } finally {
        setStarting(false);
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setPreviewUrl('');
      setCapturedAt('');
      setCameraError('');
      capturedCanvasRef.current = null;
      return;
    }

    if (!previewUrl) {
      void startCamera(facingMode);
    }

    return () => {
      stopStream();
    };
  }, [open, facingMode, previewUrl, startCamera, stopStream]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        stopStream();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, stopStream]);

  if (!open) return null;

  const handleClose = () => {
    stopStream();
    setPreviewUrl('');
    setCapturedAt('');
    capturedCanvasRef.current = null;
    onClose();
  };

  const handleFlipCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleTakeShot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxDim = 1200;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    capturedCanvasRef.current = canvas;
    setCapturedAt(new Date().toISOString());
    setPreviewUrl(canvas.toDataURL('image/jpeg', 0.9));
    stopStream();
  };

  const handleRetake = () => {
    capturedCanvasRef.current = null;
    setPreviewUrl('');
    setCapturedAt('');
  };

  const handleConfirmPhoto = async () => {
    const canvas = capturedCanvasRef.current;
    if (!canvas) return;
    setProcessing(true);
    try {
      const result = await uploadCompressedCanvas(canvas);
      stopStream();
      onCapture(result);
      onClose();
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setProcessing(false);
    }
  };

  const handleFallbackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setCameraError('');
    try {
      const result = await compressAndUploadImage(file);
      stopStream();
      onCapture(result);
      onClose();
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-capture-title"
      className="fixed inset-0 z-[400] bg-[#1B4965]/85 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full sm:max-w-md flat-card overflow-hidden flex flex-col max-h-[92dvh] pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E4ECF3] bg-[#FFFFFF] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Camera className="w-4 h-4 text-[#2D7DA8] shrink-0" aria-hidden="true" />
            <h3
              id="camera-capture-title"
              className="text-sm font-bold text-[#1B4965] font-display truncate"
            >
              {title}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!previewUrl && !cameraError && (
              <button
                type="button"
                onClick={handleFlipCamera}
                aria-label="Ganti kamera depan atau belakang"
                title="Putar kamera"
                className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center text-[#1B4965]"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup kamera"
              className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center text-[#1B4965]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative w-full aspect-[4/3] bg-[#0F2C3D] flex items-center justify-center overflow-hidden">
          {previewUrl ? (
            <>
              <img
                src={previewUrl}
                alt="Hasil jepretan kamera"
                className="w-full h-full object-cover"
              />
              {capturedAt && (
                <div className="absolute bottom-2 left-2 right-2 px-2.5 py-1 bg-[#1B4965]/85 text-[#FFFFFF] text-[11px] font-mono flex items-center justify-between gap-2 rounded-[2px]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#BEE9E8]" aria-hidden="true" />
                    <span>Diambil:</span>
                  </span>
                  <span className="tabular-nums">{formatUploadTimestamp(capturedAt)}</span>
                </div>
              )}
            </>
          ) : cameraError ? (
            <div className="p-5 text-center space-y-3 text-[#FFFFFF] max-w-xs">
              <AlertTriangle className="w-8 h-8 text-[#BEE9E8] mx-auto" aria-hidden="true" />
              <p className="text-xs leading-relaxed text-[#CAE9FF]">{cameraError}</p>
              <label className="min-h-[44px] px-4 py-2.5 flat-btn-sky text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFallbackFile}
                  className="hidden"
                />
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{processing ? 'Memproses...' : 'Buka Kamera Perangkat / File'}</span>
              </label>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />
              {starting && (
                <div className="absolute inset-0 bg-[#1B4965]/70 flex items-center justify-center">
                  <span className="text-xs font-semibold text-[#FFFFFF]">Menyiapkan kamera...</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 bg-[#FFFFFF] border-t border-[#E4ECF3] space-y-2.5 shrink-0">
          {previewUrl ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRetake}
                disabled={processing}
                className="min-h-[44px] px-4 py-2.5 flat-btn-outline text-xs font-bold text-[#1B4965] inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Foto Ulang</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmPhoto}
                disabled={processing}
                className="min-h-[44px] px-4 py-2.5 flat-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{processing ? 'Menyimpan...' : 'Gunakan Foto'}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleTakeShot}
                disabled={!cameraReady || Boolean(cameraError) || processing}
                className="flex-1 min-h-[44px] px-4 py-2.5 flat-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Ambil Gambar</span>
              </button>
              <label className="min-h-[44px] px-3.5 py-2.5 flat-btn-outline text-xs font-bold text-[#1B4965] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFallbackFile}
                  className="hidden"
                />
                <Upload className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
                <span>Galeri</span>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
