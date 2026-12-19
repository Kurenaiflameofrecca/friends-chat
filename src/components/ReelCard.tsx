import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Trash2,
  Eye,
  Music,
  Send,
  X,
  UserPlus,
  Check,
} from 'lucide-react';
import { Reel } from '../types';
import { useAuth } from '../context/AuthContext';
import { getMediaObjectUrl, isIdbUrl } from '../utils/mediaStore';
import { Avatar } from './Avatar';

interface ReelCardProps {
  reel: Reel;
  isMuted: boolean;
  autoPlay: boolean;
  onToggleMute: () => void;
  onLike: (reelId: string) => void;
  onSave: (reelId: string) => void;
  onShare: (reelId: string) => void;
  onAddComment: (reelId: string, text: string) => void;
  onDelete: (reelId: string) => void;
  onRecordView: (reelId: string) => void;
  isCopied: boolean;
}

function isLikelyVideo(reel: Reel): boolean {
  if (reel.mediaType === 'video') return true;
  if (reel.mediaType === 'image') return false;
  const url = (reel.videoUrl || '').toLowerCase();
  return (
    url.endsWith('.mp4') ||
    url.endsWith('.webm') ||
    url.endsWith('.mov') ||
    url.endsWith('.ogg') ||
    url.includes('video')
  );
}

function formatCompact(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function renderCaptionWithHashtags(text: string) {
  return text.split(/(\s+)/).map((part, idx) => {
    if (part.startsWith('#') && part.length > 1) {
      return (
        <span key={idx} className="text-sky-300 font-semibold">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function ReelCard({
  reel,
  isMuted,
  autoPlay,
  onToggleMute,
  onLike,
  onSave,
  onShare,
  onAddComment,
  onDelete,
  onRecordView,
  isCopied,
}: ReelCardProps) {
  const { currentUser, users, sendFriendRequest, followUser, setSelectedProfileUser, setActiveTab } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const viewRecordedRef = useRef(false);

  const [resolvedUrl, setResolvedUrl] = useState<string>(() =>
    reel.videoUrl && !isIdbUrl(reel.videoUrl) ? reel.videoUrl : ''
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPlayPulse, setShowPlayPulse] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [mediaError, setMediaError] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isVideo = isLikelyVideo(reel) && !mediaError;
  const isOwner = reel.userId === currentUser.id;
  const hasLiked = reel.likes.includes(currentUser.id);
  const hasSaved = (reel.saves || []).includes(currentUser.id);
  const comments = reel.comments || [];
  const authorUser = users.find((u) => u.id === reel.userId);
  const usesFollowers = Boolean(authorUser?.isFounder);
  const isFollowing = Boolean(
    authorUser &&
      ((authorUser.followers || []).includes(currentUser.id) ||
        (currentUser.following || []).includes(authorUser.id))
  );
  const isFriend = currentUser.friends.includes(reel.userId);
  const isRequestSent = currentUser.sentRequests.includes(reel.userId);
  const isIncomingRequest = currentUser.friendRequests.includes(reel.userId);

  useEffect(() => {
    let active = true;
    setMediaError(false);
    if (!reel.videoUrl) {
      setResolvedUrl('');
      return;
    }
    if (!isIdbUrl(reel.videoUrl)) {
      setResolvedUrl(reel.videoUrl);
      return;
    }
    getMediaObjectUrl(reel.videoUrl)
      .then((url) => {
        if (active) setResolvedUrl(url);
      })
      .catch(() => {
        if (active) setMediaError(true);
      });
    return () => {
      active = false;
    };
  }, [reel.videoUrl]);

  // Sync mute state
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted, resolvedUrl]);

  // Auto play / pause based on viewport visibility + view counting
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;

        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          if (!viewRecordedRef.current) {
            viewRecordedRef.current = true;
            onRecordView(reel.id);
          }
          if (isVideo && autoPlay && videoRef.current) {
            videoRef.current.muted = isMuted;
            void videoRef.current
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          }
        } else if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
          setIsPlaying(false);
        }
      },
      { threshold: [0.55] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isVideo, autoPlay, isMuted, reel.id, resolvedUrl]);

  const pulseTimeoutRef = useRef<number | null>(null);
  const triggerPlayPulse = () => {
    setShowPlayPulse(true);
    if (pulseTimeoutRef.current) window.clearTimeout(pulseTimeoutRef.current);
    pulseTimeoutRef.current = window.setTimeout(() => setShowPlayPulse(false), 650);
  };

  useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current) window.clearTimeout(pulseTimeoutRef.current);
    };
  }, []);

  const handleTogglePlay = () => {
    if (!isVideo || !videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.muted = isMuted;
      void videoRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          triggerPlayPulse();
        })
        .catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
      triggerPlayPulse();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (videoRef.current && Number.isFinite(val)) {
      videoRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onAddComment(reel.id, trimmed);
    setCommentText('');
  };

  const handleOpenProfile = () => {
    if (authorUser) {
      setSelectedProfileUser(authorUser);
      setActiveTab('profile');
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={cardRef}
      className="bg-black rounded-3xl overflow-hidden shadow-2xl relative aspect-[9/16] max-h-[640px] w-full flex flex-col justify-between select-none border border-gray-800/70"
    >
      {/* Media Layer */}
      {isVideo && resolvedUrl ? (
        <video
          ref={videoRef}
          src={resolvedUrl}
          playsInline
          loop
          muted={isMuted}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          onError={() => setMediaError(true)}
          onClick={handleTogglePlay}
          className="absolute inset-0 w-full h-full object-cover cursor-pointer"
        />
      ) : resolvedUrl && !mediaError ? (
        <img
          src={resolvedUrl}
          alt={reel.caption}
          className="absolute inset-0 w-full h-full object-cover opacity-90"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-gray-400 text-xs p-6 text-center">
          Unable to load this reel media.
        </div>
      )}

      {/* Gradients */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />

      {/* Center Play Button (when paused on video) or brief pulse */}
      {isVideo && !showComments && (!isPlaying || showPlayPulse) && (
        <button
          type="button"
          onClick={handleTogglePlay}
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-16 h-16 rounded-full bg-black/50 hover:bg-black/65 backdrop-blur-sm text-white flex items-center justify-center transition-all ${
            isPlaying ? 'opacity-80 scale-110 pointer-events-none' : 'opacity-100 scale-100'
          }`}
          aria-label={isPlaying ? 'Pause video' : 'Play video'}
        >
          {isPlaying ? <Pause size={28} /> : <Play size={28} className="ml-1 fill-white" />}
        </button>
      )}

      {/* Top Header */}
      <div className="relative z-20 p-4 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button type="button" onClick={handleOpenProfile} className="shrink-0">
            <Avatar
              src={authorUser?.avatar ?? reel.authorAvatar}
              alt={reel.authorName}
              className="w-10 h-10 rounded-full border-2 border-white shadow"
              iconSize={18}
            />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenProfile}
                className="font-bold text-white text-sm hover:underline truncate drop-shadow"
              >
                {reel.authorName}
              </button>
              {!isOwner && usesFollowers ? (
                <button
                  type="button"
                  onClick={() => followUser(reel.userId)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-all flex items-center gap-1 shrink-0 cursor-pointer ${
                    isFollowing
                      ? 'bg-white/20 border-white/30 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 border-blue-500 text-white'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
              ) : !isOwner && !isFriend && !isIncomingRequest ? (
                <button
                  type="button"
                  disabled={isRequestSent}
                  onClick={() => sendFriendRequest(reel.userId)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all flex items-center gap-1 shrink-0 ${
                    isRequestSent
                      ? 'bg-white/15 border-white/25 text-white/80 cursor-default'
                      : 'bg-white/20 hover:bg-blue-600 border-white/40 text-white'
                  }`}
                >
                  {isRequestSent ? (
                    'Requested'
                  ) : (
                    <>
                      <UserPlus size={10} />
                      Add
                    </>
                  )}
                </button>
              ) : null}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/80 drop-shadow">
              <span>{formatTimeAgo(reel.createdAt)}</span>
              {reel.category && (
                <>
                  <span>•</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-white/15 font-medium">
                    {reel.category}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/45 backdrop-blur-xs text-white text-[11px] font-semibold">
            <Eye size={12} />
            {formatCompact(reel.views || 0)}
          </span>
          {isVideo && (
            <button
              type="button"
              onClick={onToggleMute}
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-xs text-white flex items-center justify-center transition-colors"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          )}
          {isOwner && (
            <button
              type="button"
              onClick={() => setConfirmDelete((prev) => !prev)}
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-red-600/80 backdrop-blur-xs text-white flex items-center justify-center transition-colors"
              title="Delete reel"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Delete confirmation banner */}
      {confirmDelete && (
        <div className="relative z-30 mx-4 -mt-auto mb-auto bg-gray-900/95 border border-white/20 rounded-xl p-3 flex items-center justify-between gap-2 shadow-xl">
          <span className="text-xs text-white font-medium">Delete this reel?</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                onDelete(reel.id);
              }}
              className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Bottom Area: Caption + Actions + Scrubber */}
      <div className="relative z-20 px-4 pb-3 pt-2 space-y-2.5">
        <div className="flex items-end justify-between gap-3">
          {/* Caption & Audio Info */}
          <div className="space-y-2 max-w-[76%] min-w-0">
            <p className="text-white text-sm font-medium drop-shadow leading-snug break-words">
              {renderCaptionWithHashtags(reel.caption)}
            </p>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-xs text-white/95 text-[11px] max-w-full">
              <Music size={11} className={`shrink-0 ${isPlaying ? 'animate-pulse' : ''}`} />
              <span className="truncate">
                {reel.audioTitle || `Original Audio • ${reel.authorName}`}
              </span>
            </div>
          </div>

          {/* Right Vertical Actions */}
          <div className="flex flex-col items-center gap-3 text-white shrink-0">
            <button
              type="button"
              onClick={() => onLike(reel.id)}
              className="flex flex-col items-center gap-0.5 group"
              title="Like"
            >
              <div
                className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
                  hasLiked
                    ? 'bg-rose-600 text-white scale-105'
                    : 'bg-white/20 hover:bg-white/30'
                }`}
              >
                <Heart size={20} className={hasLiked ? 'fill-white' : ''} />
              </div>
              <span className="text-[11px] font-bold drop-shadow">
                {formatCompact(reel.likes.length)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowComments((prev) => !prev)}
              className="flex flex-col items-center gap-0.5"
              title="Comments"
            >
              <div className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md transition-all">
                <MessageCircle size={20} />
              </div>
              <span className="text-[11px] font-bold drop-shadow">
                {formatCompact(comments.length)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSave(reel.id)}
              className="flex flex-col items-center gap-0.5"
              title={hasSaved ? 'Remove from saved' : 'Save reel'}
            >
              <div
                className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
                  hasSaved
                    ? 'bg-amber-500 text-white'
                    : 'bg-white/20 hover:bg-white/30'
                }`}
              >
                <Bookmark size={19} className={hasSaved ? 'fill-white' : ''} />
              </div>
              <span className="text-[11px] font-bold drop-shadow">
                {hasSaved ? 'Saved' : 'Save'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onShare(reel.id)}
              className="flex flex-col items-center gap-0.5"
              title="Share reel"
            >
              <div
                className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
                  isCopied ? 'bg-emerald-600 text-white' : 'bg-white/20 hover:bg-white/30'
                }`}
              >
                {isCopied ? <Check size={19} /> : <Share2 size={19} />}
              </div>
              <span className="text-[11px] font-bold drop-shadow">
                {isCopied ? 'Copied' : formatCompact(reel.shares || 0)}
              </span>
            </button>
          </div>
        </div>

        {/* Video Progress Scrubber */}
        {isVideo && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="text-white/90 hover:text-white shrink-0"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} className="fill-white" />}
            </button>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1 bg-white/30 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-100"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                aria-label="Seek video"
              />
            </div>
            <span className="text-[10px] font-mono text-white/80 shrink-0 tabular-nums">
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
          </div>
        )}
      </div>

      {/* Comments Slide-Up Drawer */}
      {showComments && (
        <div className="absolute inset-x-0 bottom-0 h-[62%] z-30 bg-white dark:bg-gray-900 rounded-t-3xl shadow-2xl flex flex-col border-t border-gray-200 dark:border-gray-700 animate-in slide-in-from-bottom duration-200">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-800">
            <h4 className="text-sm font-bold text-gray-900 dark:text-white">
              Comments ({comments.length})
            </h4>
            <button
              type="button"
              onClick={() => setShowComments(false)}
              className="w-7 h-7 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-300"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {comments.length === 0 ? (
              <p className="text-center text-xs text-gray-400 py-8">
                No comments yet. Be the first to comment!
              </p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <Avatar
                    src={c.authorAvatar}
                    alt={c.authorName}
                    className="w-7 h-7 rounded-full shrink-0 mt-0.5"
                    iconSize={14}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="bg-gray-100 dark:bg-gray-800 rounded-2xl px-3 py-2">
                      <span className="text-xs font-bold text-gray-900 dark:text-white block">
                        {c.authorName}
                      </span>
                      <p className="text-xs text-gray-700 dark:text-gray-300 break-words">
                        {c.text}
                      </p>
                    </div>
                    <span className="text-[10px] text-gray-400 ml-2 mt-0.5 block">
                      {formatTimeAgo(c.createdAt)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleCommentSubmit}
            className="p-3 border-t border-gray-200 dark:border-gray-800 flex items-center gap-2"
          >
            <Avatar
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-8 h-8 rounded-full shrink-0"
              iconSize={16}
            />
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 px-3.5 py-2 rounded-full bg-gray-100 dark:bg-gray-800 text-xs text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
              title="Send comment"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
