import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { QrCode, X, Copy, Check, Download, Smartphone, Globe, ExternalLink } from 'lucide-react';

interface ShareQRModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const RENDER_APP_URL = 'https://friends-chat-s20g.onrender.com';
const SHARED_APP_URL = 'https://ais-pre-vflt22mf24ldagfgl2nulu-769684784254.asia-northeast1.run.app';

export function ShareQRModal({ isOpen, onClose }: ShareQRModalProps) {
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isOnRender = currentOrigin.includes('onrender.com');

  const [selectedPreset, setSelectedPreset] = useState<'render' | 'shared'>(() =>
    isOnRender ? 'render' : 'shared'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const sharedUrl =
    currentOrigin &&
    !currentOrigin.includes('ais-dev-') &&
    !currentOrigin.includes('onrender.com') &&
    !currentOrigin.includes('localhost')
      ? currentOrigin
      : SHARED_APP_URL;

  const baseUrl = (selectedPreset === 'render' ? RENDER_APP_URL : sharedUrl).replace(/\/$/, '');
  const targetUrl = `${baseUrl}/?join=1`;
  const isDifferentHost =
    Boolean(currentOrigin) &&
    currentOrigin.replace(/\/$/, '').toLowerCase() !== baseUrl.toLowerCase();

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
      width: 300,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, targetUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `friends-chat-${selectedPreset}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <QrCode size={18} />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white leading-tight">
                Scan QR on Phone
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open FRIENDS CHAT on any mobile device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Segmented link selector */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSelectedPreset('shared')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedPreset === 'shared'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone size={14} />
              This App (Sync)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPreset('render')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedPreset === 'render'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Globe size={14} />
              OnRender Link
            </button>
          </div>

          {/* QR Code Frame */}
          <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${targetUrl}`}
                  className="w-52 h-52 block select-none"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-400">
                  Generating QR...
                </div>
              )}
            </div>
            <p className="mt-3 text-[11px] font-mono text-slate-600 dark:text-slate-300 break-all text-center px-2">
              {targetUrl}
            </p>
          </div>

          {isDifferentHost ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 p-3 space-y-2">
              <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-200 font-medium">
                Scanning opens straight to a clean Sign Up screen (no saved accounts shown). Accounts created on{' '}
                <span className="font-bold">
                  {selectedPreset === 'render' ? 'OnRender' : 'Shared Preview'}
                </span>{' '}
                auto-sync to the Founder Control Center on that same server.
              </p>
              <a
                href={baseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-100 hover:underline"
              >
                <ExternalLink size={13} />
                Open this server in browser
              </a>
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 text-center">
              Scanning opens straight to a clean Sign Up screen with no Founder or saved accounts shown. Every new account automatically saves and alerts the Founder in real time.
            </p>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Link Copied' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={handleDownloadQR}
              disabled={!qrDataUrl}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download size={15} />
              Save QR Image
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
