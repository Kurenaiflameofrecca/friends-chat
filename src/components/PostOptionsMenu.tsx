import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MoreHorizontal,
  Bookmark,
  Link2,
  Share2,
  Edit3,
  Globe,
  Users,
  Lock,
  Trash2,
  Flag,
  Settings,
  Check,
  X,
  Pin,
  Image as ImageIcon,
} from 'lucide-react';
import { Post, PostMediaItem } from '../types';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { getPostMediaItems, savePostMediaFile } from '../utils/postMedia';
import { MediaComposerGrid } from './PostMediaGallery';

interface PostOptionsMenuProps {
  post: Post;
}

const PRIVACY_OPTIONS: { value: Post['privacy']; label: string; desc: string; icon: React.ReactNode }[] = [
  { value: 'public', label: 'Public', desc: 'Anyone on FRIENDS CHAT', icon: <Globe size={15} /> },
  { value: 'friends', label: 'Friends', desc: 'Your friends only', icon: <Users size={15} /> },
  { value: 'only_me', label: 'Only Me', desc: 'Only you can see this', icon: <Lock size={15} /> },
];

export function PostOptionsMenu({ post }: PostOptionsMenuProps) {
  const {
    currentUser,
    updateUserProfile,
    updatePost,
    togglePinPost,
    deletePost,
    sharePost,
    setActiveTab,
  } = useAuth();

  const [open, setOpen] = useState(false);
  const [showPrivacyPicker, setShowPrivacyPicker] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editPrivacy, setEditPrivacy] = useState<Post['privacy']>(post.privacy);
  const [editMedia, setEditMedia] = useState<PostMediaItem[]>(() => getPostMediaItems(post));
  const [isEditUploading, setIsEditUploading] = useState(false);
  const [editUploadError, setEditUploadError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const menuRef = useRef<HTMLDivElement>(null);
  const editFileRef = useRef<HTMLInputElement>(null);
  const isOwner = post.userId === currentUser.id;
  const isFounder = Boolean(currentUser.isFounder);
  const savedPosts = currentUser.savedPosts || [];
  const isSaved = savedPosts.includes(post.id);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowPrivacyPicker(false);
        setConfirmDelete(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setShowPrivacyPicker(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 1800);
  };

  const handleToggleSave = () => {
    const next = isSaved
      ? savedPosts.filter((id) => id !== post.id)
      : [post.id, ...savedPosts];
    updateUserProfile({ savedPosts: next });
    flashStatus(isSaved ? 'Removed from Saved' : 'Saved post!');
    window.setTimeout(() => setOpen(false), 550);
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#post-${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback ignored safely
    }
    flashStatus('Link copied!');
    window.setTimeout(() => setOpen(false), 550);
  };

  const handleShare = () => {
    sharePost(post.id, '', 'public', true);
    flashStatus('Shared to your feed!');
    window.setTimeout(() => setOpen(false), 600);
  };

  const handleOpenEdit = () => {
    setEditContent(post.content);
    setEditPrivacy(post.privacy);
    setEditMedia(getPostMediaItems(post));
    setEditUploadError('');
    setOpen(false);
    setShowEditModal(true);
  };

  const handleEditAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsEditUploading(true);
    setEditUploadError('');
    const added: PostMediaItem[] = [];
    for (const file of Array.from(files)) {
      try {
        const item = await savePostMediaFile(file, { unlimited: isFounder });
        added.push(item);
      } catch (err) {
        setEditUploadError(err instanceof Error ? err.message : `Failed to add ${file.name}`);
      }
    }
    if (added.length > 0) {
      setEditMedia((prev) => [...prev, ...added]);
    }
    setIsEditUploading(false);
    e.target.value = '';
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editContent.trim() && editMedia.length === 0) return;
    updatePost(post.id, {
      content: editContent.trim(),
      privacy: editPrivacy,
      media: editMedia.length > 0 ? editMedia : undefined,
      image: editMedia.length === 1 && editMedia[0].type === 'image' ? editMedia[0].url : undefined,
      videoUrl: editMedia.length === 1 && editMedia[0].type === 'video' ? editMedia[0].url : undefined,
    });
    setShowEditModal(false);
  };

  const handleChangePrivacy = (privacy: Post['privacy']) => {
    updatePost(post.id, { privacy });
    flashStatus(`Audience: ${privacy === 'only_me' ? 'Only Me' : privacy === 'friends' ? 'Friends' : 'Public'}`);
    setShowPrivacyPicker(false);
    window.setTimeout(() => setOpen(false), 500);
  };

  const handleReport = () => {
    db.addReport({
      id: `rep_${Date.now()}`,
      reporterId: currentUser.id,
      targetType: 'post',
      targetId: post.id,
      reason: 'Reported from post options menu',
      createdAt: new Date().toISOString(),
    });
    flashStatus('Post reported');
    window.setTimeout(() => setOpen(false), 650);
  };

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setShowPrivacyPicker(false);
          setConfirmDelete(false);
        }}
        aria-label="Post options"
        title="More options"
        className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer"
      >
        <MoreHorizontal size={20} />
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-40 w-64 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-1.5 space-y-0.5 text-left">
          {statusMsg && (
            <div className="px-3 py-1.5 mb-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
              <Check size={13} />
              {statusMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleToggleSave}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 font-medium cursor-pointer"
          >
            <Bookmark size={16} className={isSaved ? 'fill-blue-600 text-blue-600' : 'text-gray-500'} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-tight">{isSaved ? 'Unsave post' : 'Save post'}</p>
              <p className="text-[10px] text-gray-400">{isSaved ? 'Remove from Saved Posts' : 'Add to your Saved Posts'}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 font-medium cursor-pointer"
          >
            <Share2 size={16} className="text-blue-500" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-tight">Share now to feed</p>
              <p className="text-[10px] text-gray-400">Repost this to your timeline</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
          >
            <Link2 size={16} className="text-gray-500" />
            Copy link
          </button>

          <hr className="border-gray-100 dark:border-gray-800 my-1" />

          {isOwner ? (
            <>
              <button
                type="button"
                onClick={() => {
                  togglePinPost(post.id);
                  flashStatus(post.isPinned ? 'Unpinned from profile' : 'Pinned to profile!');
                  window.setTimeout(() => setOpen(false), 550);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
              >
                <Pin size={16} className={post.isPinned ? 'text-blue-600 fill-blue-600' : 'text-gray-500'} />
                {post.isPinned ? 'Unpin from profile' : 'Pin to profile'}
              </button>

              <button
                type="button"
                onClick={handleOpenEdit}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
              >
                <Edit3 size={16} className="text-gray-500" />
                Edit post
              </button>

              <button
                type="button"
                onClick={() => setShowPrivacyPicker((v) => !v)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
              >
                {post.privacy === 'public' ? <Globe size={16} className="text-gray-500" /> : post.privacy === 'friends' ? <Users size={16} className="text-gray-500" /> : <Lock size={16} className="text-gray-500" />}
                <span className="flex-1 text-left">Edit audience</span>
                <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 capitalize">
                  {post.privacy === 'only_me' ? 'Only Me' : post.privacy}
                </span>
              </button>

              {showPrivacyPicker && (
                <div className="mx-1.5 p-1.5 rounded-xl bg-gray-50 dark:bg-gray-800/80 space-y-0.5">
                  {PRIVACY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleChangePrivacy(opt.value)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left cursor-pointer ${
                        post.privacy === opt.value
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'hover:bg-gray-200/60 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {opt.icon}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold leading-tight">{opt.label}</p>
                        <p className="text-[10px] opacity-70">{opt.desc}</p>
                      </div>
                      {post.privacy === opt.value && <Check size={13} />}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setActiveTab('settings');
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
              >
                <Settings size={16} className="text-gray-500" />
                Post settings
              </button>

              <hr className="border-gray-100 dark:border-gray-800 my-1" />

              {confirmDelete ? (
                <div className="px-2.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 space-y-2">
                  <p className="text-[11px] font-bold text-red-700 dark:text-red-300">Delete this post?</p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        deletePost(post.id);
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-[11px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 size={16} />
                  Delete post
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleReport}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
              >
                <Flag size={16} />
                Report post
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setActiveTab('settings');
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold text-gray-800 dark:text-gray-200 cursor-pointer"
              >
                <Settings size={16} className="text-gray-500" />
                Privacy settings
              </button>
            </>
          )}
        </div>
      )}

      {/* Edit Post Modal (Portal so it never clips inside overflow containers) */}
      {showEditModal &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveEdit}
              className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-bold text-base text-gray-900 dark:text-white">Edit Post</h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
                <input
                  ref={editFileRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={handleEditAddFiles}
                  className="hidden"
                />
                <textarea
                  rows={4}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40 resize-none"
                  placeholder="Update your post..."
                  autoFocus
                />

                {editMedia.length > 0 && (
                  <MediaComposerGrid
                    items={editMedia}
                    onRemove={(id) => setEditMedia((prev) => prev.filter((m) => m.id !== id))}
                    onAddMore={() => editFileRef.current?.click()}
                    isUploading={isEditUploading}
                    uploadingText="Adding photos & videos..."
                  />
                )}

                {editUploadError && (
                  <p className="text-xs font-medium text-red-500">{editUploadError}</p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => editFileRef.current?.click()}
                    disabled={isEditUploading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ImageIcon size={14} />
                    {editMedia.length > 0 ? 'Add more media' : 'Add photos / videos'}
                  </button>
                  <select
                    value={editPrivacy}
                    onChange={(e) => setEditPrivacy(e.target.value as Post['privacy'])}
                    className="bg-gray-100 dark:bg-gray-800 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-800 dark:text-gray-200 outline-none cursor-pointer"
                  >
                    <option value="public">Public</option>
                    <option value="friends">Friends</option>
                    <option value="only_me">Only Me</option>
                  </select>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditUploading || (!editContent.trim() && editMedia.length === 0)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white text-xs font-bold cursor-pointer"
                >
                  {isEditUploading ? 'Uploading...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
