import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Bookmark,
  Globe,
  MessageCircle,
  Share2,
  Search,
  X,
  Heart,
  Users,
  Lock,
  Send,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ReactionButton, ReactionSummary } from '../components/ReactionPicker';
import { Avatar } from '../components/Avatar';
import { LivePostEmbed, isLiveRecapPost } from '../components/LivePostEmbed';
import { PostOptionsMenu } from '../components/PostOptionsMenu';
import { SharedPostCard } from '../components/SharedPostCard';
import { SharePostModal } from '../components/SharePostModal';
import { PollCard } from '../components/PollCard';
import { PostMediaGallery } from '../components/PostMediaGallery';
import { getPostMediaItems, postHasMedia } from '../utils/postMedia';
import { Post, User } from '../types';
import { formatRelativeTime, getPostBgTheme } from '../utils/postStyles';

type SavedFilter = 'all' | 'media' | 'polls';

export function SavedPostsPage() {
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
    setSelectedProfileUser,
    setActiveTab,
  } = useAuth();

  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [sharedFeedbackPostId, setSharedFeedbackPostId] = useState<string | null>(null);
  const [filter, setFilter] = useState<SavedFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [commentInputs, setCommentInputs] = useState<{ [postId: string]: string }>({});
  const [lastUnsaved, setLastUnsaved] = useState<{ id: string; title: string } | null>(null);
  const commentInputRefs = useRef<{ [postId: string]: HTMLInputElement | null }>({});

  const savedPostIds = currentUser.savedPosts || [];

  useEffect(() => {
    if (!lightboxImage) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [lightboxImage]);

  useEffect(() => {
    if (!lastUnsaved) return;
    const timer = window.setTimeout(() => setLastUnsaved(null), 5000);
    return () => window.clearTimeout(timer);
  }, [lastUnsaved]);

  const savedPostsList = useMemo(() => {
    let base = posts.filter((p) => savedPostIds.includes(p.id));
    if (filter === 'media') base = base.filter((p) => postHasMedia(p));
    if (filter === 'polls') base = base.filter((p) => Boolean(p.poll));
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.content.toLowerCase().includes(q) ||
        p.author.name.toLowerCase().includes(q)
    );
  }, [posts, savedPostIds, filter, searchQuery]);

  const handleUnsave = (post: Post) => {
    const newSaved = savedPostIds.filter((id) => id !== post.id);
    updateUserProfile({ savedPosts: newSaved });
    setLastUnsaved({ id: post.id, title: post.author.name });
  };

  const handleUndoUnsave = () => {
    if (!lastUnsaved) return;
    if (!savedPostIds.includes(lastUnsaved.id)) {
      updateUserProfile({ savedPosts: [lastUnsaved.id, ...savedPostIds] });
    }
    setLastUnsaved(null);
  };

  const focusCommentInput = (postId: string) => {
    const el = commentInputRefs.current[postId];
    if (el) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleOpenProfile = (user: User) => {
    setSelectedProfileUser(user);
    setActiveTab('profile');
  };

  const handleCommentSubmit = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = commentInputs[postId];
    if (text && text.trim()) {
      addComment(postId, text);
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-5 sm:py-6 px-4 space-y-4 pb-16">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Bookmark size={20} />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white tracking-tight tabular-nums">
              Saved Posts ({savedPostIds.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your bookmarked posts, photos, and polls for later.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'media', label: 'Media' },
                { id: 'polls', label: 'Polls' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved posts..."
              className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {lastUnsaved && (
        <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs shadow-sm">
          <span>Removed {lastUnsaved.title}&apos;s post from Saved.</span>
          <button
            type="button"
            onClick={handleUndoUnsave}
            className="inline-flex items-center gap-1 font-bold text-blue-400 hover:text-blue-300 cursor-pointer shrink-0"
          >
            <RotateCcw size={13} />
            Undo
          </button>
        </div>
      )}

      {savedPostsList.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center shadow-2xs border border-slate-200/80 dark:border-slate-800 space-y-2">
          <Bookmark size={40} className="mx-auto text-slate-300 dark:text-slate-700" />
          <h3 className="font-display font-bold text-base text-slate-800 dark:text-slate-200">
            {searchQuery.trim() || filter !== 'all'
              ? 'No saved posts match this filter'
              : 'No saved posts yet'}
          </h3>
          <p className="text-xs text-slate-400">
            Tap the bookmark icon on any post in the feed to keep it here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {savedPostsList.map((post) => {
            const author = users.find((u) => u.id === post.userId) || post.author;
            const postComments = comments.filter((c) => c.postId === post.id);

            return (
              <div
                key={post.id}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 overflow-visible"
              >
                <div className="flex items-center justify-between p-4 pb-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        const fullAuthor = users.find((u) => u.id === post.userId);
                        if (fullAuthor) handleOpenProfile(fullAuthor);
                      }}
                      className="shrink-0 cursor-pointer"
                    >
                      <Avatar src={author.avatar} alt={author.name} className="w-10 h-10 rounded-full" />
                    </button>
                    <div className="min-w-0">
                      <h4 className="text-sm text-slate-900 dark:text-white truncate">
                        <button
                          type="button"
                          onClick={() => {
                            const fullAuthor = users.find((u) => u.id === post.userId);
                            if (fullAuthor) handleOpenProfile(fullAuthor);
                          }}
                          className="font-bold hover:underline cursor-pointer"
                        >
                          {author.name}
                        </button>
                        {post.feeling && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            {' '}is feeling{' '}
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {post.feeling}
                            </span>
                          </span>
                        )}
                        {post.sharedPost && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            {' '}shared{' '}
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {post.sharedPost.author.name}
                            </span>
                            &apos;s post
                          </span>
                        )}
                      </h4>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <span>{formatRelativeTime(post.createdAt)}</span>
                        <span>·</span>
                        {post.privacy === 'friends' ? (
                          <Users size={11} />
                        ) : post.privacy === 'only_me' ? (
                          <Lock size={11} />
                        ) : (
                          <Globe size={11} />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUnsave(post)}
                      className="flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-rose-600 dark:hover:text-rose-400 px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-slate-800 transition-colors cursor-pointer"
                      title="Remove from Saved"
                    >
                      <Bookmark size={13} className="fill-current" />
                      Saved
                    </button>
                    <PostOptionsMenu post={post} />
                  </div>
                </div>

                {post.content && (
                  getPostMediaItems(post).length === 0 && !post.sharedPost && !isLiveRecapPost(post) && getPostBgTheme(post.bgStyle) ? (
                    <div
                      className={`mx-4 my-2 rounded-2xl px-6 py-9 text-center font-display font-bold text-xl text-white ${
                        getPostBgTheme(post.bgStyle)?.className
                      }`}
                    >
                      {post.content}
                    </div>
                  ) : (
                    <div className="px-4 py-2 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {post.content}
                    </div>
                  )
                )}

                {post.poll && (
                  <PollCard
                    poll={post.poll}
                    currentUserId={currentUser.id}
                    onVote={(idx) => voteOnPoll(post.id, idx)}
                  />
                )}

                {post.sharedPost ? (
                  <SharedPostCard sharedPost={post.sharedPost} />
                ) : isLiveRecapPost(post) ? (
                  <LivePostEmbed post={post} />
                ) : (
                  getPostMediaItems(post).length > 0 && (
                    <PostMediaGallery
                      items={getPostMediaItems(post)}
                      altPrefix={`${author.name}'s post`}
                    />
                  )
                )}

                <div className="flex items-center justify-between px-4 py-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 tabular-nums">
                  <ReactionSummary post={post} />
                  <div className="flex items-center gap-3">
                    <span>{postComments.length} comments</span>
                    <span>{post.sharesCount || 0} shares</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 px-2 py-1 border-b border-slate-100 dark:border-slate-800">
                  <ReactionButton
                    post={post}
                    currentUserId={currentUser.id}
                    onReact={(reaction) => reactToPost(post.id, reaction)}
                    compact
                  />
                  <button
                    type="button"
                    onClick={() => focusCommentInput(post.id)}
                    className="flex items-center justify-center gap-2 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm cursor-pointer transition-colors"
                  >
                    <MessageCircle size={17} /> Comment
                  </button>
                  <button
                    type="button"
                    onClick={() => setSharingPost(post)}
                    className={`flex items-center justify-center gap-2 py-2 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${
                      sharedFeedbackPostId === post.id
                        ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Share2 size={17} />
                    {sharedFeedbackPostId === post.id ? 'Shared!' : 'Share'}
                  </button>
                </div>

                <div className="p-3 space-y-2 bg-slate-50/60 dark:bg-slate-950/40 rounded-b-2xl">
                  <form onSubmit={(e) => handleCommentSubmit(post.id, e)} className="flex items-center gap-2">
                    <input
                      ref={(el) => {
                        commentInputRefs.current[post.id] = el;
                      }}
                      type="text"
                      placeholder="Write a comment..."
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      className="flex-1 bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-3.5 py-2 rounded-full text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                    {(commentInputs[post.id] || '').trim() && (
                      <button
                        type="submit"
                        aria-label="Send comment"
                        className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <Send size={13} />
                      </button>
                    )}
                  </form>
                  {postComments.map((c) => {
                    const cLikes = c.likes || [];
                    const isCLiked = cLikes.includes(currentUser.id);
                    const canDel =
                      c.userId === currentUser.id ||
                      Boolean(currentUser.isFounder || currentUser.isAdmin);
                    return (
                      <div key={c.id} className="flex items-start gap-2 text-xs group">
                        <Avatar src={c.author.avatar} alt={c.author.name} className="w-6 h-6 rounded-full mt-0.5 shrink-0" iconSize={13} />
                        <div className="flex-1 min-w-0">
                          <div className="inline-block bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 px-3 py-1.5 rounded-xl">
                            <span className="font-bold text-slate-900 dark:text-white">{c.author.name}</span> {c.content}
                          </div>
                          <div className="flex items-center gap-3 px-1.5 mt-0.5 text-[11px] text-slate-400">
                            <button
                              type="button"
                              onClick={() => likeComment(c.id)}
                              className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                                isCLiked ? 'text-rose-500' : 'hover:text-slate-600 dark:hover:text-slate-200'
                              }`}
                            >
                              <Heart size={10} className={isCLiked ? 'fill-current' : ''} />
                              {cLikes.length > 0 ? cLikes.length : 'Like'}
                            </button>
                            {canDel && (
                              <button
                                type="button"
                                onClick={() => deleteComment(c.id)}
                                className="opacity-0 group-hover:opacity-100 hover:text-rose-500 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxImage.src}
            alt={lightboxImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl cursor-default"
          />
        </div>
      )}

      <SharePostModal
        post={sharingPost}
        onClose={() => setSharingPost(null)}
        onShared={() => {
          if (sharingPost) {
            const id = sharingPost.id;
            setSharedFeedbackPostId(id);
            window.setTimeout(() => {
              setSharedFeedbackPostId((cur) => (cur === id ? null : cur));
            }, 2500);
          }
        }}
      />
    </div>
  );
}
