import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Camera,
  Edit3,
  MapPin,
  Briefcase,
  GraduationCap,
  Heart,
  Calendar,
  MessageCircle,
  Share2,
  X,
  UserPlus,
  UserCheck,
  Check,
  Plus,
  Pin,
  Bookmark,
  Users,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Post, User } from '../types';
import { ImageUploadBox } from '../components/ImageUploadBox';
import { ReactionButton, ReactionSummary } from '../components/ReactionPicker';
import { Avatar } from '../components/Avatar';
import { LivePostEmbed, isLiveRecapPost } from '../components/LivePostEmbed';
import { PostOptionsMenu } from '../components/PostOptionsMenu';
import { SharedPostCard } from '../components/SharedPostCard';
import { SharePostModal } from '../components/SharePostModal';
import { FounderBadge } from '../components/FounderBadge';
import { PollCard } from '../components/PollCard';
import { PostMediaGallery } from '../components/PostMediaGallery';
import { getPostMediaItems } from '../utils/postMedia';
import { formatRelativeTime, getPostBgTheme } from '../utils/postStyles';

type ProfileTab = 'posts' | 'about' | 'followers' | 'friends' | 'photos' | 'saved';

export function ProfilePage() {
  const {
    currentUser,
    selectedProfileUser,
    setSelectedProfileUser,
    users,
    posts,
    comments,
    reactToPost,
    voteOnPoll,
    addComment,
    likeComment,
    deleteComment,
    updateUserProfile,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriend,
    followUser,
    startConversation,
    setActiveTab,
    setActiveConversationId,
  } = useAuth();

  // Always resolve against live users list so follower counts and Follow state update instantly
  const targetId = selectedProfileUser?.id || currentUser.id;
  const profileUser = users.find((u) => u.id === targetId) || selectedProfileUser || currentUser;
  const isMe = profileUser.id === currentUser.id;
  const usesFollowers = Boolean(profileUser.isFounder);

  const [activeTab, setActiveTabState] = useState<ProfileTab>('posts');
  const [showEditModal, setShowEditModal] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [sharingPost, setSharingPost] = useState<Post | null>(null);
  const [sharedFeedbackPostId, setSharedFeedbackPostId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);
  const [commentInputs, setCommentInputs] = useState<{ [postId: string]: string }>({});

  const [editError, setEditError] = useState('');
  const [profileFeedback, setProfileFeedback] = useState('');
  const avatarSectionRef = useRef<HTMLDivElement>(null);
  const coverSectionRef = useRef<HTMLDivElement>(null);

  const [editForm, setEditForm] = useState({
    name: profileUser.name,
    username: profileUser.username,
    bio: profileUser.bio || '',
    location: profileUser.location || '',
    work: profileUser.work || '',
    education: profileUser.education || '',
    relationship: profileUser.relationship || '',
    avatar: profileUser.avatar || '',
    coverPhoto: profileUser.coverPhoto || '',
  });

  const openEditModal = (focusTarget?: 'avatar' | 'cover') => {
    setEditError('');
    setEditForm({
      name: profileUser.name,
      username: profileUser.username,
      bio: profileUser.bio || '',
      location: profileUser.location || '',
      work: profileUser.work || '',
      education: profileUser.education || '',
      relationship: profileUser.relationship || '',
      avatar: profileUser.avatar || '',
      coverPhoto: profileUser.coverPhoto || '',
    });
    setShowEditModal(true);
    if (focusTarget === 'avatar' || focusTarget === 'cover') {
      window.setTimeout(() => {
        const el = focusTarget === 'avatar' ? avatarSectionRef.current : coverSectionRef.current;
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    }
  };

  useEffect(() => {
    setActiveTabState('posts');
  }, [profileUser.id]);

  useEffect(() => {
    if (!lightboxImage) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [lightboxImage]);

  const userPosts = useMemo(() => {
    return posts
      .filter((p) => p.userId === profileUser.id)
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
        if (pinDiff !== 0) return pinDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [posts, profileUser.id]);

  const savedPostsList = useMemo(() => {
    const savedIds = currentUser.savedPosts || [];
    return posts.filter((p) => savedIds.includes(p.id));
  }, [posts, currentUser.savedPosts]);

  const userFriends = useMemo(
    () => users.filter((u) => profileUser.friends.includes(u.id)),
    [users, profileUser.friends]
  );

  const userFollowers = useMemo(() => {
    const ids = profileUser.followers || [];
    return users.filter((u) => ids.includes(u.id));
  }, [users, profileUser.followers]);

  const isFollowing =
    (profileUser.followers || []).includes(currentUser.id) ||
    (currentUser.following || []).includes(profileUser.id);
  const isAlreadyFriend = currentUser.friends.includes(profileUser.id);
  const hasSentRequest =
    currentUser.sentRequests.includes(profileUser.id) ||
    profileUser.friendRequests.includes(currentUser.id);
  const hasReceivedRequest = currentUser.friendRequests.includes(profileUser.id);

  const photoPosts = useMemo(() => userPosts.filter((p) => Boolean(p.image)), [userPosts]);

  const handleOpenShare = (post: Post) => {
    setSharingPost(post);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingPhoto) return;
    setEditError('');

    const trimmedName = editForm.name.trim();
    const trimmedUsername = editForm.username.trim().replace(/^@/, '');
    if (!trimmedName) {
      setEditError('Full name cannot be empty.');
      return;
    }
    if (!trimmedUsername) {
      setEditError('Username cannot be empty.');
      return;
    }
    const duplicate = users.find(
      (u) => u.id !== currentUser.id && u.username.toLowerCase() === trimmedUsername.toLowerCase()
    );
    if (duplicate) {
      setEditError('That username is already taken by another account.');
      return;
    }

    const res = updateUserProfile({
      name: trimmedName,
      username: trimmedUsername,
      bio: editForm.bio.trim(),
      location: editForm.location.trim(),
      work: editForm.work.trim(),
      education: editForm.education.trim(),
      relationship: editForm.relationship,
      avatar: editForm.avatar,
      coverPhoto: editForm.coverPhoto,
    });
    if (!res.ok) {
      setEditError(res.error || 'Could not save profile changes.');
      return;
    }

    setShowEditModal(false);
    setProfileFeedback('Profile updated!');
    window.setTimeout(() => {
      setProfileFeedback((cur) => (cur === 'Profile updated!' ? '' : cur));
    }, 3000);
  };

  const handleCommentSubmit = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = commentInputs[postId];
    if (text && text.trim()) {
      addComment(postId, text);
      setCommentInputs({ ...commentInputs, [postId]: '' });
    }
  };

  const handleStartChat = () => {
    const convId = startConversation(profileUser.id);
    setActiveConversationId(convId);
    setActiveTab('messenger');
  };

  const handleOpenUserProfile = (user: User) => {
    setSelectedProfileUser(user);
    setActiveTabState('posts');
  };

  const renderPostCard = (post: Post) => {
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
                if (fullAuthor) handleOpenUserProfile(fullAuthor);
              }}
              className="shrink-0 cursor-pointer"
            >
              <Avatar src={author.avatar} alt={author.name} className="w-10 h-10 rounded-full" />
            </button>
            <div className="min-w-0">
              <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                {author.name}
                {post.feeling && (
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    {' '}is feeling <span className="font-semibold text-slate-800 dark:text-slate-200">{post.feeling}</span>
                  </span>
                )}
                {post.sharedPost && (
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    {' '}shared <span className="font-semibold text-slate-800 dark:text-slate-200">{post.sharedPost.author.name}</span>&apos;s post
                  </span>
                )}
              </h4>
              <span className="text-xs text-slate-400">{formatRelativeTime(post.createdAt)}</span>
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
            className="flex items-center justify-center gap-2 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm cursor-pointer transition-colors"
          >
            <MessageCircle size={17} /> Comment
          </button>
          <button
            type="button"
            onClick={() => handleOpenShare(post)}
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
          <form onSubmit={(e) => handleCommentSubmit(post.id, e)} className="flex gap-2">
            <input
              type="text"
              placeholder="Write a comment..."
              value={commentInputs[post.id] || ''}
              onChange={(e) => setCommentInputs({ ...commentInputs, [post.id]: e.target.value })}
              className="flex-1 bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-3.5 py-1.5 rounded-full text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </form>
          {postComments.map((c) => {
            const cAuthor = users.find((u) => u.id === c.userId || u.id === c.author.id) || c.author;
            const cLikes = c.likes || [];
            const isCLiked = cLikes.includes(currentUser.id);
            const canDel = c.userId === currentUser.id || Boolean(currentUser.isFounder || currentUser.isAdmin);
            return (
              <div key={c.id} className="flex items-start gap-2 text-xs group">
                <Avatar src={cAuthor.avatar} alt={cAuthor.name} className="w-6 h-6 rounded-full mt-0.5 shrink-0" iconSize={13} />
                <div className="flex-1 min-w-0">
                  <div className="inline-block bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 px-3 py-1.5 rounded-xl">
                    <span className="font-bold text-slate-900 dark:text-white">{cAuthor.name}</span> {c.content}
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
  };

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: 'posts', label: 'Posts', count: userPosts.length },
    { id: 'about', label: 'About' },
    ...(usesFollowers || userFollowers.length > 0
      ? [{ id: 'followers' as const, label: 'Followers', count: userFollowers.length }]
      : []),
    { id: 'friends', label: 'Friends', count: userFriends.length },
    { id: 'photos', label: 'Photos', count: photoPosts.length },
    ...(isMe ? [{ id: 'saved' as const, label: 'Saved', count: savedPostsList.length }] : []),
  ];

  return (
    <div className="max-w-5xl mx-auto pb-14 bg-slate-50 dark:bg-slate-950 min-h-[calc(100vh-3.5rem)]">
      {/* Cover Photo & Profile Header */}
      <div className="bg-white dark:bg-slate-900 shadow-2xs border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto">
          {/* Cover Photo */}
          <div className="h-48 sm:h-72 relative bg-gradient-to-br from-slate-200 via-blue-100 to-slate-300 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950 overflow-hidden">
            {profileUser.coverPhoto ? (
              <button
                type="button"
                onClick={() => setLightboxImage({ src: profileUser.coverPhoto, alt: `${profileUser.name}'s cover photo` })}
                className="w-full h-full block cursor-zoom-in"
              >
                <img src={profileUser.coverPhoto} alt="" className="w-full h-full object-cover" />
              </button>
            ) : (
              isMe && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 pointer-events-none">
                  <Camera size={32} className="mb-1.5 opacity-60" />
                  <p className="text-xs font-semibold opacity-75">No cover photo yet</p>
                </div>
              )
            )}
            {isMe && (
              <button
                type="button"
                onClick={() => openEditModal('cover')}
                className="absolute bottom-4 right-4 bg-white/95 dark:bg-slate-800/95 text-slate-900 dark:text-white px-3.5 py-2 rounded-xl font-semibold text-xs shadow-md hover:bg-white dark:hover:bg-slate-700 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Camera size={16} />
                {profileUser.coverPhoto ? 'Edit Cover' : 'Add Cover Photo'}
              </button>
            )}
          </div>

          {/* Profile Details Bar */}
          <div className="px-5 sm:px-6 pb-4 flex flex-col sm:flex-row items-center sm:items-end justify-between -mt-16 sm:-mt-20 gap-4 relative">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-left">
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    profileUser.avatar &&
                    setLightboxImage({ src: profileUser.avatar, alt: profileUser.name })
                  }
                  className={`block rounded-full ${profileUser.avatar ? 'cursor-zoom-in' : 'cursor-default'}`}
                >
                  <Avatar
                    src={profileUser.avatar}
                    alt={profileUser.name}
                    className="w-32 h-32 sm:w-36 sm:h-36 rounded-full border-4 border-white dark:border-slate-900 shadow-xl"
                    iconSize={58}
                  />
                </button>
                {isMe && (
                  <button
                    type="button"
                    onClick={() => openEditModal('avatar')}
                    title={profileUser.avatar ? 'Change profile picture' : 'Add profile picture'}
                    className="absolute bottom-2 right-2 w-9 h-9 bg-slate-200 dark:bg-slate-700 rounded-full flex items-center justify-center text-slate-800 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors shadow cursor-pointer"
                  >
                    <Camera size={17} />
                  </button>
                )}
              </div>
              <div className="pt-1 sm:pt-2">
                <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {profileUser.name}
                  </h1>
                  {isMe && profileUser.isFounder && <FounderBadge size="sm" />}
                </div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  @{profileUser.username}
                  {usesFollowers || userFollowers.length > 0 ? (
                    <>
                      {' · '}
                      <button
                        type="button"
                        onClick={() => setActiveTabState('followers')}
                        className="font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
                      >
                        {userFollowers.length} {userFollowers.length === 1 ? 'follower' : 'followers'}
                      </button>
                    </>
                  ) : null}
                  {!usesFollowers && (
                    <>
                      {' · '}
                      <button
                        type="button"
                        onClick={() => setActiveTabState('friends')}
                        className="font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
                      >
                        {userFriends.length} {userFriends.length === 1 ? 'friend' : 'friends'}
                      </button>
                    </>
                  )}
                </p>
                {profileUser.statusNote && (
                  <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-1">
                    “{profileUser.statusNote}”
                  </p>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {isMe ? (
                <button
                  type="button"
                  onClick={() => openEditModal()}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center gap-2 text-sm transition-colors cursor-pointer"
                >
                  <Edit3 size={16} />
                  Edit Profile
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleStartChat}
                    className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm transition-colors cursor-pointer"
                  >
                    <MessageCircle size={17} />
                    Message
                  </button>

                  {usesFollowers ? (
                    <button
                      type="button"
                      onClick={() => followUser(profileUser.id)}
                      className={`font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm transition-colors cursor-pointer ${
                        isFollowing
                          ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                      }`}
                    >
                      {isFollowing ? <Check size={17} /> : <Plus size={17} />}
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  ) : isAlreadyFriend ? (
                    <button
                      type="button"
                      onClick={() => removeFriend(profileUser.id)}
                      className="bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 text-slate-900 dark:text-white font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm transition-colors cursor-pointer"
                    >
                      <UserCheck size={17} />
                      Friends
                    </button>
                  ) : hasReceivedRequest ? (
                    <button
                      type="button"
                      onClick={() => acceptFriendRequest(profileUser.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center gap-2 text-sm transition-colors cursor-pointer"
                    >
                      <UserPlus size={17} />
                      Accept Request
                    </button>
                  ) : hasSentRequest ? (
                    <button
                      type="button"
                      disabled
                      className="bg-slate-100 dark:bg-slate-800 text-slate-400 font-semibold px-4 py-2.5 rounded-xl text-sm cursor-not-allowed flex items-center gap-2"
                    >
                      Request Sent
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => sendFriendRequest(profileUser.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center gap-2 text-sm transition-colors cursor-pointer"
                    >
                      <UserPlus size={17} />
                      Add Friend
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <hr className="border-slate-200/80 dark:border-slate-800 mx-5 sm:mx-6" />

          {/* Tabs */}
          <div className="flex px-4 sm:px-6 gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTabState(tab.id)}
                  className={`py-3 px-3.5 font-semibold text-sm border-b-2 transition-colors whitespace-nowrap cursor-pointer tabular-nums flex items-center gap-1.5 ${
                    isActive
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.id === 'saved' && <Bookmark size={14} />}
                  {tab.label}
                  {typeof tab.count === 'number' && (
                    <span className="text-xs font-medium opacity-70">{tab.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Profile Body */}
      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-4">
        {profileFeedback && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shadow-xs">
            <CheckCircle2 size={16} />
            <span>{profileFeedback}</span>
          </div>
        )}
        {activeTab === 'posts' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Left Intro Card */}
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Intro</h3>
                {profileUser.bio && (
                  <p className="text-sm text-center text-slate-600 dark:text-slate-300 leading-relaxed">
                    {profileUser.bio}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center tabular-nums">
                  <div>
                    <p className="font-bold text-sm text-slate-900 dark:text-white">{userPosts.length}</p>
                    <p className="text-[11px] text-slate-400">Posts</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTabState(usesFollowers ? 'followers' : 'friends')}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg py-0.5 transition-colors"
                  >
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {usesFollowers ? userFollowers.length : userFriends.length}
                    </p>
                    <p className="text-[11px] text-slate-400">{usesFollowers ? 'Followers' : 'Friends'}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTabState('photos')}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg py-0.5 transition-colors"
                  >
                    <p className="font-bold text-sm text-slate-900 dark:text-white">{photoPosts.length}</p>
                    <p className="text-[11px] text-slate-400">Photos</p>
                  </button>
                </div>
                <hr className="border-slate-100 dark:border-slate-800" />
                <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                  {profileUser.work && (
                    <div className="flex items-center gap-3">
                      <Briefcase size={16} className="text-slate-400 shrink-0" />
                      <span className="truncate">{profileUser.work}</span>
                    </div>
                  )}
                  {profileUser.education && (
                    <div className="flex items-center gap-3">
                      <GraduationCap size={16} className="text-slate-400 shrink-0" />
                      <span className="truncate">{profileUser.education}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <MapPin size={16} className="text-slate-400 shrink-0" />
                    <span className="truncate">
                      Lives in <strong className="font-semibold">{profileUser.location || 'FRIENDS CHAT'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Heart size={16} className="text-slate-400 shrink-0" />
                    <span>{profileUser.relationship || 'Single'}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar size={16} className="text-slate-400 shrink-0" />
                    <span>Joined {new Date(profileUser.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                {isMe && (
                  <button
                    type="button"
                    onClick={() => openEditModal()}
                    className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    Edit Details
                  </button>
                )}
              </div>
            </div>

            {/* Right Posts Stream */}
            <div className="md:col-span-2 space-y-4">
              {userPosts.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-10 text-center text-slate-400 shadow-2xs border border-slate-200/80 dark:border-slate-800 text-sm">
                  No posts shared yet.
                </div>
              ) : (
                userPosts.map(renderPostCard)
              )}
            </div>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              About {profileUser.name}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Briefcase className="text-blue-600 dark:text-blue-400 shrink-0" size={18} />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Work</p>
                    <p className="text-slate-500 dark:text-slate-400">{profileUser.work || 'Not specified'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <GraduationCap className="text-blue-600 dark:text-blue-400 shrink-0" size={18} />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Education</p>
                    <p className="text-slate-500 dark:text-slate-400">{profileUser.education || 'Not specified'}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <MapPin className="text-blue-600 dark:text-blue-400 shrink-0" size={18} />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Location</p>
                    <p className="text-slate-500 dark:text-slate-400">{profileUser.location || 'Not specified'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Heart className="text-blue-600 dark:text-blue-400 shrink-0" size={18} />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Relationship</p>
                    <p className="text-slate-500 dark:text-slate-400">{profileUser.relationship || 'Single'}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'followers' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              Followers ({userFollowers.length})
            </h3>
            {userFollowers.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-2">
                <Users size={34} className="mx-auto text-slate-300 dark:text-slate-700" />
                <p className="text-sm text-slate-500 dark:text-slate-400">No followers yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {userFollowers.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleOpenUserProfile(f)}
                    className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-4 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                  >
                    <Avatar src={f.avatar} alt={f.name} className="w-12 h-12 rounded-full shrink-0" iconSize={22} />
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{f.name}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{f.username}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'friends' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              Friends ({userFriends.length})
            </h3>
            {userFriends.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
                No friends added yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {userFriends.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleOpenUserProfile(f)}
                    className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-4 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
                  >
                    <Avatar src={f.avatar} alt={f.name} className="w-12 h-12 rounded-full shrink-0" iconSize={22} />
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{f.name}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{f.username}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'photos' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              Photos ({photoPosts.length})
            </h3>
            {photoPosts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
                No photos uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                {photoPosts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLightboxImage({ src: p.image!, alt: p.content || 'Photo' })}
                    className="rounded-xl overflow-hidden shadow-2xs aspect-square bg-slate-200 dark:bg-slate-800 cursor-zoom-in block"
                  >
                    <img
                      src={p.image}
                      alt=""
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'saved' && isMe && (
          <div className="max-w-2xl mx-auto space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2 tabular-nums">
              <Bookmark size={18} className="text-blue-600 dark:text-blue-400" />
              Saved Posts ({savedPostsList.length})
            </h3>
            {savedPostsList.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
                Posts you save from the feed will show up here.
              </div>
            ) : (
              savedPostsList.map(renderPostCard)
            )}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEditModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-4 space-y-4">
              {editError && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Username</label>
                  <input
                    type="text"
                    value={editForm.username}
                    onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bio</label>
                <textarea
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  rows={2}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Location</label>
                  <input
                    type="text"
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Relationship</label>
                  <select
                    value={editForm.relationship}
                    onChange={(e) => setEditForm({ ...editForm, relationship: e.target.value })}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/30"
                  >
                    <option value="">Not specified</option>
                    <option value="Single">Single</option>
                    <option value="In a relationship">In a relationship</option>
                    <option value="Engaged">Engaged</option>
                    <option value="Married">Married</option>
                    <option value="It's complicated">It&apos;s complicated</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Work</label>
                  <input
                    type="text"
                    value={editForm.work}
                    onChange={(e) => setEditForm({ ...editForm, work: e.target.value })}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Education</label>
                  <input
                    type="text"
                    value={editForm.education}
                    onChange={(e) => setEditForm({ ...editForm, education: e.target.value })}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-sm text-slate-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div ref={avatarSectionRef}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Profile Picture</label>
                <ImageUploadBox
                  value={editForm.avatar}
                  onChange={(url) => setEditForm((prev) => ({ ...prev, avatar: url }))}
                  folder="users"
                  label="Upload Profile Picture"
                  helperText="Choose a photo from your device"
                  maxDimension={384}
                  previewClassName="h-36"
                  onUploadingChange={setIsUploadingPhoto}
                />
              </div>

              <div ref={coverSectionRef}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Cover Photo</label>
                <ImageUploadBox
                  value={editForm.coverPhoto}
                  onChange={(url) => setEditForm((prev) => ({ ...prev, coverPhoto: url }))}
                  folder="users"
                  label="Upload Cover Photo"
                  helperText="Recommended landscape photo"
                  maxDimension={960}
                  previewClassName="h-36"
                  onUploadingChange={setIsUploadingPhoto}
                />
              </div>

              <button
                type="submit"
                disabled={isUploadingPhoto}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-bold py-3 rounded-xl transition-colors shadow-xs cursor-pointer disabled:cursor-not-allowed"
              >
                {isUploadingPhoto ? 'Uploading photo...' : 'Save Changes'}
              </button>
            </form>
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
    </div>
  );
}
