import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Eraser, ImagePlus, Trash2, Square } from 'lucide-react';

interface CallWhiteboardProps {
  onStreamReady: (stream: MediaStream) => void;
  onStop: () => void;
  hidden?: boolean;
}

const PEN_COLORS = [
  { label: 'Black', value: '#111827' },
  { label: 'Blue', value: '#2563eb' },
  { label: 'Red', value: '#dc2626' },
  { label: 'Green', value: '#16a34a' },
  { label: 'Amber', value: '#d97706' },
];

type CapturableCanvas = HTMLCanvasElement & {
  captureStream?: (frameRequestRate?: number) => MediaStream;
  mozCaptureStream?: (frameRequestRate?: number) => MediaStream;
};

export function CallWhiteboard({ onStreamReady, onStop, hidden = false }: CallWhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const onStreamReadyRef = useRef(onStreamReady);
  onStreamReadyRef.current = onStreamReady;

  const [penColor, setPenColor] = useState('#2563eb');
  const [isEraser, setIsEraser] = useState(false);

  const paintBaseBoard = useCallback((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle dot grid for presentation readability
    ctx.fillStyle = '#e2e8f0';
    for (let x = 24; x < canvas.width; x += 28) {
      for (let y = 24; y < canvas.height; y += 28) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current as CapturableCanvas | null;
    if (!canvas) return;

    paintBaseBoard(canvas);

    const captureFn = canvas.captureStream || canvas.mozCaptureStream;
    let capturedStream: MediaStream | null = null;
    if (typeof captureFn === 'function') {
      capturedStream = captureFn.call(canvas, 30);
      onStreamReadyRef.current(capturedStream);
    }

    // Keep captureStream active even while idle by nudging a 1x1 corner pixel
    let tick = false;
    const heartbeat = window.setInterval(() => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      tick = !tick;
      ctx.fillStyle = tick ? '#fefefe' : '#ffffff';
      ctx.fillRect(0, 0, 1, 1);
    }, 500);

    return () => {
      window.clearInterval(heartbeat);
      capturedStream?.getTracks().forEach((t) => t.stop());
    };
  }, [paintBaseBoard]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = isEraser ? '#ffffff' : penColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isEraser ? 14 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pt = getCanvasPoint(e);
    ctx.strokeStyle = isEraser ? '#ffffff' : penColor;
    ctx.lineWidth = isEraser ? 28 : 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const stopStroke = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClear = () => {
    if (canvasRef.current) {
      paintBaseBoard(canvasRef.current);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canvasRef.current) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        paintBaseBoard(canvas);
        const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
        const drawW = img.width * ratio;
        const drawH = img.height * ratio;
        const offsetX = (canvas.width - drawW) / 2;
        const offsetY = (canvas.height - drawH) / 2;
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className={
        hidden
          ? 'hidden'
          : 'relative w-full h-full flex flex-col items-center justify-center bg-slate-950 px-3 pt-16 pb-24'
      }
    >
      {/* Toolbar */}
      <div className="mb-2.5 flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5 rounded-2xl bg-gray-900/95 border border-white/15 shadow-lg">
        <span className="text-[11px] font-bold text-blue-300 px-1.5 hidden sm:inline">
          Live Whiteboard
        </span>
        <div className="h-4 w-px bg-white/15 hidden sm:block" />

        {PEN_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => {
              setPenColor(c.value);
              setIsEraser(false);
            }}
            className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
              !isEraser && penColor === c.value ? 'border-white scale-110' : 'border-white/25'
            }`}
            style={{ backgroundColor: c.value }}
            title={`${c.label} pen`}
          />
        ))}

        <button
          type="button"
          onClick={() => setIsEraser((prev) => !prev)}
          className={`p-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors ${
            isEraser ? 'bg-white text-gray-900 font-bold' : 'text-gray-200 hover:bg-white/10'
          }`}
          title="Eraser"
        >
          <Eraser size={14} />
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-2 py-1 rounded-lg text-xs font-semibold text-gray-200 hover:bg-white/10 flex items-center gap-1 cursor-pointer"
          title="Present an image or screenshot on board"
        >
          <ImagePlus size={14} />
          <span className="hidden sm:inline">Image</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />

        <button
          type="button"
          onClick={handleClear}
          className="p-1.5 rounded-lg text-gray-200 hover:bg-white/10 cursor-pointer"
          title="Clear whiteboard"
        >
          <Trash2 size={14} />
        </button>

        <button
          type="button"
          onClick={onStop}
          className="ml-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          title="Stop sharing whiteboard"
        >
          <Square size={10} className="fill-current" />
          Stop
        </button>
      </div>

      {/* Drawing Surface */}
      <div className="w-full max-w-2xl aspect-video rounded-2xl overflow-hidden shadow-2xl border-2 border-white/20 bg-white">
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={stopStroke}
          onPointerCancel={stopStroke}
          className="w-full h-full touch-none cursor-crosshair block"
        />
      </div>
    </div>
  );
}
