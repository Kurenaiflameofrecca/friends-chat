import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Film,
  Image as ImageIcon,
  Plus,
  Loader2,
} from 'lucide-react';
import { PostMediaItem } from '../types';
import { useResolvedMediaUrl, formatMediaSize } from '../utils/postMedia';

interface MediaTileProps {
  item: PostMediaItem;
  className?: string;
  onClick?: () => void;
  overlayLabel?: string;
  autoControls?: boolean;
  alt?: string;
}

function MediaTile({
  item,
  className = '',
  onClick,
  overlayLabel,
  autoControls = false,
  alt = 'Post media',
}: MediaTileProps) {
  const resolvedUrl = useResolvedMediaUrl(item.url);

  if (!resolvedUrl) {
    return (
      <div className={`bg-slate-900 flex items-center justify-center text-slate-400 ${className}`}>
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  if (item.type === 'video') {
    return (
      <div
        onClick={autoControls ? undefined : onClick}
        className={`relative bg-black overflow-hidden flex items-center justify-center group ${
          onClick && !autoControls ? 'cursor-pointer' : ''
        } ${className}`}
      >
        <video
          src={resolvedUrl}
          controls={autoControls}
          playsInline
          preload="metadata"
          className="w-full h-full object-cover max-h-[520px]"
        />
        {!autoControls && (
          <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center pointer-events-none">
            <span className="w-12 h-12 rounded-full bg-black/65 border border-white/30 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Play size={20} className="fill-white ml-0.5" />
            </span>
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 pointer-events-none backdrop-blur-xs">
          <Film size={10} />
          Video
        </span>
        {overlayLabel && (
          <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-white font-display font-bold text-2xl sm:text-3xl backdrop-blur-[1px]">
            {overlayLabel}
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative block w-full bg-slate-950 overflow-hidden group cursor-zoom-in ${className}`}
    >
      <img
        src={resolvedUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover max-h-[520px] group-hover:scale-[1.02] transition-transform duration-300"
      />
      {overlayLabel && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white font-display font-bold text-2xl sm:text-3xl backdrop-blur-[1px]">
          {overlayLabel}
        </div>
      )}
    </button>
  );
}

interface LightboxViewerProps {
  items: PostMediaItem[];
  initialIndex: number;
  onClose: () => void;
}

export function MediaLightbox({ items, initialIndex, onClose }: LightboxViewerProps) {
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        setIndex((i) => (i + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        setIndex((i) => (i - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [items.length, onClose]);

  const current = items[index];
  const resolvedUrl = useResolvedMediaUrl(current?.url);

  if (!current) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/95 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-6"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-3 left-4 right-4 flex items-center justify-between z-10"
      >
        <div className="flex items-center gap-2 text-white/90 text-xs font-semibold tabular-nums">
          {current.type === 'video' ? <Film size={15} /> : <ImageIcon size={15} />}
          <span>
            {index + 1} / {items.length}
          </span>
          {current.name && (
            <span className="hidden sm:inline text-white/60 truncate max-w-[260px]">
              · {current.name}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close viewer"
          className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      {/* Main Media */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl max-h-[82vh] flex items-center justify-center"
      >
        {!resolvedUrl ? (
          <Loader2 size={32} className="animate-spin text-white" />
        ) : current.type === 'video' ? (
          <video
            key={current.id}
            src={resolvedUrl}
            controls
            autoPlay
            playsInline
            className="max-w-full max-h-[80vh] rounded-xl shadow-2xl bg-black"
          />
        ) : (
          <img
            key={current.id}
            src={resolvedUrl}
            alt={current.name || 'Full media'}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
          />
        )}

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}
              aria-label="Previous media"
              className="absolute left-1 sm:-left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-all"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % items.length)}
              aria-label="Next media"
              className="absolute right-1 sm:-right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-all"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail Strip for Multi-media Posts */}
      {items.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full pb-1 px-2"
        >
          {items.map((thumb, idx) => (
            <LightboxThumb
              key={thumb.id || idx}
              item={thumb}
              active={idx === index}
              onClick={() => setIndex(idx)}
            />
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}

function LightboxThumb({
  item,
  active,
  onClick,
}: {
  item: PostMediaItem;
  active: boolean;
  onClick: () => void;
}) {
  const url = useResolvedMediaUrl(item.url);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative shrink-0 w-12 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-slate-900 ${
        active ? 'border-white scale-105' : 'border-transparent opacity-60 hover:opacity-100'
      }`}
    >
      {item.type === 'video' ? (
        <div className="w-full h-full flex items-center justify-center text-white bg-slate-800">
          {url ? (
            <video src={url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
          ) : (
            <Film size={14} />
          )}
          <span className="absolute inset-0 bg-black/35 flex items-center justify-center">
            <Play size={12} className="fill-white" />
          </span>
        </div>
      ) : (
        url && <img src={url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
      )}
    </button>
  );
}

interface PostMediaGalleryProps {
  items: PostMediaItem[];
  compact?: boolean;
  altPrefix?: string;
}

export function PostMediaGallery({
  items,
  compact = false,
  altPrefix = 'Post attachment',
}: PostMediaGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [expandedAll, setExpandedAll] = useState(false);

  if (!items || items.length === 0) return null;

  const extraCount = items.length > 4 ? items.length - 4 : 0;
  const visibleItems = expandedAll ? items : items.slice(0, 4);

  return (
    <>
      <div className={`${compact ? '' : 'mt-2'} overflow-hidden`}>
        {/* Single Item */}
        {items.length === 1 && (
          <div className={`w-full bg-black ${compact ? 'max-h-40' : 'max-h-[520px]'}`}>
            <MediaTile
              item={items[0]}
              alt={altPrefix}
              autoControls={items[0].type === 'video' && !compact}
              className={compact ? 'h-40' : 'max-h-[520px] min-h-[220px]'}
              onClick={() => setLightboxIndex(0)}
            />
          </div>
        )}

        {/* Two Items */}
        {items.length === 2 && (
          <div className={`grid grid-cols-2 gap-1 bg-slate-200 dark:bg-slate-800 ${compact ? 'h-36' : 'h-[320px] sm:h-[360px]'}`}>
            {items.map((item, idx) => (
              <MediaTile
                key={item.id || idx}
                item={item}
                alt={`${altPrefix} ${idx + 1}`}
                className="h-full w-full"
                onClick={() => setLightboxIndex(idx)}
              />
            ))}
          </div>
        )}

        {/* Three Items */}
        {items.length === 3 && (
          <div className={`grid grid-cols-2 gap-1 bg-slate-200 dark:bg-slate-800 ${compact ? 'h-40' : 'h-[340px] sm:h-[400px]'}`}>
            <MediaTile
              item={items[0]}
              alt={`${altPrefix} 1`}
              className="h-full w-full row-span-2"
              onClick={() => setLightboxIndex(0)}
            />
            <MediaTile
              item={items[1]}
              alt={`${altPrefix} 2`}
              className="h-full w-full"
              onClick={() => setLightboxIndex(1)}
            />
            <MediaTile
              item={items[2]}
              alt={`${altPrefix} 3`}
              className="h-full w-full"
              onClick={() => setLightboxIndex(2)}
            />
          </div>
        )}

        {/* Four or More Items */}
        {items.length >= 4 && (
          <div className="space-y-1">
            <div
              className={`grid gap-1 bg-slate-200 dark:bg-slate-800 ${
                expandedAll
                  ? 'grid-cols-2 sm:grid-cols-3'
                  : 'grid-cols-2'
              }`}
            >
              {visibleItems.map((item, idx) => {
                const isLastCollapsedTile = !expandedAll && idx === 3 && extraCount > 0;
                return (
                  <MediaTile
                    key={item.id || idx}
                    item={item}
                    alt={`${altPrefix} ${idx + 1}`}
                    className={compact ? 'h-24' : expandedAll ? 'aspect-square' : 'h-44 sm:h-52'}
                    overlayLabel={isLastCollapsedTile ? `+${extraCount}` : undefined}
                    onClick={() => {
                      if (isLastCollapsedTile) {
                        setExpandedAll(true);
                      } else {
                        setLightboxIndex(idx);
                      }
                    }}
                  />
                );
              })}
            </div>

            {!compact && items.length > 4 && (
              <div className="flex items-center justify-between px-4 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="tabular-nums font-medium">
                  {items.filter((m) => m.type === 'image').length > 0 &&
                    `${items.filter((m) => m.type === 'image').length} ${items.filter((m) => m.type === 'image').length === 1 ? 'photo' : 'photos'}`}
                  {items.filter((m) => m.type === 'image').length > 0 &&
                    items.filter((m) => m.type === 'video').length > 0 && ' · '}
                  {items.filter((m) => m.type === 'video').length > 0 &&
                    `${items.filter((m) => m.type === 'video').length} ${items.filter((m) => m.type === 'video').length === 1 ? 'video' : 'videos'}`}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedAll((v) => !v)}
                  className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {expandedAll ? 'Collapse grid' : `Show all ${items.length}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {lightboxIndex !== null && (
        <MediaLightbox
          items={items}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </>
  );
}

interface MediaComposerGridProps {
  items: PostMediaItem[];
  onRemove: (id: string) => void;
  onAddMore: () => void;
  isUploading?: boolean;
  uploadingText?: string;
}

export function MediaComposerGrid({
  items,
  onRemove,
  onAddMore,
  isUploading = false,
  uploadingText = 'Adding media...',
}: MediaComposerGridProps) {
  if (items.length === 0 && !isUploading) return null;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
        {items.map((item) => (
          <ComposerThumb key={item.id} item={item} onRemove={() => onRemove(item.id)} />
        ))}
        <button
          type="button"
          onClick={onAddMore}
          disabled={isUploading}
          className="aspect-square rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          title="Add more photos or videos"
        >
          {isUploading ? (
            <Loader2 size={18} className="animate-spin text-blue-600" />
          ) : (
            <Plus size={20} />
          )}
          <span className="text-[10px] font-semibold">
            {isUploading ? 'Adding...' : 'Add more'}
          </span>
        </button>
      </div>
      {isUploading && (
        <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
          <Loader2 size={12} className="animate-spin" />
          {uploadingText}
        </p>
      )}
    </div>
  );
}

function ComposerThumb({
  item,
  onRemove,
}: {
  item: PostMediaItem;
  onRemove: () => void;
}) {
  const url = useResolvedMediaUrl(item.url);

  return (
    <div className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 group">
      {url ? (
        item.type === 'video' ? (
          <video src={url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
        ) : (
          <img src={url} alt={item.name || ''} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        )
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-400">
          <Loader2 size={16} className="animate-spin" />
        </div>
      )}

      {item.type === 'video' && (
        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-bold uppercase flex items-center gap-0.5">
          <Film size={9} />
          Vid
        </span>
      )}
      {item.size && item.type === 'image' && (
        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-medium tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
          {formatMediaSize(item.size)}
        </span>
      )}

      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove attachment"
        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
      >
        <X size={13} />
      </button>
    </div>
  );
}
