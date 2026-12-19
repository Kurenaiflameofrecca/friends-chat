import React, { useRef, useState } from 'react';
import { UploadCloud, X, Loader2, Image as ImageIcon, Link2, RefreshCw } from 'lucide-react';
import { uploadImageFile, UploadFolder } from '../utils/imageUpload';

interface ImageUploadBoxProps {
  value: string;
  onChange: (url: string) => void;
  folder: UploadFolder;
  label?: string;
  helperText?: string;
  maxDimension?: number;
  previewClassName?: string;
  allowUrlFallback?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

export function ImageUploadBox({
  value,
  onChange,
  folder,
  label = 'Add Photos',
  helperText = 'Drag & drop, choose from device, or paste screenshot',
  maxDimension,
  previewClassName = 'h-48',
  allowUrlFallback = true,
  onUploadingChange,
}: ImageUploadBoxProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploadedName, setUploadedName] = useState('');

  const setUploadingState = (state: boolean) => {
    setIsUploading(state);
    onUploadingChange?.(state);
  };

  const processFile = async (file: File) => {
    setError('');
    setUploadingState(true);
    try {
      const result = await uploadImageFile(file, folder, { maxDimension });
      onChange(result.url);
      setUploadedName(result.fileName);
      setShowUrlInput(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploadingState(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    onChange(trimmed);
    setUploadedName('');
    setUrlDraft('');
    setShowUrlInput(false);
    setError('');
  };

  return (
    <div className="space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {value ? (
        <div className={`relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-900 ${previewClassName}`}>
          <img
            src={value}
            alt="Preview"
            className="w-full h-full object-cover"
          />

          {isUploading && (
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white gap-2">
              <Loader2 size={24} className="animate-spin" />
              <span className="text-xs font-semibold">Uploading...</span>
            </div>
          )}

          <div className="absolute top-2 right-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="flex items-center gap-1 bg-black/65 hover:bg-black/85 text-white px-2.5 py-1.5 rounded-full text-xs font-semibold backdrop-blur-xs transition-all cursor-pointer"
              title="Change photo"
            >
              <RefreshCw size={13} />
              Change
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('');
                setUploadedName('');
                setError('');
              }}
              disabled={isUploading}
              className="bg-black/65 hover:bg-black/85 text-white p-1.5 rounded-full backdrop-blur-xs transition-all cursor-pointer"
              title="Remove photo"
            >
              <X size={14} />
            </button>
          </div>

          {uploadedName && (
            <div className="absolute bottom-2 left-2 bg-black/65 text-white text-[10px] font-medium px-2.5 py-1 rounded-full backdrop-blur-xs max-w-[80%] truncate flex items-center gap-1">
              <ImageIcon size={11} />
              {uploadedName}
            </div>
          )}
        </div>
      ) : (
        <div
          onClick={() => !isUploading && fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed p-5 cursor-pointer transition-all ${
            isDragging
              ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 scale-[1.01]'
              : 'border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/60 hover:bg-gray-100 dark:hover:bg-gray-800/80 hover:border-blue-400'
          }`}
        >
          {isUploading ? (
            <>
              <Loader2 size={28} className="text-blue-600 animate-spin mb-2" />
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                Preparing your photo...
              </p>
            </>
          ) : (
            <>
              <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2">
                <UploadCloud size={22} />
              </div>
              <p className="text-sm font-bold text-gray-800 dark:text-gray-100">{label}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{helperText}</p>
              <span className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 shadow-xs">
                <ImageIcon size={13} className="text-green-500" />
                Browse files
              </span>
            </>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
      )}

      {allowUrlFallback && !value && (
        <div>
          {!showUrlInput ? (
            <button
              type="button"
              onClick={() => setShowUrlInput(true)}
              className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 font-medium transition-colors cursor-pointer"
            >
              <Link2 size={12} />
              Or use an image link instead
            </button>
          ) : (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="url"
                placeholder="https://example.com/photo.jpg"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
              >
                Use
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUrlInput(false);
                  setUrlDraft('');
                }}
                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
