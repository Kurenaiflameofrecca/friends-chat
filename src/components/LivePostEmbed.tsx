import React, { useEffect, useRef, useState } from 'react';
import { Eye, Play, Clock, Radio, Video } from 'lucide-react';
import { Post } from '../types';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { getMediaObjectUrl } from '../utils/mediaStore';
import {
  LiveStreamSession,
  formatLiveDuration,
  formatViewsCount,
  getFilterCss,
  getLiveStreams,
  incrementLiveViews,
} from '../utils/liveStore';

function findMatchingLiveSession(post: Post, streams: LiveStreamSession[]): LiveStreamSession | null {
  if (post.liveStreamId) {
    return streams.find((s) => s.id === post.liveStreamId) || null;
  }

  // Fallback for already-saved recap posts created before liveStreamId linking
  if (post.content.includes('Went live:')) {
    const match = post.content.match(/Went live:\s*"([^"]+)"/);
    const parsedTitle = match?.[1]?.trim();
    if (parsedTitle) {
      const byTitle = streams.find((s) => s.title === parsedTitle && s.hostId === post.userId);
      if (byTitle) return byTitle;
      const byTitleAny = streams.find((s) => s.title === parsedTitle);
      if (byTitleAny) return byTitleAny;
    }
    return streams.find((s) => s.hostId === post.userId) || null;
  }

  return null;
}

export function isLiveRecapPost(post: Post): boolean {
  return Boolean(post.liveStreamId || post.videoUrl || post.content.includes('Went live:'));
}

export function LivePostEmbed({ post }: { post: Post }) {
  const { openLiveStream } = useAuth();
  const [session, setSession] = useState<LiveStreamSession | null>(() =>
    findMatchingLiveSession(post, getLiveStreams())
  );
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState('');
  const [livePreviewFrameUrl, setLivePreviewFrameUrl] = useState('');
  const liveFrameBlobRef = useRef('');
  const countedPlayRef = useRef(false);

  // Keep session & views synced live across tabs / cloud updates
  useEffect(() => {
    const sync = () => setSession(findMatchingLiveSession(post, getLiveStreams()));
    sync();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_live_streams') sync();
    };
    window.addEventListener('fc:live-changed', sync);
    window.addEventListener('fc-cloud-updated', sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc:live-changed', sync);
      window.removeEventListener('fc-cloud-updated', sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, [post]);

  const rawVideoUrl = post.videoUrl || session?.recordingUrl || '';
  const thumbnail = post.image || session?.thumbnailUrl || '';
  const isAudioOnly = Boolean(session?.recordingMime?.startsWith('audio/'));

  useEffect(() => {
    let cancelled = false;
    if (!rawVideoUrl) {
      setResolvedVideoUrl('');
      return;
    }
    getMediaObjectUrl(rawVideoUrl)
      .then((url) => {
        if (!cancelled) setResolvedVideoUrl(url);
      })
      .catch(() => {
        if (!cancelled) setResolvedVideoUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [rawVideoUrl]);

  const handleTrackView = () => {
    if (countedPlayRef.current || !session?.id) return;
    countedPlayRef.current = true;
    incrementLiveViews(session.id);
  };

  // Fallback duration/views text parsed from old recap posts if session isn't found
  const durationFallbackMatch = post.content.match(/\((\d+:\d+(?::\d+)?)/);
  const durationLabel = session?.durationSec
    ? formatLiveDuration(session.durationSec)
    : durationFallbackMatch?.[1] || '00:00';
  const viewsCount = session ? Math.max(session.views || 0, session.viewerCount || 0) : 1;
  const isLiveNow = session?.status === 'live';

  // Stream live updating frame previews right inside the News Feed card while broadcast is live
  useEffect(() => {
    const clearLiveFrame = () => {
      if (liveFrameBlobRef.current) {
        URL.revokeObjectURL(liveFrameBlobRef.current);
        liveFrameBlobRef.current = '';
      }
      setLivePreviewFrameUrl('');
    };

    if (!isLiveNow || !session?.id) {
      clearLiveFrame();
      return;
    }

    let cancelled = false;
    let fetching = false;
    const sid = session.id;

    const pull = async () => {
      if (cancelled || fetching) return;
      fetching = true;
      try {
        const res = await fetch(`/api/live/frame/${encodeURIComponent(sid)}?_=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const blob = await res.blob();
        if (cancelled || blob.size < 100) return;
        const nextUrl = URL.createObjectURL(blob);
        const prevUrl = liveFrameBlobRef.current;
        liveFrameBlobRef.current = nextUrl;
        setLivePreviewFrameUrl(nextUrl);
        if (prevUrl) {
          window.setTimeout(() => URL.revokeObjectURL(prevUrl), 400);
        }
      } catch {
        // Ignore transient network hiccup
      } finally {
        fetching = false;
      }
    };

    void pull();
    const timer = window.setInterval(() => {
      void pull();
    }, 1800);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      clearLiveFrame();
    };
  }, [isLiveNow, session?.id]);

  // Real inline video player when replay URL exists
  if (resolvedVideoUrl && !isAudioOnly) {
    return (
      <div className="relative mt-2 bg-black overflow-hidden">
        <video
          src={resolvedVideoUrl}
          poster={thumbnail || undefined}
          controls
          playsInline
          preload="metadata"
          onPlay={handleTrackView}
          className="w-full max-h-[500px] bg-black object-contain"
          style={session?.recordingUrl?.startsWith('/api/media/') ? undefined : { filter: getFilterCss(session?.filter || 'none') }}
        />

        {/* Top overlay badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white text-[11px] font-extrabold shadow ${
              isLiveNow ? 'bg-red-600 animate-pulse' : 'bg-black/70 backdrop-blur-sm'
            }`}
          >
            {isLiveNow ? <Radio size={12} /> : <Clock size={12} />}
            {isLiveNow ? 'LIVE' : `REPLAY • ${durationLabel}`}
          </span>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm text-white text-[11px] font-semibold shadow tabular-nums">
              <Eye size={12} />
              {formatViewsCount(viewsCount)}
            </span>
            {session?.id && (
              <button
                type="button"
                onClick={() => openLiveStream(session.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black/90 backdrop-blur-sm text-white text-[11px] font-semibold shadow cursor-pointer transition-colors"
                title="Open in Live Theater"
              >
                <Play size={11} className="fill-current" />
                Theater
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Inline audio-only replay card
  if (resolvedVideoUrl && isAudioOnly) {
    return (
      <div className="relative mt-2 bg-gradient-to-br from-slate-900 via-gray-900 to-indigo-950 p-5 flex flex-col items-center gap-3 text-center">
        <div className="w-full flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-bold">
            <Clock size={12} />
            LIVE AUDIO • {durationLabel}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-semibold tabular-nums">
            <Eye size={12} />
            {formatViewsCount(viewsCount)}
          </span>
        </div>
        <Avatar
          src={post.author.avatar}
          alt={post.author.name}
          className="w-20 h-20 rounded-full ring-4 ring-blue-500/50 shadow-xl"
          iconSize={36}
        />
        <p className="text-white font-bold text-sm">{session?.title || `${post.author.name}'s Live Audio`}</p>
        <audio src={resolvedVideoUrl} controls preload="metadata" onPlay={handleTrackView} className="w-full max-w-md" />
      </div>
    );
  }

  // Rich clickable thumbnail / preview card
  return (
    <div
      onClick={() => {
        if (session?.id) incrementLiveViews(session.id);
        openLiveStream(session?.id);
      }}
      className="relative mt-2 aspect-video max-h-[420px] w-full bg-gradient-to-br from-slate-900 via-gray-900 to-rose-950/90 overflow-hidden cursor-pointer group flex items-center justify-center"
    >
      {(livePreviewFrameUrl || thumbnail) && (
        <img
          src={isLiveNow && livePreviewFrameUrl ? livePreviewFrameUrl : thumbnail}
          alt={session?.title || 'Live video thumbnail'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/45" />

      {/* Top Overlay Badges */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white text-[11px] font-extrabold shadow ${
            isLiveNow ? 'bg-red-600 animate-pulse' : 'bg-black/70 backdrop-blur-sm'
          }`}
        >
          {isLiveNow ? <Radio size={12} /> : <Video size={12} />}
          {isLiveNow ? 'LIVE NOW' : `LIVE REPLAY • ${durationLabel}`}
        </span>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm text-white text-[11px] font-semibold shadow tabular-nums">
          <Eye size={12} />
          {formatViewsCount(viewsCount)}
        </span>
      </div>

      {/* Center Play Overlay */}
      <div className="relative z-10 flex flex-col items-center gap-2.5 px-4 text-center">
        {!(isLiveNow && livePreviewFrameUrl) && !thumbnail && (
          <Avatar
            src={post.author.avatar}
            alt={post.author.name}
            className="w-16 h-16 rounded-full ring-4 ring-white/30 shadow-xl"
            iconSize={30}
          />
        )}
        <div className="w-14 h-14 rounded-full bg-white/90 group-hover:bg-white text-gray-900 flex items-center justify-center shadow-2xl group-hover:scale-110 transition-all">
          <Play size={24} className="fill-current ml-0.5" />
        </div>
        <div>
          <p className="text-white font-bold text-sm drop-shadow">
            {session?.title || `${post.author.name}'s Live Stream`}
          </p>
          <p className="text-gray-200 text-xs mt-0.5 drop-shadow">
            {isLiveNow ? 'Tap to watch live with sound' : 'Click to watch replay in Live Video'}
          </p>
        </div>
      </div>
    </div>
  );
}
