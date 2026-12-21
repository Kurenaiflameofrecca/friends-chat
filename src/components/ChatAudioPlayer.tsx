import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Music, Mic, Download, Loader2 } from 'lucide-react';
import { MessageAudio } from '../types';
import { formatAudioDuration, formatFileSize, stripAudioExtension } from '../utils/audioUpload';
import { getMediaObjectUrl, isIdbUrl } from '../utils/mediaStore';

interface ChatAudioPlayerProps {
  audio: MessageAudio;
  isMe?: boolean;
  compact?: boolean;
}

const WAVE_BAR_COUNT = 24;

function buildWaveform(seedStr: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < WAVE_BAR_COUNT; i++) {
    hash ^= i * 31;
    hash = Math.imul(hash, 16777619);
    const normalized = (Math.abs(hash) % 100) / 100;
    bars.push(28 + Math.round(normalized * 72));
  }
  return bars;
}

export function ChatAudioPlayer({ audio, isMe = false, compact = false }: ChatAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playerId = useMemo(() => `audio_${audio.name}_${audio.url.slice(-24)}`, [audio.name, audio.url]);
  const [resolvedUrl, setResolvedUrl] = useState<string>(() => (isIdbUrl(audio.url) ? '' : audio.url));
  const [isLoadingUrl, setIsLoadingUrl] = useState<boolean>(() => isIdbUrl(audio.url));
  const [loadError, setLoadError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(audio.duration || 0);

  const waveform = useMemo(() => buildWaveform(playerId), [playerId]);

  // Resolve IndexedDB blob URLs seamlessly across reloads and tabs
  useEffect(() => {
    let active = true;
    setLoadError(false);

    if (!isIdbUrl(audio.url)) {
      setResolvedUrl(audio.url);
      setIsLoadingUrl(false);
      return;
    }

    setIsLoadingUrl(true);
    void getMediaObjectUrl(audio.url)
      .then((url) => {
        if (!active) return;
        if (!url) {
          setLoadError(true);
        } else {
          setResolvedUrl(url);
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setIsLoadingUrl(false);
      });

    return () => {
      active = false;
    };
  }, [audio.url]);

  useEffect(() => {
    if (audio.duration && Number.isFinite(audio.duration)) {
      setDuration(audio.duration);
    }
  }, [audio.duration]);

  // Reset state & reload media element whenever URL changes (important on iOS Safari)
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    const el = audioRef.current;
    if (el && resolvedUrl) {
      el.load();
    }
  }, [resolvedUrl]);

  // Pause this player if another chat audio player starts
  useEffect(() => {
    const handleOtherPlay = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail !== playerId && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    window.addEventListener('fc:audio-play', handleOtherPlay);
    return () => window.removeEventListener('fc:audio-play', handleOtherPlay);
  }, [playerId]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !resolvedUrl) return;

    if (el.paused) {
      setLoadError(false);
      window.dispatchEvent(new CustomEvent('fc:audio-play', { detail: playerId }));
      void el.play().catch((err) => {
        setIsPlaying(false);
        if (err && (err as DOMException).name !== 'AbortError') {
          setLoadError(true);
        }
      });
    } else {
      el.pause();
    }
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const seekToRatio = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !duration || !Number.isFinite(duration)) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    el.currentTime = clamped * duration;
    setCurrentTime(el.currentTime);
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    seekToRatio((e.clientX - rect.left) / rect.width);
  };

  const isMusic = audio.type === 'music';
  const displayTitle = isMusic ? stripAudioExtension(audio.name) || 'Music track' : 'Voice message';

  const buttonClass = isMe
    ? 'bg-white text-blue-600 hover:bg-blue-50'
    : isMusic
    ? 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white hover:brightness-110'
    : 'bg-blue-600 text-white hover:bg-blue-700';

  const mutedTextClass = isMe ? 'text-blue-100/90' : 'text-gray-500 dark:text-gray-400';

  return (
    <div className={`flex flex-col max-w-full ${compact ? 'min-w-[175px] sm:min-w-[200px]' : isMusic ? 'min-w-[190px] sm:min-w-[240px] max-w-[min(300px,72vw)]' : 'min-w-[185px] sm:min-w-[220px] max-w-[min(270px,72vw)]'}`}>
      {resolvedUrl && (
        <audio
          ref={audioRef}
          src={resolvedUrl}
          preload="metadata"
          playsInline
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (d && Number.isFinite(d)) setDuration(d);
            setLoadError(false);
          }}
          onError={() => {
            setIsPlaying(false);
            setLoadError(true);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
        />
      )}

      {isMusic ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={togglePlay}
              disabled={isLoadingUrl || loadError}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-all cursor-pointer disabled:opacity-60 ${buttonClass}`}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoadingUrl ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={17} className="fill-current" />
              ) : (
                <Play size={17} className="fill-current ml-0.5" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Music size={12} className={isMe ? 'text-blue-100 shrink-0' : 'text-violet-500 shrink-0'} />
                <p className={`text-xs font-bold truncate ${isMe ? 'text-white' : 'text-gray-900 dark:text-white'}`}>
                  {displayTitle}
                </p>
              </div>
              <p className={`text-[10px] truncate ${mutedTextClass}`}>
                {loadError
                  ? 'Audio unavailable on this device'
                  : (
                    <>
                      {formatAudioDuration(isPlaying || currentTime > 0 ? currentTime : duration)}
                      {duration > 0 ? ` / ${formatAudioDuration(duration)}` : ''}
                      {audio.size ? ` • ${formatFileSize(audio.size)}` : ''}
                    </>
                  )}
              </p>
            </div>

            {!compact && resolvedUrl && (
              <a
                href={resolvedUrl}
                download={audio.name || 'music.mp3'}
                onClick={(e) => e.stopPropagation()}
                className={`p-1.5 rounded-full transition-colors shrink-0 ${
                  isMe
                    ? 'text-blue-100 hover:bg-white/15'
                    : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
                title="Download music"
              >
                <Download size={14} />
              </a>
            )}
          </div>

          <div
            onClick={handleTrackClick}
            className={`relative h-2 rounded-full cursor-pointer overflow-hidden ${
              isMe ? 'bg-white/25' : 'bg-gray-200 dark:bg-gray-700'
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                isMe ? 'bg-white' : 'bg-gradient-to-r from-violet-600 to-fuchsia-500'
              }`}
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={togglePlay}
            disabled={isLoadingUrl || loadError}
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-xs transition-all cursor-pointer disabled:opacity-60 ${buttonClass}`}
            title={isPlaying ? 'Pause voice message' : 'Play voice message'}
          >
            {isLoadingUrl ? (
              <Loader2 size={14} className="animate-spin" />
            ) : isPlaying ? (
              <Pause size={15} className="fill-current" />
            ) : (
              <Play size={15} className="fill-current ml-0.5" />
            )}
          </button>

          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div
              onClick={handleTrackClick}
              className="flex items-center gap-[2px] h-7 cursor-pointer"
              title="Click to seek"
            >
              {waveform.map((height, idx) => {
                const filled = idx / WAVE_BAR_COUNT <= progress && (isPlaying || currentTime > 0);
                return (
                  <span
                    key={idx}
                    className={`flex-1 rounded-full transition-colors ${
                      filled
                        ? isMe
                          ? 'bg-white'
                          : 'bg-blue-600 dark:bg-blue-400'
                        : isMe
                        ? 'bg-white/40'
                        : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                    style={{ height: `${height}%` }}
                  />
                );
              })}
            </div>
            <div className={`flex items-center justify-between text-[10px] ${mutedTextClass}`}>
              <span className="inline-flex items-center gap-1 font-medium">
                <Mic size={10} />
                {loadError
                  ? 'Unavailable'
                  : isPlaying || currentTime > 0
                  ? formatAudioDuration(currentTime)
                  : formatAudioDuration(duration)}
              </span>
              <span>Voice message</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
