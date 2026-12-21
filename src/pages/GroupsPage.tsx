import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Users,
  Plus,
  Globe,
  Lock,
  Check,
  ArrowLeft,
  MessageCircle,
  Share2,
  Heart,
  Image as ImageIcon,
  Search,
  X,
  Trash2,
  Send,
  Pin,
  Smile,
  BarChart2,
  Palette,
  Edit3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { Group, Post, User } from '../types';
import { Avatar } from '../components/Avatar';
import { ReactionButton, ReactionSummary } from '../components/ReactionPicker';
import { PostOptionsMenu } from '../components/PostOptionsMenu';
import { SharedPostCard } from '../components/SharedPostCard';
import { SharePostModal } from '../components/SharePostModal';
import { PollCard } from '../components/PollCard';
import { LivePostEmbed, isLiveRecapPost } from '../components/LivePostEmbed';
import { ImageUploadBox } from '../components/ImageUploadBox';
import { PostMediaGallery } from '../components/PostMediaGallery';
import { getPostMediaItems } from '../utils/postMedia';
import {
  formatRelativeTime,
  getPostBgTheme,
  POST_BG_THEMES,
  POST_FEELINGS,
} from '../utils/postStyles';

type HubFilter = 'all' | 'joined' | 'discover';
type GroupTab = 'discussion' | 'members' | 'photos' | 'about';

export function GroupsPage() {
  const {
    currentUser,
    users,
    posts,
    comments,
    createPost,
    reactToPost,
    voteOnPoll,
    addComment,
    likeComment,
    deleteComment,
    followUser,
    setSelectedProfileUser,
    setActiveTab,
    refreshNotifications,
  } = useAuth();

  const [groups, setGroups] = useState<Group[]>(() => db.getGroups());
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [hubFilter, setHubFilter] = useState<HubFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [groupTab, setGroupTab] = useState<GroupTab>('discussion');

  // Create group modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverPhoto, setCoverPhoto] = useState(
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&auto=format&fit=crop&q=80'
  );
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  // Inside-group post composer state
  const [composerText, setComposerText] = useState('');
  const [composerImage, setComposerImage] = useState('');
  const [composerBgStyle, setComposerBgStyle] = useState('none');
  const [composerFeeling, setComposerFeeling] = useState('');
  const [showComposerPhoto, setShowComposerPhoto] = useState(false);
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [showFeelingPicker, setShowFeelingPicker] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [isUploadingPostImg, setIsUploadingPostImg] = useState(false);
  const [postedNotice, setPostedNotice] = useState(false);

  // Interactions state
  const [commentInputs, setCommentInputs] = useState<{ [postId: string]: string }>({});
  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [sharedFeedbackPostId, setSharedFeedbackPostId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);

  // Edit group modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCoverPhoto, setEditCoverPhoto] = useState('');
  const [editPrivacy, setEditPrivacy] = useState<'public' | 'private'>('public');
  const [isUploadingEditCover, setIsUploadingEditCover] = useState(false);

  const commentInputRefs = useRef<{ [postId: string]: HTMLInputElement | null }>({});

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  useEffect(() => {
    setGroupTab('discussion');
    setComposerText('');
    setComposerImage('');
    setComposerBgStyle('none');
    setComposerFeeling('');
    setShowComposerPhoto(false);
    setShowBgPicker(false);
    setShowFeelingPicker(false);
    setShowPollBuilder(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setConfirmDeleteGroup(false);
  }, [selectedGroupId]);

  useEffect(() => {
    const refreshFromStore = () => setGroups(db.getGroups());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_groups') refreshFromStore();
    };
    window.addEventListener('fc-cloud-updated', refreshFromStore);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc-cloud-updated', refreshFromStore);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [lightboxImage]);

  const refreshGroups = () => setGroups(db.getGroups());

  const filteredGroups = useMemo(() => {
    let base = groups;
    if (hubFilter === 'joined') {
      base = groups.filter((g) => g.members.includes(currentUser.id));
    } else if (hubFilter === 'discover') {
      base = groups.filter((g) => !g.members.includes(currentUser.id));
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
    );
  }, [groups, hubFilter, searchQuery, currentUser.id]);

  const groupPosts = useMemo(() => {
    if (!selectedGroup) return [];
    return posts
      .filter((p) => p.groupId === selectedGroup.id)
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
        if (pinDiff !== 0) return pinDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [posts, selectedGroup]);

  const groupPhotoPosts = useMemo(
    () => groupPosts.filter((p) => Boolean(p.image)),
    [groupPosts]
  );

  const groupMembers = useMemo(() => {
    if (!selectedGroup) return [];
    return users.filter((u) => selectedGroup.members.includes(u.id));
  }, [users, selectedGroup]);

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isUploadingCover) return;

    const newGroup: Group = {
      id: `group_${Date.now()}`,
      name: name.trim(),
      description: description.trim(),
      coverPhoto:
        coverPhoto ||
        'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&auto=format&fit=crop&q=80',
      privacy,
      creatorId: currentUser.id,
      members: [currentUser.id],
      createdAt: new Date().toISOString(),
    };

    db.addGroup(newGroup);
    refreshGroups();
    setName('');
    setDescription('');
    setCoverPhoto(
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&auto=format&fit=crop&q=80'
    );
    setShowCreateModal(false);
    setSelectedGroupId(newGroup.id);
  };

  const handleJoinLeave = (groupId: string) => {
    const allGroups = db.getGroups();
    const g = allGroups.find((item) => item.id === groupId);
    if (!g) return;

    const nowIso = new Date().toISOString();
    if (g.members.includes(currentUser.id)) {
      g.members = g.members.filter((id) => id !== currentUser.id);
    } else {
      g.members = Array.from(new Set([...g.members, currentUser.id]));
      if (g.creatorId && g.creatorId !== currentUser.id) {
        db.addNotification({
          id: `notif_group_join_${groupId}_${currentUser.id}_${Date.now()}`,
          userId: g.creatorId,
          actor: {
            id: currentUser.id,
            name: currentUser.name,
            avatar: currentUser.avatar,
          },
          type: 'group_invite',
          content: `joined your group "${g.name}".`,
          targetId: g.id,
          read: false,
          createdAt: nowIso,
        });
        refreshNotifications();
      }
    }
    g.updatedAt = nowIso;
    db.saveGroups(allGroups);
    setGroups([...allGroups]);
  };

  const handleDeleteGroup = (groupId: string) => {
    const groupPostsToRemove = db.getPosts().filter((p) => p.groupId === groupId).map((p) => p.id);
    if (groupPostsToRemove.length > 0) {
      db.recordDeletedItemIds(groupPostsToRemove);
    }
    db.deleteGroup(groupId);
    const remainingPosts = db.getPosts().filter((p) => p.groupId !== groupId);
    db.savePosts(remainingPosts);
    refreshGroups();
    setSelectedGroupId(null);
    setConfirmDeleteGroup(false);
  };

  const handleOpenEditGroup = (group: Group) => {
    setEditName(group.name);
    setEditDescription(group.description);
    setEditCoverPhoto(group.coverPhoto);
    setEditPrivacy(group.privacy);
    setShowEditModal(true);
  };

  const handleSaveEditGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || !editName.trim() || isUploadingEditCover) return;
    const updated: Group = {
      ...selectedGroup,
      name: editName.trim(),
      description: editDescription.trim(),
      coverPhoto: editCoverPhoto || selectedGroup.coverPhoto,
      privacy: editPrivacy,
    };
    db.updateGroup(updated);
    refreshGroups();
    setShowEditModal(false);
  };

  const focusCommentInput = (postId: string) => {
    const el = commentInputRefs.current[postId];
    if (el) {
      el.focus();
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCreateGroupPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroup || isUploadingPostImg) return;

    const validPollOptions = pollOptions
      .map((o) => o.trim())
      .filter(Boolean)
      .map((text) => ({ text, votes: [] as string[] }));
    const hasValidPoll = showPollBuilder && pollQuestion.trim() && validPollOptions.length >= 2;

    if (!composerText.trim() && !composerImage && !hasValidPoll) return;

    // Auto-join user when posting inside a public group so posting feels effortless
    if (selectedGroup.privacy === 'public' && !selectedGroup.members.includes(currentUser.id)) {
      const allGroups = db.getGroups();
      const target = allGroups.find((g) => g.id === selectedGroup.id);
      if (target && !target.members.includes(currentUser.id)) {
        target.members.push(currentUser.id);
        db.saveGroups(allGroups);
        setGroups([...allGroups]);
      }
    }

    createPost(
      composerText.trim(),
      composerImage || undefined,
      selectedGroup.privacy === 'private' ? 'friends' : 'public',
      {
        groupId: selectedGroup.id,
        bgStyle:
          !composerImage && !hasValidPoll && composerBgStyle !== 'none'
            ? composerBgStyle
            : undefined,
        feeling: composerFeeling || undefined,
        poll: hasValidPoll
          ? { question: pollQuestion.trim(), options: validPollOptions }
          : undefined,
      }
    );

    setComposerText('');
    setComposerImage('');
    setComposerBgStyle('none');
    setComposerFeeling('');
    setShowComposerPhoto(false);
    setShowBgPicker(false);
    setShowFeelingPicker(false);
    setShowPollBuilder(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setPostedNotice(true);
    window.setTimeout(() => setPostedNotice(false), 2400);
  };

  const handleCommentSubmit = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = commentInputs[postId];
    if (text && text.trim()) {
      addComment(postId, text);
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    }
  };

  const handleOpenProfile = (user: User) => {
    setSelectedProfileUser(user);
    setActiveTab('profile');
  };

  // =========================================================================
  // SELECTED GROUP DETAIL VIEW
  // =========================================================================
  if (selectedGroup) {
    const isMember = selectedGroup.members.includes(currentUser.id);
    const isCreator = selectedGroup.creatorId === currentUser.id;
    const canDeleteGroup = isCreator || Boolean(currentUser.isFounder);
    const canViewContent =
      selectedGroup.privacy === 'public' || isMember || Boolean(currentUser.isFounder);
    const canPost =
      selectedGroup.privacy === 'public' || isMember || Boolean(currentUser.isFounder);
    const creatorUser = users.find((u) => u.id === selectedGroup.creatorId);

    const detailTabs: { id: GroupTab; label: string; count?: number }[] = [
      { id: 'discussion', label: 'Discussion', count: groupPosts.length },
      { id: 'members', label: 'Members', count: groupMembers.length },
      { id: 'photos', label: 'Photos', count: groupPhotoPosts.length },
      { id: 'about', label: 'About' },
    ];

    return (
      <div className="max-w-4xl mx-auto py-4 sm:py-6 px-4 space-y-5 pb-16">
        {/* Back link */}
        <button
          type="button"
          onClick={() => setSelectedGroupId(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          Back to Groups Hub
        </button>

        {/* Group Banner Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="h-44 sm:h-64 relative bg-slate-200 dark:bg-slate-800">
            <img
              src={selectedGroup.coverPhoto}
              alt={selectedGroup.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {selectedGroup.name}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap tabular-nums">
                  {selectedGroup.privacy === 'public' ? <Globe size={13} /> : <Lock size={13} />}
                  <span className="capitalize">{selectedGroup.privacy} Group</span>
                  <span>·</span>
                  <span>
                    {selectedGroup.members.length}{' '}
                    {selectedGroup.members.length === 1 ? 'member' : 'members'}
                  </span>
                  <span>·</span>
                  <span>
                    {groupPosts.length} {groupPosts.length === 1 ? 'post' : 'posts'}
                  </span>
                </p>
                {selectedGroup.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 pt-1 leading-relaxed">
                    {selectedGroup.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleJoinLeave(selectedGroup.id)}
                  className={`px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isMember
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                  }`}
                >
                  {isMember ? (
                    <>
                      <Check size={15} /> Joined
                    </>
                  ) : (
                    <>
                      <Plus size={15} /> Join Group
                    </>
                  )}
                </button>
                {canDeleteGroup && (
                  <button
                    type="button"
                    onClick={() => handleOpenEditGroup(selectedGroup)}
                    title="Edit group"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Edit3 size={16} />
                  </button>
                )}
                {canDeleteGroup && !confirmDeleteGroup && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGroup(true)}
                    title="Delete group"
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            {confirmDeleteGroup && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60">
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Permanently delete this group and all its posts?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(selectedGroup.id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Delete Group
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGroup(false)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Group Tabs */}
            <div className="flex items-center gap-1 border-t border-slate-100 dark:border-slate-800 pt-2 overflow-x-auto no-scrollbar">
              {detailTabs.map((t) => {
                const active = groupTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setGroupTab(t.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums flex items-center gap-1.5 ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {t.label}
                    {typeof t.count === 'number' && (
                      <span className="text-xs opacity-70">{t.count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Private Group Guard */}
        {!canViewContent ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-3">
            <Lock size={34} className="mx-auto text-slate-400" />
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              This group is private
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Join this group to see posts, members, and updates shared inside.
            </p>
            <button
              type="button"
              onClick={() => handleJoinLeave(selectedGroup.id)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              Join Group
            </button>
          </div>
        ) : groupTab === 'discussion' ? (
          <div className="space-y-4">
            {/* Group Post Composer */}
            {canPost ? (
              <form
                onSubmit={handleCreateGroupPost}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-4 space-y-3"
              >
                {postedNotice && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                    <Check size={14} />
                    Posted to {selectedGroup.name}!
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <Avatar
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full shrink-0"
                    iconSize={18}
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {currentUser.name}
                      </span>
                      {composerFeeling && (
                        <button
                          type="button"
                          onClick={() => setComposerFeeling('')}
                          className="text-[11px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer"
                          title="Remove feeling"
                        >
                          feeling {composerFeeling}
                          <X size={10} />
                        </button>
                      )}
                      {!isMember && selectedGroup.privacy === 'public' && (
                        <span className="text-[11px] text-slate-400">
                          · Posting will join you to this group
                        </span>
                      )}
                    </div>

                    {!composerImage && !showPollBuilder && getPostBgTheme(composerBgStyle) ? (
                      <div
                        className={`rounded-2xl p-4 sm:p-5 ${
                          getPostBgTheme(composerBgStyle)?.className
                        }`}
                      >
                        <textarea
                          rows={3}
                          value={composerText}
                          onChange={(e) => setComposerText(e.target.value)}
                          placeholder={`Write something for ${selectedGroup.name}...`}
                          className="w-full bg-transparent text-center font-display font-bold text-lg sm:text-xl text-white placeholder-white/75 outline-none resize-none"
                        />
                      </div>
                    ) : (
                      <textarea
                        rows={2}
                        value={composerText}
                        onChange={(e) => setComposerText(e.target.value)}
                        placeholder={`What's happening in ${selectedGroup.name}?`}
                        className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                      />
                    )}
                  </div>
                </div>

                {/* Background Theme Picker */}
                {showBgPicker && !composerImage && !showPollBuilder && (
                  <div className="flex items-center gap-2 flex-wrap px-1 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-[11px] font-semibold text-slate-400 px-1.5">Theme:</span>
                    {POST_BG_THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setComposerBgStyle(theme.id)}
                        title={theme.label}
                        className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${
                          theme.previewClassName
                        } ${
                          composerBgStyle === theme.id
                            ? 'ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-slate-900 scale-105'
                            : 'hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>
                )}

                {/* Feeling Picker */}
                {showFeelingPicker && (
                  <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    {POST_FEELINGS.map((feeling) => (
                      <button
                        key={feeling}
                        type="button"
                        onClick={() => {
                          setComposerFeeling(composerFeeling === feeling ? '' : feeling);
                          setShowFeelingPicker(false);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          composerFeeling === feeling
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {feeling}
                      </button>
                    ))}
                  </div>
                )}

                {/* Poll Builder */}
                {showPollBuilder && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <BarChart2 size={14} className="text-blue-600 dark:text-blue-400" />
                        Create a group poll
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowPollBuilder(false);
                          setPollQuestion('');
                          setPollOptions(['', '']);
                        }}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="Ask the group a question..."
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                    <div className="space-y-1.5">
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setPollOptions((prev) =>
                                prev.map((item, i) => (i === idx ? e.target.value : item))
                              )
                            }
                            placeholder={`Option ${idx + 1}`}
                            className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none"
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <X size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {pollOptions.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => [...prev, ''])}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        + Add option
                      </button>
                    )}
                  </div>
                )}

                {showComposerPhoto && (
                  <ImageUploadBox
                    value={composerImage}
                    onChange={(url) => {
                      setComposerImage(url);
                      if (url) {
                        setComposerBgStyle('none');
                        setShowBgPicker(false);
                      }
                    }}
                    folder="posts"
                    label="Add Photo to Post"
                    helperText="Share a picture with the group"
                    maxDimension={1280}
                    previewClassName="h-44"
                    onUploadingChange={setIsUploadingPostImg}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setShowComposerPhoto((v) => !v);
                        setShowPollBuilder(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        showComposerPhoto
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ImageIcon size={15} className="text-emerald-500" />
                      Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPollBuilder((v) => !v);
                        setShowComposerPhoto(false);
                        setComposerBgStyle('none');
                        setShowBgPicker(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        showPollBuilder
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <BarChart2 size={15} className="text-blue-500" />
                      Poll
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowFeelingPicker((v) => !v);
                        setShowBgPicker(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        showFeelingPicker || composerFeeling
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Smile size={15} className="text-amber-500" />
                      Feeling
                    </button>
                    {!composerImage && !showPollBuilder && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowBgPicker((v) => !v);
                          setShowFeelingPicker(false);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          showBgPicker || composerBgStyle !== 'none'
                            ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Palette size={15} className="text-indigo-500" />
                        Theme
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={
                      (!composerText.trim() &&
                        !composerImage &&
                        !(
                          showPollBuilder &&
                          pollQuestion.trim() &&
                          pollOptions.filter((o) => o.trim()).length >= 2
                        )) ||
                      isUploadingPostImg
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed shadow-xs"
                  >
                    <Send size={13} />
                    {isUploadingPostImg ? 'Uploading...' : 'Post'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-medium">
                  Join <strong>{selectedGroup.name}</strong> to post updates and join the conversation.
                </p>
                <button
                  type="button"
                  onClick={() => handleJoinLeave(selectedGroup.id)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Join Group
                </button>
              </div>
            )}

            {/* Posts List */}
            {groupPosts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-2">
                <MessageCircle size={34} className="mx-auto text-slate-300 dark:text-slate-700" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No posts in this group yet
                </p>
                <p className="text-xs text-slate-400">
                  Start the first discussion above and let members know what&apos;s happening!
                </p>
              </div>
            ) : (
              groupPosts.map((post) => {
                const postComments = comments.filter((c) => c.postId === post.id);
                const author = users.find((u) => u.id === post.userId) || post.author;

                return (
                  <div
                    key={post.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 overflow-visible"
                  >
                    {post.isPinned && (
                      <div className="px-4 pt-2.5 pb-0 flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        <Pin size={12} className="fill-current" />
                        Pinned post
                      </div>
                    )}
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
                          <Avatar
                            src={author.avatar}
                            alt={author.name}
                            className="w-10 h-10 rounded-full"
                          />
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
                          </h4>
                          <span className="text-xs text-slate-400">
                            {formatRelativeTime(post.createdAt)}
                          </span>
                        </div>
                      </div>
                      <PostOptionsMenu post={post} />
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
                  </div>
                );
              })
            )}
          </div>
        ) : groupTab === 'members' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {groupMembers.map((member) => {
              const isMe = member.id === currentUser.id;
              const isFollowing =
                (member.followers || []).includes(currentUser.id) ||
                (currentUser.following || []).includes(member.id);
              return (
                <div
                  key={member.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center gap-3"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenProfile(member)}
                    className="shrink-0 cursor-pointer"
                  >
                    <Avatar
                      src={member.avatar}
                      alt={member.name}
                      className="w-12 h-12 rounded-full"
                      iconSize={22}
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleOpenProfile(member)}
                      className="font-bold text-sm text-slate-900 dark:text-white hover:underline truncate block text-left w-full cursor-pointer"
                    >
                      {member.name}
                    </button>
                    <p className="text-xs text-slate-400 truncate">
                      @{member.username}
                      {member.id === selectedGroup.creatorId ? ' · Group Admin' : ''}
                    </p>
                  </div>
                  {!isMe && member.isFounder && (
                    <button
                      type="button"
                      onClick={() => followUser(member.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                        isFollowing
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : groupTab === 'photos' ? (
          groupPhotoPosts.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
              No photos shared in this group yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {groupPhotoPosts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setLightboxImage({ src: p.image!, alt: p.content || 'Group photo' })
                  }
                  className="rounded-xl overflow-hidden aspect-square bg-slate-200 dark:bg-slate-800 cursor-zoom-in block"
                >
                  <img
                    src={p.image}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                  />
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              About this group
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedGroup.description || 'No description added yet.'}
            </p>
            <div className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                {selectedGroup.privacy === 'public' ? (
                  <Globe size={16} className="text-slate-400" />
                ) : (
                  <Lock size={16} className="text-slate-400" />
                )}
                <span>
                  <strong className="capitalize">{selectedGroup.privacy}</strong> —{' '}
                  {selectedGroup.privacy === 'public'
                    ? 'Anyone can see posts and members in this group.'
                    : 'Only members can view posts and discussions.'}
                </span>
              </div>
              {creatorUser && (
                <div className="flex items-center gap-2.5">
                  <Users size={16} className="text-slate-400" />
                  <span>
                    Created by{' '}
                    <button
                      type="button"
                      onClick={() => handleOpenProfile(creatorUser)}
                      className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {creatorUser.name}
                    </button>{' '}
                    on {new Date(selectedGroup.createdAt).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Lightbox */}
        {lightboxImage && (
          <div
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close preview"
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

        {showEditModal && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && !isUploadingEditCover) setShowEditModal(false);
            }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Edit Group
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveEditGroup} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Group Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Description
                  </label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={3}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Privacy
                  </label>
                  <select
                    value={editPrivacy}
                    onChange={(e) => setEditPrivacy(e.target.value as 'public' | 'private')}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none cursor-pointer"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Cover Photo
                  </label>
                  <ImageUploadBox
                    value={editCoverPhoto}
                    onChange={setEditCoverPhoto}
                    folder="posts"
                    label="Update Group Cover"
                    helperText="Recommended landscape image"
                    maxDimension={1280}
                    previewClassName="h-28"
                    onUploadingChange={setIsUploadingEditCover}
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploadingEditCover}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs cursor-pointer"
                  >
                    {isUploadingEditCover ? 'Uploading...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // GROUPS HUB DIRECTORY VIEW
  // =========================================================================
  return (
    <div className="max-w-5xl mx-auto py-5 sm:py-6 px-4 space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              <Users className="text-blue-600 dark:text-blue-400" size={21} />
              Groups Hub
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Open any group to see member posts, updates, and discussions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center justify-center gap-2 text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus size={17} />
            Create Group
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All Groups', count: groups.length },
                {
                  id: 'joined',
                  label: 'My Groups',
                  count: groups.filter((g) => g.members.includes(currentUser.id)).length,
                },
                {
                  id: 'discover',
                  label: 'Discover',
                  count: groups.filter((g) => !g.members.includes(currentUser.id)).length,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHubFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums flex items-center gap-1.5 ${
                  hubFilter === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
                <span className={hubFilter === tab.id ? 'text-white/85' : 'text-slate-400'}>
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
              placeholder="Search groups..."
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

      {filteredGroups.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-2">
          <Users size={36} className="mx-auto text-slate-300 dark:text-slate-700" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            No groups found.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGroups.map((group) => {
            const isMember = group.members.includes(currentUser.id);
            const postCount = posts.filter((p) => p.groupId === group.id).length;

            return (
              <div
                key={group.id}
                onClick={() => setSelectedGroupId(group.id)}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600/60 overflow-hidden flex flex-col cursor-pointer group transition-colors"
              >
                <div className="h-36 relative bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={group.coverPhoto}
                    alt={group.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                      {group.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                      {group.privacy === 'public' ? <Globe size={12} /> : <Lock size={12} />}
                      <span className="capitalize">{group.privacy}</span>
                      <span>·</span>
                      <span>{group.members.length} members</span>
                      <span>·</span>
                      <span>{postCount} {postCount === 1 ? 'post' : 'posts'}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 pt-0.5 leading-relaxed">
                      {group.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedGroupId(group.id);
                      }}
                      className="flex-1 py-2 rounded-xl font-semibold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      Open Group
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJoinLeave(group.id);
                      }}
                      className={`px-3.5 py-2 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                        isMember
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {isMember ? (
                        <>
                          <Check size={14} /> Joined
                        </>
                      ) : (
                        'Join'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Create New Group
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Barkada Hangout"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="What is this group about?"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Privacy
                </label>
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value as 'public' | 'private')}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none cursor-pointer"
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Cover Photo
                </label>
                <ImageUploadBox
                  value={coverPhoto}
                  onChange={setCoverPhoto}
                  folder="posts"
                  label="Upload Group Cover"
                  helperText="Recommended landscape image"
                  maxDimension={1280}
                  previewClassName="h-28"
                  onUploadingChange={setIsUploadingCover}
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
                  disabled={isUploadingCover}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs cursor-pointer"
                >
                  {isUploadingCover ? 'Uploading...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
