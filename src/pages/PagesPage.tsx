import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Flag,
  Plus,
  Check,
  Search,
  X,
  ArrowLeft,
  Trash2,
  Users,
  Edit3,
  MessageCircle,
  Share2,
  Heart,
  Send,
  Image as ImageIcon,
  BarChart3,
  FileText,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { Page, Post, User } from '../types';
import { ImageUploadBox } from '../components/ImageUploadBox';
import { Avatar } from '../components/Avatar';
import { ReactionButton, ReactionSummary } from '../components/ReactionPicker';
import { PostOptionsMenu } from '../components/PostOptionsMenu';
import { SharedPostCard } from '../components/SharedPostCard';
import { SharePostModal } from '../components/SharePostModal';
import { PollCard } from '../components/PollCard';
import { PostMediaGallery } from '../components/PostMediaGallery';
import { LivePostEmbed, isLiveRecapPost } from '../components/LivePostEmbed';
import { CreatePostModal, CreatePostMode } from '../components/CreatePostModal';
import { getPostMediaItems } from '../utils/postMedia';
import { formatRelativeTime, getPostBgTheme } from '../utils/postStyles';

type PageFilter = 'all' | 'following' | 'discover';
type PageDetailTab = 'posts' | 'followers' | 'about';

const PAGE_CATEGORIES = [
  'Technology & Media',
  'Community',
  'Entertainment',
  'Business',
  'Education',
  'Lifestyle',
  'Food & Dining',
  'Sports & Gaming',
];

export function PagesPage() {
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
    setSelectedProfileUser,
    setActiveTab,
    selectedPageId,
    setSelectedPageId,
    refreshNotifications,
  } = useAuth();

  const [pages, setPages] = useState<Page[]>(() => db.getPages());
  const [detailTab, setDetailTab] = useState<PageDetailTab>('posts');
  const [filter, setFilter] = useState<PageFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create / Edit Page modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Community');
  const [description, setDescription] = useState('');
  const [avatar, setAvatar] = useState(
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&auto=format&fit=crop&q=80'
  );
  const [coverPhoto, setCoverPhoto] = useState(
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80'
  );
  const [isUploading, setIsUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Page Post composer & interactions
  const [isPagePostOpen, setIsPagePostOpen] = useState(false);
  const [pagePostMode, setPagePostMode] = useState<CreatePostMode>('default');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [sharedFeedbackPostId, setSharedFeedbackPostId] = useState<string | null>(null);
  const commentInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const syncPages = () => setPages(db.getPages());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_pages') syncPages();
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('fc-cloud-updated', syncPages);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('fc-cloud-updated', syncPages);
    };
  }, []);

  const selectedPage = useMemo(
    () => pages.find((p) => p.id === selectedPageId) || null,
    [pages, selectedPageId]
  );

  const pagePosts = useMemo(() => {
    if (!selectedPage) return [];
    return posts
      .filter((p) => p.pageId === selectedPage.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [posts, selectedPage]);

  const filteredPages = useMemo(() => {
    let base = pages;
    if (filter === 'following') {
      base = pages.filter((p) => p.followers.includes(currentUser.id));
    } else if (filter === 'discover') {
      base = pages.filter((p) => !p.followers.includes(currentUser.id));
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [pages, filter, searchQuery, currentUser.id]);

  const openCreateModal = () => {
    setEditingPageId(null);
    setName('');
    setCategory('Community');
    setDescription('');
    setAvatar('https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&auto=format&fit=crop&q=80');
    setCoverPhoto('https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80');
    setShowCreateModal(true);
  };

  const openEditModal = (page: Page) => {
    setEditingPageId(page.id);
    setName(page.name);
    setCategory(page.category);
    setDescription(page.description);
    setAvatar(page.avatar);
    setCoverPhoto(page.coverPhoto);
    setShowCreateModal(true);
  };

  const handleSavePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isUploading) return;

    if (editingPageId) {
      const existing = db.getPages().find((p) => p.id === editingPageId);
      if (!existing) return;
      db.updatePage({
        ...existing,
        name: name.trim(),
        category: category.trim() || 'Community',
        description: description.trim(),
        avatar: avatar || existing.avatar,
        coverPhoto: coverPhoto || existing.coverPhoto,
      });
      setPages(db.getPages());
      setShowCreateModal(false);
      setEditingPageId(null);
      return;
    }

    const newPage: Page = {
      id: `page_${Date.now()}`,
      name: name.trim(),
      category: category.trim() || 'Community',
      description: description.trim(),
      avatar:
        avatar ||
        'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&auto=format&fit=crop&q=80',
      coverPhoto:
        coverPhoto ||
        'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80',
      creatorId: currentUser.id,
      followers: [currentUser.id],
      createdAt: new Date().toISOString(),
    };

    db.addPage(newPage);
    setPages(db.getPages());
    setName('');
    setDescription('');
    setShowCreateModal(false);
    setSelectedPageId(newPage.id);
    setDetailTab('posts');
  };

  const handleFollowUnfollow = (pageId: string) => {
    const allPages = db.getPages();
    const p = allPages.find((item) => item.id === pageId);
    if (!p) return;

    const nowIso = new Date().toISOString();
    const alreadyFollowing = p.followers.includes(currentUser.id);
    if (alreadyFollowing) {
      p.followers = p.followers.filter((id) => id !== currentUser.id);
    } else {
      p.followers = Array.from(new Set([...p.followers, currentUser.id]));
      // Notify the page creator (and Founder if page is an official/founder page)
      if (p.creatorId && p.creatorId !== currentUser.id) {
        db.addNotification({
          id: `notif_page_follow_${pageId}_${currentUser.id}_${Date.now()}`,
          userId: p.creatorId,
          actor: {
            id: currentUser.id,
            name: currentUser.name,
            avatar: currentUser.avatar,
          },
          type: 'page_follow',
          content: `started following your page "${p.name}".`,
          targetId: p.id,
          read: false,
          createdAt: nowIso,
        });
        refreshNotifications();
      }
    }
    p.updatedAt = nowIso;
    db.savePages(allPages);
    setPages([...allPages]);
  };

  const handleDeletePage = (pageId: string) => {
    db.deletePage(pageId);
    setPages(db.getPages());
    setSelectedPageId(null);
    setConfirmDelete(false);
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

  const openPageComposer = (mode: CreatePostMode = 'default') => {
    setPagePostMode(mode);
    setIsPagePostOpen(true);
  };

  if (selectedPage) {
    const isFollowing = selectedPage.followers.includes(currentUser.id);
    const isAdminOrCreator =
      selectedPage.creatorId === currentUser.id || Boolean(currentUser.isFounder);
    const canPost = isAdminOrCreator || isFollowing;
    const followerUsers = users.filter((u) => selectedPage.followers.includes(u.id));
    const creator = users.find((u) => u.id === selectedPage.creatorId);

    return (
      <div className="max-w-4xl mx-auto py-5 sm:py-6 px-4 space-y-5 pb-16">
        <button
          type="button"
          onClick={() => {
            setSelectedPageId(null);
            setConfirmDelete(false);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          Back to Pages
        </button>

        {/* Page Banner Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="h-44 sm:h-60 relative bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-800">
            {selectedPage.coverPhoto && (
              <img
                src={selectedPage.coverPhoto}
                alt={selectedPage.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="px-5 sm:px-6 pb-4 -mt-10 relative space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-end gap-4 min-w-0">
                <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-slate-900 shadow-lg shrink-0 bg-gradient-to-br from-blue-500 to-indigo-600 overflow-hidden flex items-center justify-center text-white font-display font-bold text-2xl">
                  {selectedPage.avatar ? (
                    <img
                      src={selectedPage.avatar}
                      alt={selectedPage.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedPage.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="pb-1 min-w-0">
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                    {selectedPage.name}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {selectedPage.category}
                    </span>{' '}
                    · {selectedPage.followers.length}{' '}
                    {selectedPage.followers.length === 1 ? 'follower' : 'followers'} · {pagePosts.length}{' '}
                    {pagePosts.length === 1 ? 'post' : 'posts'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleFollowUnfollow(selectedPage.id)}
                  className={`px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isFollowing
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check size={15} /> Following
                    </>
                  ) : (
                    <>
                      <Plus size={15} /> Follow Page
                    </>
                  )}
                </button>
                {isAdminOrCreator && (
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedPage)}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 size={15} />
                    Edit
                  </button>
                )}
                {isAdminOrCreator && !confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    title="Delete page"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            {confirmDelete && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60">
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Delete this page permanently?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeletePage(selectedPage.id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Detail Sub-tabs */}
            <div className="flex items-center gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
              {(
                [
                  { id: 'posts', label: 'Posts', count: pagePosts.length, icon: FileText },
                  { id: 'followers', label: 'Followers', count: followerUsers.length, icon: Users },
                  { id: 'about', label: 'About', icon: Info },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = detailTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDetailTab(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{tab.label}</span>
                    {'count' in tab && (
                      <span className={active ? 'text-white/85' : 'text-slate-400'}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Posts Tab */}
        {detailTab === 'posts' && (
          <div className="space-y-4">
            {canPost && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-10 h-10 rounded-full shrink-0" />
                  <button
                    type="button"
                    onClick={() => openPageComposer('default')}
                    className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-slate-500 dark:text-slate-400 text-left px-4 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer"
                  >
                    Post an update to {selectedPage.name}...
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openPageComposer('media')}
                    className="flex items-center justify-center gap-2 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <ImageIcon size={17} />
                    Photo / Video
                  </button>
                  <button
                    type="button"
                    onClick={() => openPageComposer('poll')}
                    className="flex items-center justify-center gap-2 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <BarChart3 size={17} />
                    Poll / Announcement
                  </button>
                </div>
              </div>
            )}

            {pagePosts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-2">
                <Flag size={32} className="mx-auto text-slate-300 dark:text-slate-700" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No posts on {selectedPage.name} yet.
                </p>
                <p className="text-xs text-slate-400">
                  {canPost
                    ? 'Share an announcement, photo, or poll to start the conversation.'
                    : 'Follow this page to share updates and join discussions.'}
                </p>
              </div>
            ) : (
              pagePosts.map((post) => {
                const postComments = comments.filter((c) => c.postId === post.id);
                const author = users.find((u) => u.id === post.userId || u.id === post.author.id) || post.author;
                const mediaList = getPostMediaItems(post);
                const bgTheme =
                  mediaList.length === 0 && !post.sharedPost && !isLiveRecapPost(post)
                    ? getPostBgTheme(post.bgStyle)
                    : undefined;

                return (
                  <article
                    key={post.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 overflow-visible"
                  >
                    <div className="flex items-center justify-between p-4 pb-2">
                      <div
                        onClick={() => {
                          const target = users.find((u) => u.id === author.id);
                          if (target) handleOpenProfile(target);
                        }}
                        className="flex items-center gap-3 cursor-pointer group min-w-0"
                      >
                        <Avatar src={author.avatar} alt={author.name} className="w-10 h-10 rounded-full shrink-0" />
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate group-hover:underline">
                            {author.name}
                          </h4>
                          <p className="text-xs text-slate-400">
                            {formatRelativeTime(post.createdAt)} · {selectedPage.name}
                          </p>
                        </div>
                      </div>
                      <PostOptionsMenu post={post} />
                    </div>

                    {post.content &&
                      (bgTheme ? (
                        <div
                          className={`mx-4 my-2 rounded-2xl px-6 py-9 text-center font-display font-bold text-xl text-white ${bgTheme.className}`}
                        >
                          {post.content}
                        </div>
                      ) : (
                        <div className="px-4 py-2 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {post.content}
                        </div>
                      ))}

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
                      mediaList.length > 0 && (
                        <PostMediaGallery
                          items={mediaList}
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
                        onClick={() => commentInputRefs.current[post.id]?.focus()}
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
                        <div className="flex-1 flex items-center bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-3.5 py-1.5 rounded-full focus-within:ring-2 focus-within:ring-blue-500/30">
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
                            className="w-full bg-transparent text-xs text-slate-900 dark:text-white outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Send comment"
                            className="text-blue-600 dark:text-blue-400 cursor-pointer"
                          >
                            <Send size={14} />
                          </button>
                        </div>
                      </form>
                      {postComments.map((c) => {
                        const cLikes = c.likes || [];
                        const isCLiked = cLikes.includes(currentUser.id);
                        const canDel =
                          c.userId === currentUser.id ||
                          Boolean(currentUser.isFounder || currentUser.isAdmin);
                        return (
                          <div key={c.id} className="flex items-start gap-2 text-xs group">
                            <Avatar
                              src={c.author.avatar}
                              alt={c.author.name}
                              className="w-6 h-6 rounded-full mt-0.5 shrink-0"
                              iconSize={13}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="inline-block bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 px-3 py-1.5 rounded-xl">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {c.author.name}
                                </span>{' '}
                                {c.content}
                              </div>
                              <div className="flex items-center gap-3 px-1.5 mt-0.5 text-[11px] text-slate-400">
                                <button
                                  type="button"
                                  onClick={() => likeComment(c.id)}
                                  className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                                    isCLiked
                                      ? 'text-rose-500'
                                      : 'hover:text-slate-600 dark:hover:text-slate-200'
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
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* Followers Tab */}
        {detailTab === 'followers' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 tabular-nums">
              <Users size={17} className="text-blue-600 dark:text-blue-400" />
              Followers ({followerUsers.length})
            </h3>
            {followerUsers.length === 0 ? (
              <p className="text-xs text-slate-400">No followers yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {followerUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleOpenProfile(u)}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer"
                  >
                    <Avatar src={u.avatar} alt={u.name} className="w-10 h-10 rounded-full shrink-0" iconSize={18} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{u.name}</p>
                      <p className="text-xs text-slate-400 truncate">@{u.username}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* About Tab */}
        {detailTab === 'about' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              About {selectedPage.name}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedPage.description || 'No description provided yet.'}
            </p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <p>
                Category: <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedPage.category}</span>
              </p>
              <p>
                Created: <span className="font-semibold text-slate-800 dark:text-slate-200">{new Date(selectedPage.createdAt).toLocaleDateString()}</span>
              </p>
              {creator && (
                <p>
                  Managed by{' '}
                  <button
                    type="button"
                    onClick={() => handleOpenProfile(creator)}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {creator.name}
                  </button>
                </p>
              )}
            </div>
          </div>
        )}

        <CreatePostModal
          isOpen={isPagePostOpen}
          initialMode={pagePostMode}
          pageId={selectedPage.id}
          onClose={() => setIsPagePostOpen(false)}
        />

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
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto py-5 sm:py-6 px-4 space-y-5 pb-16">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              <Flag className="text-blue-600 dark:text-blue-400" size={21} />
              Pages Directory
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Follow brands, creators, and communities on FRIENDS CHAT.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center justify-center gap-2 text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus size={17} />
            Create Page
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All Pages', count: pages.length },
                {
                  id: 'following',
                  label: 'Following',
                  count: pages.filter((p) => p.followers.includes(currentUser.id)).length,
                },
                {
                  id: 'discover',
                  label: 'Discover',
                  count: pages.filter((p) => !p.followers.includes(currentUser.id)).length,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums flex items-center gap-1.5 ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
                <span className={filter === tab.id ? 'text-white/85' : 'text-slate-400'}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pages..."
              className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredPages.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-2">
          <Flag size={34} className="mx-auto text-slate-300 dark:text-slate-700" />
          <p className="text-sm text-slate-500 dark:text-slate-400">No pages found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPages.map((page) => {
            const isFollowing = page.followers.includes(currentUser.id);
            return (
              <div
                key={page.id}
                onClick={() => {
                  setSelectedPageId(page.id);
                  setDetailTab('posts');
                }}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600/60 overflow-hidden flex flex-col justify-between cursor-pointer group transition-colors"
              >
                <div>
                  <div className="h-24 relative bg-gradient-to-br from-blue-600 to-indigo-700 overflow-hidden">
                    {page.coverPhoto && (
                      <img
                        src={page.coverPhoto}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                  </div>
                  <div className="px-4 pb-3 -mt-7 relative space-y-2.5">
                    <div className="flex items-end gap-3">
                      <div className="w-14 h-14 rounded-xl border-3 border-white dark:border-slate-900 shadow bg-gradient-to-br from-blue-500 to-indigo-600 shrink-0 overflow-hidden flex items-center justify-center text-white font-display font-bold text-lg">
                        {page.avatar ? (
                          <img
                            src={page.avatar}
                            alt={page.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          page.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="pb-0.5 min-w-0">
                        <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {page.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 truncate tabular-nums">
                          {page.category} · {page.followers.length} followers
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {page.description}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPageId(page.id);
                      setDetailTab('posts');
                    }}
                    className="flex-1 py-2 rounded-xl font-semibold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    View Page
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFollowUnfollow(page.id);
                    }}
                    className={`px-3.5 py-2 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                      isFollowing
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <Check size={14} /> Following
                      </>
                    ) : (
                      'Follow'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUploading) setShowCreateModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {editingPageId ? 'Edit Page' : 'Create New Page'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSavePage} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Page Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Daily Tech News"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none cursor-pointer"
                >
                  {PAGE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Tell people what your page shares..."
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Page Icon
                </label>
                <ImageUploadBox
                  value={avatar}
                  onChange={setAvatar}
                  folder="posts"
                  label="Upload Page Icon"
                  helperText="Square image recommended"
                  maxDimension={512}
                  previewClassName="h-24"
                  onUploadingChange={setIsUploading}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Cover Photo
                </label>
                <ImageUploadBox
                  value={coverPhoto}
                  onChange={setCoverPhoto}
                  folder="posts"
                  label="Upload Cover Photo"
                  helperText="Landscape image recommended"
                  maxDimension={1280}
                  previewClassName="h-24"
                  onUploadingChange={setIsUploading}
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs cursor-pointer"
                >
                  {isUploading ? 'Uploading...' : editingPageId ? 'Save Changes' : 'Create Page'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
