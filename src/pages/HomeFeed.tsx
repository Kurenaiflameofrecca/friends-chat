import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Image as ImageIcon,
  BarChart3,
  Video,
  MessageCircle,
  Share2,
  Globe,
  Users,
  Lock,
  Send,
  Trash2,
  Plus,
  Play,
  Bookmark,
  Heart,
  Sparkles,
  X,
  Check,
  RefreshCw,
  Radio,
  Eye,
  Pin,
  ArrowUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import {
  LiveStreamSession,
  applyCloudLiveStreams,
  canManageLiveStream,
  canViewLiveStream,
  formatViewsCount,
  useLiveStreams,
} from '../utils/liveStore';
import { ReactionButton, ReactionSummary } from '../components/ReactionPicker';
import { getUserSettings } from '../utils/settingsStore';
import { Avatar } from '../components/Avatar';
import { LivePostEmbed, isLiveRecapPost } from '../components/LivePostEmbed';
import { PostOptionsMenu } from '../components/PostOptionsMenu';
import { CreateStoryModal } from '../components/CreateStoryModal';
import { StoryViewerModal, StoryMedia } from '../components/StoryViewerModal';
import { SharedPostCard } from '../components/SharedPostCard';
import { SharePostModal } from '../components/SharePostModal';
import { FounderBadge } from '../components/FounderBadge';
import { PollCard } from '../components/PollCard';
import { PostMediaGallery } from '../components/PostMediaGallery';
import { getPostMediaItems, postHasMedia } from '../utils/postMedia';
import { formatRelativeTime, getPostBgTheme } from '../utils/postStyles';
import { CreatePostMode } from '../components/CreatePostModal';
import { Post } from '../types';

type FeedFilter = 'all' | 'friends' | 'photos' | 'polls' | 'saved';

export function HomeFeed({ onOpenCreatePost }: { onOpenCreatePost: (mode?: CreatePostMode) => void }) {
  const {
    currentUser,
    users,
    posts,
    comments,
    reactToPost,
    voteOnPoll,
    addComment,
    likeComment,
    deleteComment,
    updateUserProfile,
    updateStatusNote,
    setSelectedProfileUser,
    setActiveTab,
    openLiveStream,
    removeLiveBroadcast,
    startConversation,
    setActiveConversationId,
    isRefreshingFeed,
    feedRefreshNonce,
    refreshHomeFeed,
  } = useAuth();

  const [commentInputs, setCommentInputs] = useState<{ [postId: string]: string }>({});
  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [sharedFeedbackPostId, setSharedFeedbackPostId] = useState<string | null>(null);
  const [stories, setStories] = useState(() => db.getStories());
  const [showCreateStory, setShowCreateStory] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [confirmDeleteLiveId, setConfirmDeleteLiveId] = useState<string | null>(null);

  const [editingNote, setEditingNote] = useState(false);
  const [noteInput, setNoteInput] = useState(currentUser.statusNote || '');
  const commentInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const syncLivesFromServer = useCallback(async () => {
    try {
      const res = await fetch(`/api/cloud/data?_=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        liveStreams?: LiveStreamSession[];
        deletedItemIds?: string[];
      };
      if (Array.isArray(data?.liveStreams)) {
        applyCloudLiveStreams(data.liveStreams, data.deletedItemIds);
      }
    } catch {
      // Ignore transient network error
    }
  }, []);

  useEffect(() => {
    void syncLivesFromServer();
  }, [syncLivesFromServer]);

  const refreshStories = useCallback(() => {
    setStories(db.getStories());
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_stories') {
        refreshStories();
      }
    };
    const handleCloud = () => refreshStories();
    window.addEventListener('storage', handleStorage);
    window.addEventListener('fc-cloud-updated', handleCloud);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('fc-cloud-updated', handleCloud);
    };
  }, [refreshStories]);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 700);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (feedRefreshNonce > 0) {
      refreshStories();
      void syncLivesFromServer();
    }
  }, [feedRefreshNonce, refreshStories, syncLivesFromServer]);

  const userSettings = getUserSettings(currentUser.id);
  const blockedIds = userSettings.blockedUserIds;
  const savedSet = new Set(currentUser.savedPosts || []);
  const liveStreams = useLiveStreams();

  const activeLives = useMemo(() => {
    return liveStreams.filter(
      (s) => s.status === 'live' && !blockedIds.includes(s.hostId) && canViewLiveStream(s, currentUser)
    );
  }, [liveStreams, blockedIds, currentUser]);

  const friendNotes = useMemo(() => {
    return users.filter(
      (u) =>
        u.id !== currentUser.id &&
        !blockedIds.includes(u.id) &&
        (currentUser.friends.includes(u.id) || Boolean(u.statusNote)) &&
        Boolean(u.statusNote?.trim())
    );
  }, [users, currentUser.id, currentUser.friends, blockedIds]);

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (blockedIds.includes(p.userId)) return false;
      if (p.privacy === 'only_me' && p.userId !== currentUser.id) return false;
      if (
        p.privacy === 'friends' &&
        p.userId !== currentUser.id &&
        !currentUser.friends.includes(p.userId)
      ) {
        return false;
      }

      if (feedFilter === 'friends') {
        return p.userId === currentUser.id || currentUser.friends.includes(p.userId);
      }
      if (feedFilter === 'photos') {
        return postHasMedia(p);
      }
      if (feedFilter === 'polls') {
        return Boolean(p.poll);
      }
      if (feedFilter === 'saved') {
        return savedSet.has(p.id);
      }
      return true;
    });
  }, [posts, blockedIds, currentUser.id, currentUser.friends, feedFilter, savedSet]);

  const handleOpenShare = (post: Post) => {
    setSharingPost(post);
  };

  const handleToggleSave = (postId: string) => {
    const currentSaved = currentUser.savedPosts || [];
    const next = currentSaved.includes(postId)
      ? currentSaved.filter((id) => id !== postId)
      : [postId, ...currentSaved];
    updateUserProfile({ savedPosts: next });
  };

  const handleCommentSubmit = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = commentInputs[postId];
    if (text && text.trim()) {
      addComment(postId, text);
      setCommentInputs({ ...commentInputs, [postId]: '' });
    }
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    updateStatusNote(noteInput);
    setEditingNote(false);
  };

  return (
    <div className="max-w-2xl mx-auto py-4 px-2.5 sm:px-0 space-y-4">
      {isRefreshingFeed && (
        <div className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 text-xs font-bold shadow-2xs">
          <RefreshCw size={14} className="animate-spin" />
          <span>Refreshing News Feed...</span>
        </div>
      )}

      {/* Active Live Broadcasts Banner */}
      {activeLives.length > 0 && userSettings.liveShowBadgeOnFeed !== false && (
        <section className="bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 rounded-2xl p-3.5 text-white shadow-md space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping shrink-0" />
              <Radio size={16} className="shrink-0" />
              <h3 className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
                Happening Live Now ({activeLives.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => openLiveStream(activeLives[0].id)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 transition-colors cursor-pointer shrink-0"
            >
              Watch Now
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            {activeLives.map((s) => {
              const hostUser = users.find((u) => u.id === s.hostId);
              const hostName = hostUser?.name || s.hostName;
              const hostAvatar = hostUser?.avatar ?? s.hostAvatar;
              const views = Math.max(s.views || 0, s.viewerCount || 1);
              const canManage = canManageLiveStream(s, currentUser);
              const isConfirming = confirmDeleteLiveId === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => {
                    if (isConfirming) return;
                    openLiveStream(s.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isConfirming) openLiveStream(s.id);
                    }
                  }}
                  className="relative flex items-center gap-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/20 rounded-xl p-2 pr-9 text-left transition-all cursor-pointer shrink-0 min-w-[215px] max-w-[82vw] sm:max-w-[300px]"
                >
                  <div className="relative shrink-0">
                    <Avatar
                      src={hostAvatar}
                      alt={hostName}
                      className="w-11 h-11 rounded-full ring-2 ring-white"
                      iconSize={20}
                    />
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded bg-red-600 border border-white text-[9px] font-extrabold uppercase leading-tight">
                      LIVE
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-white truncate">
                      {s.title || `${hostName} is Live`}
                    </p>
                    <p className="text-[11px] text-rose-100 truncate">
                      {hostName}
                    </p>
                    <p className="text-[10px] text-white/85 flex items-center gap-1 mt-0.5 tabular-nums">
                      <Eye size={10} />
                      <span>{formatViewsCount(views)}</span>
                    </p>
                  </div>
                  {canManage && (
                    <div
                      className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteLiveId(null);
                              removeLiveBroadcast(s.id);
                            }}
                            className="px-2 py-0.5 rounded-md bg-white text-red-600 hover:bg-red-50 text-[10px] font-extrabold shadow cursor-pointer"
                            title="Confirm delete live"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLiveId(null)}
                            className="p-0.5 rounded-md bg-black/40 hover:bg-black/60 text-white cursor-pointer"
                            title="Cancel"
                          >
                            <X size={12} />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLiveId(s.id)}
                          className="p-1.5 rounded-lg bg-black/25 hover:bg-black/45 text-white/90 hover:text-white transition-colors cursor-pointer"
                          title="Delete live broadcast"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Stories Bar */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        {/* Create Story Card */}
        <button
          type="button"
          onClick={() => setShowCreateStory(true)}
          className="relative shrink-0 w-[calc(25%-7px)] min-w-[112px] h-44 sm:h-52 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col group cursor-pointer hover:shadow-md hover:border-blue-400 dark:hover:border-blue-600 transition-all text-left"
        >
          <div className="w-full h-3/5 bg-slate-200 dark:bg-slate-800 relative overflow-hidden">
            <Avatar
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-full h-full rounded-none group-hover:scale-105 transition-transform duration-300"
              iconSize={40}
            />
          </div>
          <div className="w-full h-2/5 relative bg-white dark:bg-slate-900 flex flex-col items-center justify-end pb-2.5">
            <div className="absolute -top-4 w-9 h-9 bg-blue-600 group-hover:bg-blue-700 rounded-full border-4 border-white dark:border-slate-900 flex items-center justify-center text-white shadow transition-colors">
              <Plus size={18} />
            </div>
            <span className="font-bold text-xs text-slate-900 dark:text-white mt-2">Create Story</span>
          </div>
        </button>

        {/* Story Cards */}
        {stories.map((story, idx) => {
          const isViewed = story.views.includes(currentUser.id);
          const storyUser = users.find((u) => u.id === story.userId);
          const storyAvatar = storyUser?.avatar ?? story.authorAvatar;
          const storyName = storyUser?.name ?? story.authorName;
          return (
            <button
              type="button"
              key={story.id}
              onClick={() => setActiveStoryIndex(idx)}
              className="relative shrink-0 w-[calc(25%-7px)] min-w-[112px] h-44 sm:h-52 rounded-2xl overflow-hidden shadow-xs group cursor-pointer hover:shadow-md transition-all text-left bg-slate-900"
            >
              <StoryMedia story={story} mode="thumbnail" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/75 pointer-events-none" />
              <div
                className={`absolute top-2.5 left-2.5 w-9 h-9 rounded-full p-0.5 shadow ${
                  isViewed ? 'bg-slate-400/80' : 'bg-blue-600'
                }`}
              >
                <Avatar
                  src={storyAvatar}
                  alt={storyName}
                  className="w-full h-full rounded-full"
                  iconSize={16}
                />
              </div>
              {story.mediaType === 'video' && (
                <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center">
                  <Play size={11} className="fill-white ml-0.5" />
                </div>
              )}
              <span className="absolute bottom-2.5 left-2.5 right-2.5 text-white font-semibold text-xs drop-shadow truncate">
                {story.userId === currentUser.id ? 'Your Story' : storyName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Status Notes Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 shadow-2xs">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Sparkles size={13} className="text-blue-600 dark:text-blue-400" />
            Quick Notes
          </span>
          {!editingNote && (
            <button
              type="button"
              onClick={() => {
                setNoteInput(currentUser.statusNote || '');
                setEditingNote(true);
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {currentUser.statusNote ? 'Edit your note' : '+ Share a thought'}
            </button>
          )}
        </div>

        {editingNote ? (
          <form onSubmit={handleSaveNote} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={90}
              autoFocus
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="What are you up to right now?"
              className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Check size={13} />
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingNote(false)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-0.5">
            {/* Current User Note */}
            <button
              type="button"
              onClick={() => {
                setNoteInput(currentUser.statusNote || '');
                setEditingNote(true);
              }}
              className="flex items-center gap-2 shrink-0 pr-3 py-1 pl-1 rounded-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 hover:border-blue-400 transition-colors cursor-pointer max-w-[210px]"
            >
              <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-7 h-7 rounded-full shrink-0" iconSize={14} />
              <span className="text-xs text-slate-700 dark:text-slate-200 truncate font-medium">
                {currentUser.statusNote ? currentUser.statusNote : 'Leave a note...'}
              </span>
            </button>

            {/* Friends' Notes */}
            {friendNotes.map((friend) => (
              <button
                key={friend.id}
                type="button"
                onClick={() => {
                  const convId = startConversation(friend.id);
                  if (convId) {
                    setActiveConversationId(convId);
                    setActiveTab('messenger');
                  }
                }}
                title={`Reply to ${friend.name}`}
                className="flex items-center gap-2 shrink-0 pr-3 py-1 pl-1 rounded-full bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50 hover:border-blue-400 transition-colors cursor-pointer max-w-[220px]"
              >
                <Avatar src={friend.avatar} alt={friend.name} className="w-7 h-7 rounded-full shrink-0" iconSize={14} />
                <div className="text-left min-w-0">
                  <span className="text-[11px] font-bold text-slate-900 dark:text-white block truncate leading-tight">
                    {friend.name.split(' ')[0]}
                  </span>
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 block truncate leading-tight">
                    {friend.statusNote}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Create Post Box */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-11 h-11 rounded-full shrink-0" />
          <button
            type="button"
            onClick={() => onOpenCreatePost('default')}
            className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-slate-500 dark:text-slate-400 text-left px-4 py-2.5 rounded-full font-medium text-sm transition-colors cursor-pointer"
          >
            What&apos;s on your mind, {currentUser.name.split(' ')[0]}?
          </button>
        </div>

        <hr className="border-slate-100 dark:border-slate-800" />

        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className="flex items-center justify-center gap-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-rose-600 dark:text-rose-400 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Video size={18} />
            Live Video
          </button>
          <button
            type="button"
            onClick={() => onOpenCreatePost('media')}
            className="flex items-center justify-center gap-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-emerald-600 dark:text-emerald-400 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <ImageIcon size={18} />
            Photo / Video
          </button>
          <button
            type="button"
            onClick={() => onOpenCreatePost('poll')}
            className="flex items-center justify-center gap-2 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-blue-600 dark:text-blue-400 font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <BarChart3 size={18} />
            Poll / Mood
          </button>
        </div>
      </div>

      {/* Feed Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: 'All Posts' },
            { id: 'friends', label: 'Friends' },
            { id: 'photos', label: 'Media' },
            { id: 'polls', label: 'Polls' },
            { id: 'saved', label: 'Saved' },
          ] as { id: FeedFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFeedFilter(tab.id)}
            className={`flex-1 min-w-[74px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              feedFilter === tab.id
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void refreshHomeFeed()}
          disabled={isRefreshingFeed}
          title="Refresh News Feed"
          aria-label="Refresh News Feed"
          className="px-2.5 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shrink-0 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw size={14} className={isRefreshingFeed ? 'animate-spin text-blue-600' : ''} />
        </button>
      </div>

      {/* Posts Stream */}
      {visiblePosts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {feedFilter === 'saved'
              ? 'No saved posts yet.'
              : feedFilter === 'polls'
              ? 'No community polls yet.'
              : 'No posts match this filter yet.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {feedFilter === 'saved'
              ? 'Tap the bookmark icon on any post to keep it here.'
              : 'Create a new post, photo, or poll to get the conversation going.'}
          </p>
          {feedFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setFeedFilter('all')}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              Show All Posts
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const postComments = comments.filter((c) => c.postId === post.id);
            const isSaved = savedSet.has(post.id);
            const mediaList = getPostMediaItems(post);
            const bgTheme = mediaList.length === 0 && !post.sharedPost && !isLiveRecapPost(post) ? getPostBgTheme(post.bgStyle) : undefined;
            const liveAuthor = users.find((u) => u.id === post.userId || u.id === post.author.id) || post.author;

            return (
              <article
                key={post.id}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 overflow-visible"
              >
                {post.isPinned && (
                  <div className="px-4 pt-2.5 pb-0 flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    <Pin size={12} className="fill-current" />
                    Pinned announcement
                  </div>
                )}
                {/* Post Header */}
                <div className="flex items-center justify-between p-4 pb-2">
                  <div
                    onClick={() => {
                      const authorUser = users.find((u) => u.id === post.author.id || u.id === post.userId);
                      if (authorUser) setSelectedProfileUser(authorUser);
                      setActiveTab('profile');
                    }}
                    className="flex items-center gap-3 cursor-pointer group min-w-0"
                  >
                    <Avatar src={liveAuthor.avatar} alt={liveAuthor.name} className="w-10 h-10 rounded-full shrink-0" />
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5 flex-wrap">
                        <span className="group-hover:underline truncate">{liveAuthor.name}</span>
                        {(post.author.id === currentUser.id || post.userId === currentUser.id) &&
                          currentUser.isFounder && <FounderBadge size="xs" />}
                        {post.feeling && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            is feeling <span className="font-semibold text-slate-700 dark:text-slate-200">{post.feeling}</span>
                          </span>
                        )}
                        {post.sharedPost && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            shared <span className="font-semibold text-slate-800 dark:text-slate-200">{post.sharedPost.author.name}</span>&apos;s post
                          </span>
                        )}
                      </h4>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <span>{formatRelativeTime(post.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        {post.privacy === 'friends' ? (
                          <span title="Friends" className="inline-flex">
                            <Users size={12} />
                          </span>
                        ) : post.privacy === 'only_me' ? (
                          <span title="Only Me" className="inline-flex">
                            <Lock size={12} />
                          </span>
                        ) : (
                          <span title="Public" className="inline-flex">
                            <Globe size={12} />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleSave(post.id)}
                      title={isSaved ? 'Remove bookmark' : 'Save post'}
                      aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        isSaved
                          ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      <Bookmark size={17} className={isSaved ? 'fill-current' : ''} />
                    </button>
                    <PostOptionsMenu post={post} />
                  </div>
                </div>

                {/* Post Content (supports Colored Status Card) */}
                {post.content && (
                  bgTheme ? (
                    <div className={`mx-4 my-2 rounded-2xl px-6 py-10 text-center font-display font-bold text-xl sm:text-2xl text-white shadow-inner ${bgTheme.className}`}>
                      {post.content}
                    </div>
                  ) : (
                    <div className="px-4 py-2 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {post.content}
                    </div>
                  )
                )}

                {/* Interactive Poll */}
                {post.poll && (
                  <PollCard
                    poll={post.poll}
                    currentUserId={currentUser.id}
                    onVote={(idx) => voteOnPoll(post.id, idx)}
                  />
                )}

                {/* Embedded Shared Post OR Live Replay OR Multi-Photo/Video Gallery */}
                {post.sharedPost ? (
                  <SharedPostCard sharedPost={post.sharedPost} />
                ) : isLiveRecapPost(post) ? (
                  <LivePostEmbed post={post} />
                ) : (
                  mediaList.length > 0 && (
                    <PostMediaGallery
                      items={mediaList}
                      altPrefix={post.content ? post.content.slice(0, 60) : `${post.author.name}'s post`}
                    />
                  )
                )}

                {/* Stats Bar */}
                <div className="flex items-center justify-between px-4 py-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 tabular-nums">
                  <ReactionSummary post={post} />
                  <div className="flex items-center gap-3">
                    <span>{postComments.length} comments</span>
                    <span>{post.sharesCount} shares</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-3 px-2 py-1 border-b border-slate-100 dark:border-slate-800">
                  <ReactionButton
                    post={post}
                    currentUserId={currentUser.id}
                    onReact={(reaction) => reactToPost(post.id, reaction)}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      const el = commentInputRefs.current[post.id];
                      if (el) {
                        el.focus();
                        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }
                    }}
                    className="flex items-center justify-center gap-2 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    <MessageCircle size={18} />
                    Comment
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenShare(post)}
                    className={`flex items-center justify-center gap-2 py-2 rounded-xl font-semibold text-xs sm:text-sm transition-colors cursor-pointer ${
                      sharedFeedbackPostId === post.id
                        ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Share2 size={18} />
                    {sharedFeedbackPostId === post.id ? 'Shared!' : 'Share'}
                  </button>
                </div>

                {/* Comments Section */}
                <div className="p-3 space-y-3 bg-slate-50/60 dark:bg-slate-950/40 rounded-b-2xl">
                  {/* Comment Input */}
                  <form onSubmit={(e) => handleCommentSubmit(post.id, e)} className="flex items-center gap-2">
                    <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-8 h-8 rounded-full shrink-0" iconSize={16} />
                    <div className="flex-1 flex items-center bg-white dark:bg-slate-800 rounded-full px-3.5 py-1.5 border border-slate-200 dark:border-slate-700 focus-within:ring-2 focus-within:ring-blue-500/30">
                      <input
                        ref={(el) => {
                          commentInputRefs.current[post.id] = el;
                        }}
                        type="text"
                        placeholder="Write a comment..."
                        value={commentInputs[post.id] || ''}
                        onChange={(e) => setCommentInputs({ ...commentInputs, [post.id]: e.target.value })}
                        className="w-full bg-transparent border-none outline-none text-xs text-slate-900 dark:text-white placeholder-slate-400"
                      />
                      <button
                        type="submit"
                        aria-label="Send comment"
                        className="text-blue-600 dark:text-blue-400 hover:scale-110 transition-transform cursor-pointer"
                      >
                        <Send size={15} />
                      </button>
                    </div>
                  </form>

                  {/* Comment List */}
                  {postComments.length > 0 && (
                    <div className="space-y-2">
                      {postComments.map((comment) => {
                        const liveCommentAuthor = users.find((u) => u.id === comment.userId || u.id === comment.author.id) || comment.author;
                        const commentLikes = comment.likes || [];
                        const isCommentLiked = commentLikes.includes(currentUser.id);
                        const canDeleteComment =
                          comment.userId === currentUser.id ||
                          Boolean(currentUser.isFounder || currentUser.isAdmin);

                        return (
                          <div key={comment.id} className="flex items-start gap-2 group">
                            <Avatar
                              src={liveCommentAuthor.avatar}
                              alt={liveCommentAuthor.name}
                              className="w-7 h-7 rounded-full mt-1 shrink-0"
                              iconSize={14}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="inline-block max-w-full bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 rounded-2xl px-3 py-2 text-xs">
                                <span className="font-bold text-slate-900 dark:text-white block">
                                  {liveCommentAuthor.name}
                                </span>
                                <span className="text-slate-700 dark:text-slate-300 break-words">
                                  {comment.content}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 px-2 mt-1 text-[11px] text-slate-400">
                                <span>{formatRelativeTime(comment.createdAt)}</span>
                                <button
                                  type="button"
                                  onClick={() => likeComment(comment.id)}
                                  className={`inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer ${
                                    isCommentLiked
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'hover:text-slate-700 dark:hover:text-slate-200'
                                  }`}
                                >
                                  <Heart size={11} className={isCommentLiked ? 'fill-current' : ''} />
                                  {commentLikes.length > 0 ? commentLikes.length : 'Like'}
                                </button>
                                {canDeleteComment && (
                                  <button
                                    type="button"
                                    onClick={() => deleteComment(comment.id)}
                                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-red-500 transition-opacity inline-flex items-center gap-0.5 cursor-pointer"
                                    title="Delete comment"
                                  >
                                    <Trash2 size={11} />
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxImage}
            alt="Full size preview"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Story Modals */}
      <CreateStoryModal
        isOpen={showCreateStory}
        onClose={() => setShowCreateStory(false)}
        onCreated={refreshStories}
      />
      <StoryViewerModal
        stories={stories}
        initialIndex={activeStoryIndex}
        onClose={() => setActiveStoryIndex(null)}
        onStoriesChange={refreshStories}
      />

      {/* Share Post Modal */}
      <SharePostModal
        post={sharingPost}
        onClose={() => setSharingPost(null)}
        onShared={() => {
          if (sharingPost) {
            const id = sharingPost.id;
            setSharedFeedbackPostId(id);
            window.setTimeout(() => {
              setSharedFeedbackPostId((prev) => (prev === id ? null : prev));
            }, 2500);
          }
        }}
      />

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="fixed bottom-20 md:bottom-6 right-4 z-30 h-10 px-3.5 rounded-full bg-slate-900/90 dark:bg-white/95 text-white dark:text-slate-900 shadow-lg text-xs font-bold flex items-center gap-1.5 hover:scale-105 transition-transform cursor-pointer"
        >
          <ArrowUp size={14} />
          Top
        </button>
      )}
    </div>
  );
}
