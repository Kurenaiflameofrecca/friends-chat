import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ThumbsUp, X, MessageCircle, UserPlus, UserCheck, Clock } from 'lucide-react';
import { Post, ReactionType, User } from '../types';
import { useAuth } from '../context/AuthContext';
import { ReactionIcon } from './ReactionIcons';

export interface ReactionOption {
  type: ReactionType;
  emoji: string;
  label: string;
  textColor: string;
  activeBg: string;
  borderColor: string;
  hoverAnimClass: string;
}

export const REACTIONS: ReactionOption[] = [
  {
    type: 'like',
    emoji: '👍',
    label: 'Like',
    textColor: 'text-blue-600 dark:text-blue-400',
    activeBg: 'bg-blue-50 dark:bg-blue-900/30',
    borderColor: 'border-blue-600',
    hoverAnimClass: 'animate-reaction-like',
  },
  {
    type: 'love',
    emoji: '❤️',
    label: 'Heart',
    textColor: 'text-rose-600 dark:text-rose-400',
    activeBg: 'bg-rose-50 dark:bg-rose-900/30',
    borderColor: 'border-rose-500',
    hoverAnimClass: 'animate-reaction-love',
  },
  {
    type: 'haha',
    emoji: '😂',
    label: 'Funny',
    textColor: 'text-amber-600 dark:text-amber-400',
    activeBg: 'bg-amber-50 dark:bg-amber-900/30',
    borderColor: 'border-amber-500',
    hoverAnimClass: 'animate-reaction-haha',
  },
  {
    type: 'wow',
    emoji: '😮',
    label: 'Wow',
    textColor: 'text-yellow-600 dark:text-yellow-400',
    activeBg: 'bg-yellow-50 dark:bg-yellow-900/30',
    borderColor: 'border-yellow-500',
    hoverAnimClass: 'animate-reaction-wow',
  },
  {
    type: 'sad',
    emoji: '😢',
    label: 'Sad',
    textColor: 'text-sky-600 dark:text-sky-400',
    activeBg: 'bg-sky-50 dark:bg-sky-900/30',
    borderColor: 'border-sky-500',
    hoverAnimClass: 'animate-reaction-sad',
  },
  {
    type: 'angry',
    emoji: '😡',
    label: 'Angry',
    textColor: 'text-orange-600 dark:text-orange-400',
    activeBg: 'bg-orange-50 dark:bg-orange-900/30',
    borderColor: 'border-orange-500',
    hoverAnimClass: 'animate-reaction-angry',
  },
];

export function getReactionOption(type: ReactionType): ReactionOption {
  return REACTIONS.find((r) => r.type === type) || REACTIONS[0];
}

export function getPostReactionsMap(post: Post): Record<string, ReactionType> {
  const map: Record<string, ReactionType> = { ...(post.reactions || {}) };
  for (const uid of post.likes || []) {
    if (!map[uid]) {
      map[uid] = 'like';
    }
  }
  return map;
}

export function getPostReactionSummary(post: Post) {
  const map = getPostReactionsMap(post);
  const counts: Partial<Record<ReactionType, number>> = {};

  for (const type of Object.values(map)) {
    counts[type] = (counts[type] || 0) + 1;
  }

  const breakdown = REACTIONS.filter((r) => (counts[r.type] || 0) > 0)
    .map((r) => ({ ...r, count: counts[r.type] || 0 }))
    .sort((a, b) => b.count - a.count);

  const total = Object.keys(map).length;
  const topReactions = breakdown.slice(0, 3);

  return { map, total, breakdown, topReactions };
}

interface ReactionButtonProps {
  post: Post;
  currentUserId: string;
  onReact: (reaction: ReactionType) => void;
  compact?: boolean;
}

export function ReactionButton({
  post,
  currentUserId,
  onReact,
  compact = false,
}: ReactionButtonProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [hoveredType, setHoveredType] = useState<ReactionType | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const showTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const longPressRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const reactionsMap = getPostReactionsMap(post);
  const currentReactionType = reactionsMap[currentUserId];
  const currentReaction = currentReactionType ? getReactionOption(currentReactionType) : null;

  const clearTimers = () => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (longPressRef.current !== null) window.clearTimeout(longPressRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showPicker) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [showPicker]);

  const handleMouseEnter = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    showTimerRef.current = window.setTimeout(() => {
      setShowPicker(true);
    }, 180);
  };

  const handleMouseLeave = () => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setShowPicker(false);
      setHoveredType(null);
    }, 280);
  };

  const handleTouchStart = () => {
    longPressTriggeredRef.current = false;
    longPressRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setShowPicker(true);
    }, 320);
  };

  const handleTouchEnd = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const triggerReaction = (type: ReactionType) => {
    setBurstKey((k) => k + 1);
    onReact(type);
  };

  const handleMainClick = () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    clearTimers();
    setShowPicker(false);
    triggerReaction(currentReactionType || 'like');
  };

  const handlePickReaction = (type: ReactionType) => {
    clearTimers();
    setShowPicker(false);
    setHoveredType(null);
    triggerReaction(type);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Elevated Frosted-Glass Floating Reaction Dock */}
      {showPicker && (
        <div
          className="animate-reaction-tray absolute bottom-full left-0 mb-2.5 z-40 flex items-center gap-1.5 px-2.5 py-2 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-gray-200/90 dark:border-gray-700 rounded-full shadow-[0_14px_38px_rgba(15,23,42,0.22)]"
          role="menu"
          aria-label="Choose a reaction"
        >
          {REACTIONS.map((reaction, idx) => {
            const isActive = currentReactionType === reaction.type;
            const isHovered = hoveredType === reaction.type;
            return (
              <button
                key={reaction.type}
                type="button"
                role="menuitem"
                onClick={() => handlePickReaction(reaction.type)}
                onMouseEnter={() => setHoveredType(reaction.type)}
                onMouseLeave={() => setHoveredType(null)}
                style={{ animationDelay: `${idx * 32}ms` }}
                className={`animate-reaction-item relative flex items-center justify-center w-11 h-11 rounded-full transition-transform duration-150 cursor-pointer focus:outline-none ${
                  isHovered ? 'scale-135 -translate-y-2.5 z-10' : 'hover:scale-125 hover:-translate-y-2'
                } ${isActive ? 'ring-2 ring-blue-500/50 bg-blue-50/70 dark:bg-gray-800' : ''}`}
                title={reaction.label}
              >
                <div className={isHovered ? reaction.hoverAnimClass : ''}>
                  <ReactionIcon type={reaction.type} size={36} className="drop-shadow-sm" />
                </div>
                {isHovered && (
                  <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gray-900/95 dark:bg-black text-white text-[11px] font-bold whitespace-nowrap pointer-events-none shadow-md">
                    {reaction.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Like / Active Reaction Button */}
      <button
        type="button"
        onClick={handleMainClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl font-semibold transition-all cursor-pointer select-none ${
          compact ? 'text-sm' : 'text-xs sm:text-sm'
        } ${
          currentReaction
            ? `${currentReaction.textColor} ${currentReaction.activeBg}`
            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
        }`}
        title="Click to Like, hover or hold for more reactions"
      >
        {currentReaction ? (
          <>
            <span key={burstKey} className="animate-reaction-burst inline-flex">
              <ReactionIcon type={currentReaction.type} size={20} className="drop-shadow-xs" />
            </span>
            <span>{currentReaction.label}</span>
          </>
        ) : (
          <>
            <ThumbsUp size={18} />
            <span>Like</span>
          </>
        )}
      </button>
    </div>
  );
}

interface ReactorEntry {
  userId: string;
  user: User | null;
  reaction: ReactionType;
  name: string;
}

export function ReactionSummary({ post }: { post: Post }) {
  const {
    currentUser,
    users,
    sendFriendRequest,
    acceptFriendRequest,
    followUser,
    startConversation,
    setActiveConversationId,
    setSelectedProfileUser,
    setActiveTab,
  } = useAuth();

  const [showModal, setShowModal] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | ReactionType>('all');
  const [showHoverTooltip, setShowHoverTooltip] = useState(false);

  const { map, total, breakdown, topReactions } = useMemo(
    () => getPostReactionSummary(post),
    [post]
  );

  const reactors: ReactorEntry[] = useMemo(() => {
    const entries = Object.entries(map).map(([userId, reaction]) => {
      const foundUser = users.find((u) => u.id === userId) || null;
      return {
        userId,
        user: foundUser,
        reaction,
        name: foundUser?.name || (userId === currentUser.id ? currentUser.name : 'FRIENDS CHAT User'),
      };
    });

    // Put current user first, then alphabetical
    return entries.sort((a, b) => {
      if (a.userId === currentUser.id) return -1;
      if (b.userId === currentUser.id) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [map, users, currentUser.id, currentUser.name]);

  const filteredReactors = useMemo(() => {
    if (selectedFilter === 'all') return reactors;
    return reactors.filter((r) => r.reaction === selectedFilter);
  }, [reactors, selectedFilter]);

  const summaryLabel = useMemo(() => {
    if (total === 0) return '';
    const meReacted = Boolean(map[currentUser.id]);
    const others = reactors.filter((r) => r.userId !== currentUser.id);

    if (total === 1) {
      return meReacted ? 'You' : reactors[0]?.name || '1';
    }
    if (meReacted && others.length === 1) {
      return `You and ${others[0].name}`;
    }
    if (meReacted && others.length > 1) {
      return `You and ${others.length} ${others.length === 1 ? 'other' : 'others'}`;
    }
    if (total === 2) {
      return `${reactors[0].name} and ${reactors[1].name}`;
    }
    return `${reactors[0].name} and ${total - 1} others`;
  }, [total, map, currentUser.id, reactors]);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  if (total === 0) {
    return <span className="text-xs text-gray-400">Be the first to react</span>;
  }

  const openModalWithFilter = (filter: 'all' | ReactionType) => {
    setSelectedFilter(filter);
    setShowHoverTooltip(false);
    setShowModal(true);
  };

  const handleOpenProfile = (user: User | null) => {
    if (!user) return;
    setShowModal(false);
    setSelectedProfileUser(user.id === currentUser.id ? null : user);
    setActiveTab('profile');
  };

  const handleMessage = (userId: string) => {
    const convId = startConversation(userId);
    setActiveConversationId(convId);
    setShowModal(false);
    setActiveTab('messenger');
  };

  return (
    <>
      <div
        className="relative"
        onMouseEnter={() => setShowHoverTooltip(true)}
        onMouseLeave={() => setShowHoverTooltip(false)}
      >
        <button
          type="button"
          onClick={() => openModalWithFilter('all')}
          className="flex items-center gap-2 hover:underline cursor-pointer group"
          title="Click to see who reacted"
        >
          <div className="flex items-center -space-x-1.5">
            {topReactions.map((r) => (
              <span
                key={r.type}
                className="inline-flex rounded-full ring-2 ring-white dark:ring-gray-800 shadow-xs transition-transform group-hover:scale-105"
              >
                <ReactionIcon type={r.type} size={20} />
              </span>
            ))}
          </div>
          <span className="text-xs text-gray-600 dark:text-gray-300 font-medium truncate max-w-[200px] sm:max-w-[260px]">
            {summaryLabel}
          </span>
        </button>

        {/* Quick Hover Tooltip showing who reacted */}
        {showHoverTooltip && !showModal && (
          <div className="hidden sm:block absolute left-0 bottom-full mb-2 z-30 bg-gray-900/95 dark:bg-black text-white rounded-xl shadow-xl px-3 py-2 min-w-[160px] max-w-[240px] pointer-events-none">
            <div className="space-y-1">
              {reactors.slice(0, 7).map((entry) => (
                <div key={entry.userId} className="flex items-center gap-2 text-[11px]">
                  <ReactionIcon type={entry.reaction} size={14} className="shrink-0" />
                  <span className="truncate font-medium">
                    {entry.userId === currentUser.id ? `${entry.name} (You)` : entry.name}
                  </span>
                </div>
              ))}
              {reactors.length > 7 && (
                <p className="text-[10px] text-gray-400 pt-0.5">
                  and {reactors.length - 7} more...
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Full "Who Reacted" Modal rendered in portal */}
      {showModal &&
        createPortal(
          <div
            onClick={() => setShowModal(false)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="People who reacted"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-modal-pop w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[80vh]"
            >
              {/* Modal Header with Reaction Filter Tabs */}
              <div className="flex items-center justify-between px-4 pt-3 border-b border-gray-200 dark:border-gray-800">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px">
                  <button
                    type="button"
                    onClick={() => setSelectedFilter('all')}
                    className={`px-3 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                      selectedFilter === 'all'
                        ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                        : 'border-transparent text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-t-lg'
                    }`}
                  >
                    All <span className="ml-0.5 text-xs opacity-80">{total}</span>
                  </button>

                  {breakdown.map((item) => {
                    const isActive = selectedFilter === item.type;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => setSelectedFilter(item.type)}
                        className={`flex items-center gap-1.5 px-2.5 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? `${item.borderColor} ${item.textColor}`
                            : 'border-transparent text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-t-lg'
                        }`}
                        title={item.label}
                      >
                        <ReactionIcon type={item.type} size={18} />
                        <span className="text-xs">{item.count}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-2 mb-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer shrink-0"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Reactors List */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {filteredReactors.length === 0 ? (
                  <p className="text-center text-sm text-gray-400 py-8">No reactions in this category yet.</p>
                ) : (
                  filteredReactors.map((entry) => {
                    const isMe = entry.userId === currentUser.id;
                    const isFriend = entry.user ? currentUser.friends.includes(entry.user.id) : false;
                    const hasSentReq = entry.user
                      ? currentUser.sentRequests.includes(entry.user.id) || entry.user.friendRequests.includes(currentUser.id)
                      : false;
                    const hasReceivedReq = entry.user ? currentUser.friendRequests.includes(entry.user.id) : false;
                    const opt = getReactionOption(entry.reaction);

                    return (
                      <div
                        key={entry.userId}
                        className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/70 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenProfile(entry.user)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                        >
                          <div className="relative shrink-0">
                            {entry.user?.avatar ? (
                              <img
                                src={entry.user.avatar}
                                alt={entry.name}
                                className="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-gray-700"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 font-bold flex items-center justify-center text-sm">
                                {entry.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-white dark:ring-gray-900 shadow-xs">
                              <ReactionIcon type={entry.reaction} size={18} />
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate group-hover:underline">
                              {entry.name}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate flex items-center gap-1.5">
                              <span>{isMe ? 'You' : entry.user ? `@${entry.user.username}` : 'Member'}</span>
                              <span>•</span>
                              <span className={`font-semibold ${opt.textColor}`}>{opt.label}</span>
                            </p>
                          </div>
                        </button>

                        {/* Contextual Action Button */}
                        <div className="shrink-0">
                          {isMe ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 text-xs font-semibold">
                              You
                            </span>
                          ) : !entry.user ? null : entry.user.isFounder ? (
                            <button
                              type="button"
                              onClick={() => followUser(entry.user!.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                (entry.user.followers || []).includes(currentUser.id) ||
                                (currentUser.following || []).includes(entry.user.id)
                                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                  : 'bg-blue-600 hover:bg-blue-700 text-white'
                              }`}
                            >
                              {(entry.user.followers || []).includes(currentUser.id) ||
                              (currentUser.following || []).includes(entry.user.id)
                                ? 'Following'
                                : 'Follow'}
                            </button>
                          ) : isFriend ? (
                            <button
                              type="button"
                              onClick={() => handleMessage(entry.user!.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-900/30 dark:hover:text-blue-400 text-gray-800 dark:text-gray-200 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <MessageCircle size={14} />
                              Message
                            </button>
                          ) : hasReceivedReq ? (
                            <button
                              type="button"
                              onClick={() => acceptFriendRequest(entry.user!.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <UserCheck size={14} />
                              Accept
                            </button>
                          ) : hasSentReq ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-400 text-xs font-semibold">
                              <Clock size={13} />
                              Sent
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => sendFriendRequest(entry.user!.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <UserPlus size={14} />
                              Add Friend
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
