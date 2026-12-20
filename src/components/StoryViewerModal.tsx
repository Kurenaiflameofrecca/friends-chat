import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  Trash2,
  Pause,
  Play,
  ChevronUp,
  MessageSquare,
  Send,
  Check,
} from 'lucide-react';
import { Story } from '../types';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { getMediaObjectUrl, isIdbUrl } from '../utils/mediaStore';
import { Avatar } from './Avatar';

interface StoryMediaProps {
  story: Story;
  mode: 'thumbnail' | 'full';
  isPaused?: boolean;
  onVideoEnded?: () => void;
}

export function StoryMedia({ story, mode, isPaused = false, onVideoEnded }: StoryMediaProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string>(() =>
    story.mediaUrl && !isIdbUrl(story.mediaUrl) ? story.mediaUrl : ''
  );
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let active = true;
    if (!story.mediaUrl || story.mediaType === 'text') {
      setResolvedUrl('');
      return;
    }
    if (!isIdbUrl(story.mediaUrl)) {
      setResolvedUrl(story.mediaUrl);
      return;
    }
    getMediaObjectUrl(story.mediaUrl)
      .then((url) => {
        if (active) setResolvedUrl(url);
      })
      .catch(() => {
        if (active) setResolvedUrl('');
      });
    return () => {
      active = false;
    };
  }, [story.mediaUrl, story.mediaType]);

  useEffect(() => {
    if (mode !== 'full' || story.mediaType !== 'video' || !videoRef.current) return;
    if (isPaused) {
      videoRef.current.pause();
    } else {
      void videoRef.current.play().catch(() => {});
    }
  }, [isPaused, mode, story.mediaType, resolvedUrl]);

  if (story.mediaType === 'text') {
    const gradient = story.bgGradient || 'from-blue-600 via-indigo-600 to-violet-700';
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${gradient} flex items-center justify-center ${
          mode === 'thumbnail' ? 'p-3' : 'p-8'
        }`}
      >
        <p
          className={`text-white font-bold text-center leading-snug break-words ${
            mode === 'thumbnail'
              ? 'text-xs line-clamp-5'
              : 'text-2xl sm:text-3xl max-w-sm drop-shadow'
          }`}
        >
          {story.text}
        </p>
      </div>
    );
  }

  if (story.mediaType === 'video') {
    if (!resolvedUrl) {
      return <div className="w-full h-full bg-gray-900" />;
    }
    if (mode === 'thumbnail') {
      return (
        <video
          src={resolvedUrl}
          muted
          playsInline
          preload="metadata"
          className="w-full h-full object-cover"
        />
      );
    }
    return (
      <video
        ref={videoRef}
        src={resolvedUrl}
        autoPlay
        playsInline
        controls={false}
        onEnded={onVideoEnded}
        className="w-full h-full object-contain bg-black"
      />
    );
  }

  if (!resolvedUrl) {
    return <div className="w-full h-full bg-gray-800" />;
  }

  return (
    <img
      src={resolvedUrl}
      alt={story.caption || `${story.authorName}'s story`}
      referrerPolicy="no-referrer"
      className={`w-full h-full ${
        mode === 'thumbnail'
          ? 'object-cover group-hover:scale-105 transition-transform duration-300'
          : 'object-contain bg-black'
      }`}
    />
  );
}

interface StoryViewerModalProps {
  stories: Story[];
  initialIndex: number | null;
  onClose: () => void;
  onStoriesChange: () => void;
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

export function StoryViewerModal({
  stories,
  initialIndex,
  onClose,
  onStoriesChange,
}: StoryViewerModalProps) {
  const {
    currentUser,
    users,
    setSelectedProfileUser,
    setActiveTab,
    startConversation,
    sendMessage,
    setActiveConversationId,
  } = useAuth();
  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex ?? 0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isTypingReply, setIsTypingReply] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyFeedback, setReplyFeedback] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showViewers, setShowViewers] = useState(false);

  useEffect(() => {
    if (initialIndex !== null) {
      setCurrentIndex(initialIndex);
      setProgress(0);
      setIsPaused(false);
      setIsTypingReply(false);
      setReplyText('');
      setReplyFeedback('');
      setConfirmDelete(false);
      setShowViewers(false);
    }
  }, [initialIndex]);

  const activeStory = initialIndex !== null ? stories[currentIndex] : undefined;

  // Real-time combined list of viewer user IDs for the active story (excluding owner self-view)
  const currentViews = useMemo(() => {
    if (!activeStory) return [];
    const dbStory = db.getStories().find((s) => s.id === activeStory.id);
    const base = activeStory.views || [];
    const fromDb = dbStory?.views || [];
    return Array.from(new Set([...base, ...fromDb])).filter((id) => id !== activeStory.userId);
  }, [activeStory?.id, activeStory?.userId, activeStory?.views]);

  // Resolve user info for each viewer
  const viewerUsers = useMemo(() => {
    return currentViews.map((userId) => {
      const found = users.find((u) => u.id === userId);
      if (found) return found;
      return {
        id: userId,
        name: userId === currentUser.id ? currentUser.name : 'FRIENDS CHAT User',
        username: userId === currentUser.id ? currentUser.username : 'user',
        avatar: userId === currentUser.id ? currentUser.avatar : '',
        isOnline: false,
      };
    });
  }, [currentViews, users, currentUser]);

  useEffect(() => {
    if (!activeStory) return;
    if (activeStory.userId !== currentUser.id && !activeStory.views.includes(currentUser.id)) {
      db.markStoryViewed(activeStory.id, currentUser.id);
      onStoriesChange();
    }
  }, [activeStory?.id, activeStory?.userId, currentUser.id]);

  const handleNext = () => {
    setConfirmDelete(false);
    setShowViewers(false);
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    setConfirmDelete(false);
    setShowViewers(false);
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  };

  // Auto progress timer for image & text stories (paused when viewers panel or reply input is active)
  useEffect(() => {
    if (initialIndex === null || !activeStory || isPaused || isTypingReply || confirmDelete || showViewers) return;
    if (activeStory.mediaType === 'video') {
      setProgress(50);
      return;
    }

    const durationMs = 5000;
    const stepMs = 50;
    const increment = (stepMs / durationMs) * 100;

    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 100 ? 100 : Math.min(100, prev + increment)));
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [initialIndex, activeStory?.id, activeStory?.mediaType, isPaused, isTypingReply, confirmDelete, showViewers]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Advance to next story or close when progress reaches 100 (outside state updater)
  useEffect(() => {
    if (initialIndex === null || !activeStory || activeStory.mediaType === 'video') return;
    if (progress < 100) return;

    if (currentIndex < stories.length - 1) {
      setCurrentIndex((idx) => idx + 1);
      setProgress(0);
    } else {
      onCloseRef.current();
    }
  }, [progress, initialIndex, activeStory?.id, activeStory?.mediaType, currentIndex, stories.length]);

  // Keyboard shortcuts
  useEffect(() => {
    if (initialIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [initialIndex, currentIndex, stories.length]);

  if (initialIndex === null || !activeStory) return null;

  const isOwner = activeStory.userId === currentUser.id;

  const handleDelete = () => {
    db.deleteStory(activeStory.id);
    setConfirmDelete(false);
    onStoriesChange();
    if (stories.length <= 1) {
      onClose();
    } else if (currentIndex >= stories.length - 1) {
      setCurrentIndex(Math.max(0, currentIndex - 1));
      setProgress(0);
    } else {
      setProgress(0);
    }
  };

  const sendStoryReply = (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || isOwner) return;
    const convId = startConversation(activeStory.userId);
    if (!convId) return;
    const storySnippet = activeStory.caption || activeStory.text || 'your story';
    const formatted = `Replied to story (${storySnippet.slice(0, 32)}): ${clean}`;
    sendMessage(convId, formatted);
    setReplyText('');
    setIsTypingReply(false);
    setReplyFeedback('Sent to Messenger!');
    window.setTimeout(() => {
      setReplyFeedback((prev) => (prev === 'Sent to Messenger!' ? '' : prev));
    }, 2200);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      {/* Left Arrow (desktop) */}
      {currentIndex > 0 && (
        <button
          type="button"
          onClick={handlePrev}
          className="hidden sm:flex absolute left-6 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors z-20"
          title="Previous story"
        >
          <ChevronLeft size={26} />
        </button>
      )}

      {/* Story Card */}
      <div className="relative w-full max-w-[420px] h-[88vh] max-h-[760px] rounded-2xl overflow-hidden bg-black shadow-2xl border border-white/10 flex flex-col">
        {/* Progress Bars */}
        <div className="absolute top-3 left-3 right-3 z-20 flex gap-1">
          {stories.map((s, idx) => (
            <div key={s.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-75"
                style={{
                  width:
                    idx < currentIndex
                      ? '100%'
                      : idx === currentIndex
                      ? `${progress}%`
                      : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* Top Bar */}
        <div className="absolute top-6 left-3 right-3 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar
              src={activeStory.authorAvatar}
              alt={activeStory.authorName}
              className="w-9 h-9 rounded-full border-2 border-white shadow"
              iconSize={18}
            />
            <div className="min-w-0">
              <p className="text-white text-sm font-bold truncate drop-shadow">
                {activeStory.authorName}
              </p>
              <p className="text-white/80 text-[11px] drop-shadow">
                {formatTimeAgo(activeStory.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setIsPaused(true);
                  setShowViewers((prev) => !prev);
                }}
                className="px-2.5 py-1 rounded-full bg-blue-600/85 hover:bg-blue-600 text-white flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer shadow-sm"
                title="See who viewed your story"
              >
                <Eye size={13} />
                <span>{currentViews.length}</span>
                <span className="hidden sm:inline font-normal text-[11px] opacity-90">Viewers</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
              title={isPaused ? 'Play' : 'Pause'}
            >
              {isPaused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setConfirmDelete((prev) => !prev)}
                className="w-8 h-8 rounded-full bg-black/40 hover:bg-red-600/80 text-white flex items-center justify-center transition-colors"
                title="Delete story"
              >
                <Trash2 size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Confirm Delete Banner */}
        {confirmDelete && (
          <div className="absolute top-20 left-4 right-4 z-30 bg-gray-900/95 border border-white/20 rounded-xl p-3 flex items-center justify-between gap-2 shadow-xl">
            <span className="text-xs text-white font-medium">Delete this story?</span>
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
                onClick={handleDelete}
                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {/* Top gradient scrim for readability */}
        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/70 to-transparent pointer-events-none z-10" />

        {/* Story Media */}
        <div className="flex-1 w-full h-full relative">
          <StoryMedia
            story={activeStory}
            mode="full"
            isPaused={isPaused || isTypingReply || confirmDelete || showViewers}
            onVideoEnded={handleNext}
          />

          {/* Mobile / Click Navigation Zones (disabled while viewing viewers list) */}
          {!showViewers && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous story"
                className="absolute inset-y-20 left-0 w-1/3 z-10 cursor-pointer"
              />
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next story"
                className="absolute inset-y-20 right-0 w-1/3 z-10 cursor-pointer"
              />
            </>
          )}
        </div>

        {/* Bottom Caption, Reply & Views */}
        <div className="absolute bottom-0 inset-x-0 z-20 p-4 pt-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-2.5">
          {activeStory.caption && (
            <p className="text-white text-sm text-center font-medium drop-shadow">
              {activeStory.caption}
            </p>
          )}

          {replyFeedback && (
            <div className="mx-auto w-fit px-3 py-1 rounded-full bg-emerald-600/90 text-white text-[11px] font-bold flex items-center gap-1 shadow">
              <Check size={12} />
              {replyFeedback}
            </div>
          )}

          {!isOwner && (
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-2">
                {['❤️', '😂', '😮', '🔥', '👏'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => sendStoryReply(emoji)}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 active:scale-95 text-lg flex items-center justify-center transition-all cursor-pointer backdrop-blur-xs"
                    title={`React ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendStoryReply(replyText);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onFocus={() => setIsTypingReply(true)}
                  onBlur={() => setIsTypingReply(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${activeStory.authorName.split(' ')[0]}...`}
                  className="flex-1 bg-white/15 focus:bg-white/25 text-white placeholder-white/70 text-xs px-3.5 py-2.5 rounded-full border border-white/25 outline-none backdrop-blur-xs"
                />
                {replyText.trim() && (
                  <button
                    type="submit"
                    aria-label="Send story reply"
                    className="w-9 h-9 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 cursor-pointer shadow"
                  >
                    <Send size={15} />
                  </button>
                )}
              </form>
            </div>
          )}

          <div className="flex items-center justify-between text-white/90 text-xs">
            {isOwner ? (
              <button
                type="button"
                onClick={() => {
                  setIsPaused(true);
                  setShowViewers((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/85 backdrop-blur-md text-white border border-white/20 transition-all cursor-pointer shadow-md group"
                title="Click to see who viewed this story"
              >
                <Eye size={14} className="text-blue-400 group-hover:scale-110 transition-transform" />
                <span className="font-semibold text-xs">
                  {currentViews.length} {currentViews.length === 1 ? 'view' : 'views'}
                </span>
                {viewerUsers.length > 0 && (
                  <div className="flex -space-x-1.5 ml-1">
                    {viewerUsers.slice(0, 3).map((v) => (
                      <Avatar
                        key={v.id}
                        src={v.avatar}
                        alt={v.name}
                        className="w-4 h-4 rounded-full border border-white/60"
                        iconSize={8}
                      />
                    ))}
                  </div>
                )}
                <ChevronUp
                  size={13}
                  className={`text-white/70 transition-transform ${showViewers ? 'rotate-180' : ''}`}
                />
              </button>
            ) : (
              <span />
            )}
            <span className="text-white/70 tabular-nums">
              {currentIndex + 1} / {stories.length}
            </span>
          </div>
        </div>

        {/* Story Viewers Bottom Sheet Drawer (Owner Only) */}
        {isOwner && showViewers && (
          <div className="absolute inset-x-0 bottom-0 z-40 max-h-[72%] bg-gray-900/95 backdrop-blur-md rounded-t-2xl border-t border-white/20 flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-200">
            {/* Sheet Header */}
            <div className="p-3.5 pb-2.5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-blue-600/30 text-blue-400 flex items-center justify-center">
                  <Eye size={15} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                    Story Viewers
                    <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                      {currentViews.length}
                    </span>
                  </h4>
                  <p className="text-[10px] text-gray-400">
                    {currentViews.length === 1
                      ? '1 person viewed this story'
                      : `${currentViews.length} people viewed this story`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowViewers(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Close viewers"
              >
                <X size={15} />
              </button>
            </div>

            {/* Viewers List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-72">
              {viewerUsers.length === 0 ? (
                <div className="text-center py-6 px-4 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-white/5 mx-auto flex items-center justify-center text-gray-400">
                    <Eye size={20} />
                  </div>
                  <p className="text-xs font-semibold text-gray-200">Wala pang nag-view</p>
                  <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
                    Kapag may nag-click o nag-view sa story na ito, makikita mo dito ang kanilang pangalan at profile.
                  </p>
                </div>
              ) : (
                viewerUsers.map((viewer) => {
                  const isMe = viewer.id === currentUser.id;
                  const isStoryAuthor = viewer.id === activeStory.userId;

                  return (
                    <div
                      key={viewer.id}
                      className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
                    >
                      <div
                        className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                        onClick={() => {
                          const target = users.find((u) => u.id === viewer.id);
                          if (target) {
                            setSelectedProfileUser(target);
                            setActiveTab('profile');
                            onClose();
                          }
                        }}
                      >
                        <div className="relative shrink-0">
                          <Avatar
                            src={viewer.avatar}
                            alt={viewer.name}
                            className="w-9 h-9 rounded-full border border-white/20"
                            iconSize={16}
                          />
                          {viewer.isOnline && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-gray-900" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-white truncate hover:underline">
                              {viewer.name}
                            </p>
                            {isMe && (
                              <span className="text-[9px] font-semibold px-1 py-0.2 rounded bg-blue-500/30 text-blue-300 border border-blue-400/30">
                                You
                              </span>
                            )}
                            {isStoryAuthor && (
                              <span className="text-[9px] font-semibold px-1 py-0.2 rounded bg-purple-500/30 text-purple-300 border border-purple-400/30">
                                Author
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-400 truncate">
                            @{viewer.username || 'user'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isMe && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const convId = startConversation(viewer.id);
                              if (convId) {
                                setActiveConversationId(convId);
                                setActiveTab('messenger');
                                onClose();
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare size={11} />
                            <span>Chat</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const target = users.find((u) => u.id === viewer.id);
                            if (target) {
                              setSelectedProfileUser(target);
                              setActiveTab('profile');
                              onClose();
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Profile
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Arrow (desktop) */}
      {currentIndex < stories.length - 1 && (
        <button
          type="button"
          onClick={handleNext}
          className="hidden sm:flex absolute right-6 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white items-center justify-center transition-colors z-20"
          title="Next story"
        >
          <ChevronRight size={26} />
        </button>
      )}
    </div>
  );
}
