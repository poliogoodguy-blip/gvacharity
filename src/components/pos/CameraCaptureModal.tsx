import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { compressProductPhoto } from '../../data/initialCatalog';

interface CameraCaptureModalProps {
  title?: string;
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  title = 'Take Product Photo',
  onCapture,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileFallbackRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState<boolean>(true);
  const [ready, setReady] = useState<boolean>(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setError(null);
      setStarting(true);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setStarting(false);
        setError('Live camera is unavailable here. Use the button below to take or pick a photo.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
          setReady(true);
        }
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera permission was blocked. Allow camera access or use the button below.'
            : 'Could not open camera. Use the button below to take or pick a photo.';
        setError(msg);
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!previewUrl) {
      void startCamera(facingMode);
    }
    return () => {
      stopStream();
    };
  }, [facingMode, previewUrl, startCamera, stopStream]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const targetW = 360;
    const targetH = 270;
    const targetAspect = targetW / targetH;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const srcAspect = vw / vh;

    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (srcAspect > targetAspect) {
      sw = vh * targetAspect;
      sx = (vw - sw) / 2;
    } else if (srcAspect < targetAspect) {
      sh = vw / targetAspect;
      sy = (vh - sh) / 2;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.74);
    stopStream();
    setPreviewUrl(dataUrl);
  };

  const handleFallbackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressProductPhoto(file);
      stopStream();
      setPreviewUrl(dataUrl);
      setError(null);
    } catch {
      setError('Could not read that image. Please try again.');
    }
    e.target.value = '';
  };

  const handleUsePhoto = () => {
    if (!previewUrl) return;
    stopStream();
    onCapture(previewUrl);
    onClose();
  };

  const handleClose = () => {
    stopStream();
    onClose();
  };

  const modal = (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#060C18]/85 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-[#263B63] bg-[#13203A] p-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F1F5F9]">{title}</h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close camera"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2C4D] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-3 aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#263B63] bg-[#0B1324]">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Captured preview"
              className="h-full w-full object-cover"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                } ${ready ? 'opacity-100' : 'opacity-0'}`}
              />
              {starting && !error && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-[#94A3B8]">
                  Opening camera...
                </div>
              )}
              {error && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                  <p className="text-xs leading-relaxed text-[#FBBF24]">{error}</p>
                  <button
                    type="button"
                    onClick={() => fileFallbackRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#0B1324] hover:bg-[#7DD3FC]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Open Camera / Upload</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <input
          ref={fileFallbackRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFallbackFile}
          className="hidden"
        />

        {previewUrl ? (
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPreviewUrl('')}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#263B63] bg-[#0B1324] px-3 py-2.5 text-xs font-semibold text-[#F1F5F9] hover:bg-[#1B2C4D]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retake</span>
            </button>
            <button
              type="button"
              onClick={handleUsePhoto}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#34D399] px-3 py-2.5 text-xs font-semibold text-[#0B1324] hover:bg-[#6EE7B7]"
            >
              <Check className="h-4 w-4" />
              <span>Use Photo</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              aria-label="Switch camera"
              title="Switch camera"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#263B63] bg-[#0B1324] text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!ready}
              onClick={handleSnap}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 text-sm font-semibold text-[#0B1324] hover:bg-[#7DD3FC] disabled:opacity-40"
            >
              <Camera className="h-4 w-4" />
              <span>Snap Photo</span>
            </button>

            <button
              type="button"
              onClick={() => fileFallbackRef.current?.click()}
              aria-label="Upload photo"
              title="Upload photo"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#263B63] bg-[#0B1324] text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <Upload className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : null;
};
