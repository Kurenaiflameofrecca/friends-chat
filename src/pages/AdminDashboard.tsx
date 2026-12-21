import React, { useEffect, useState } from 'react';
import {
  Shield,
  Crown,
  Users,
  FileText,
  AlertTriangle,
  CheckCircle,
  Trash2,
  UserCog,
  Ban,
  Check,
  Search,
  X,
  Image as ImageIcon,
  Film,
  Megaphone,
  Pin,
  Globe,
  Users as UsersIcon,
  Lock,
  Palette,
  Send,
  UploadCloud,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { Avatar } from '../components/Avatar';
import { FounderBadge } from '../components/FounderBadge';
import { MediaComposerGrid } from '../components/PostMediaGallery';
import { POST_BG_THEMES, getPostBgTheme } from '../utils/postStyles';
import { getPostMediaItems, savePostMediaFile } from '../utils/postMedia';
import { resolveUserAge } from '../utils/age';
import { PostMediaItem, User } from '../types';

export function AdminDashboard() {
  const {
    currentUser,
    users,
    posts,
    createPost,
    togglePinPost,
    deletePost,
    toggleUserAdmin,
    toggleBanUser,
    founderDeleteUser,
    resolveReport,
    setSelectedProfileUser,
    setActiveTab,
    syncNow,
  } = useAuth();
  const reports = db.getReports();
  const isFounder = Boolean(currentUser.isFounder);
  const hasAccess = Boolean(currentUser.isFounder || currentUser.isAdmin);

  const [memberSearch, setMemberSearch] = useState('');
  const [isSyncingUsers, setIsSyncingUsers] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Founder Update & Unlimited Media Composer state
  const [updateText, setUpdateText] = useState('');
  const [updateMedia, setUpdateMedia] = useState<PostMediaItem[]>([]);
  const [updatePrivacy, setUpdatePrivacy] = useState<'public' | 'friends' | 'only_me'>('public');
  const [updateBgStyle, setUpdateBgStyle] = useState('none');
  const [updatePin, setUpdatePin] = useState(true);
  const [showThemeRow, setShowThemeRow] = useState(false);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const updateFileRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!hasAccess) return;
    void syncNow();
  }, [hasAccess, syncNow]);

  const DAY_MS = 24 * 60 * 60 * 1000;
  const isNewMember = (user: User) => {
    if (user.isFounder || !user.createdAt) return false;
    const createdMs = new Date(user.createdAt).getTime();
    return Number.isFinite(createdMs) && Date.now() - createdMs <= DAY_MS;
  };
  const newMemberCount24h = users.filter(isNewMember).length;

  if (!hasAccess) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center space-y-4">
        <Shield size={64} className="mx-auto text-red-500" />
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Access Denied</h2>
        <p className="text-gray-500">You do not have Founder or Administrator privileges to access this dashboard.</p>
      </div>
    );
  }

  const filteredUsers = users
    .filter((u) => {
      if (!memberSearch.trim()) return true;
      const q = memberSearch.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const founderDiff = Number(Boolean(b.isFounder)) - Number(Boolean(a.isFounder));
      if (founderDiff !== 0) return founderDiff;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

  const handleConfirmDeleteUser = () => {
    if (!userToDelete) return;
    const targetName = userToDelete.name;
    const res = founderDeleteUser(userToDelete.id);
    setUserToDelete(null);
    if (res.ok) {
      setStatusMessage({
        type: 'success',
        text: `${targetName}'s account and all associated content have been permanently deleted.`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text: res.error || 'Could not delete account.',
      });
    }
  };

  const handleAddFounderFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setIsUploadingMedia(true);
    setUpdateBgStyle('none');
    const added: PostMediaItem[] = [];
    const failed: string[] = [];
    for (const file of list) {
      try {
        const item = await savePostMediaFile(file, { unlimited: true });
        added.push(item);
      } catch (err) {
        failed.push(err instanceof Error ? err.message : file.name);
      }
    }
    if (added.length > 0) {
      setUpdateMedia((prev) => [...prev, ...added]);
    }
    if (failed.length > 0) {
      setStatusMessage({ type: 'error', text: `Could not add: ${failed[0]}` });
    }
    setIsUploadingMedia(false);
  };

  const handlePublishFounderUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingMedia || (!updateText.trim() && updateMedia.length === 0)) return;

    const singleImg =
      updateMedia.length === 1 && updateMedia[0].type === 'image' ? updateMedia[0].url : undefined;
    const singleVid =
      updateMedia.length === 1 && updateMedia[0].type === 'video' ? updateMedia[0].url : undefined;
    const theme = updateMedia.length === 0 ? getPostBgTheme(updateBgStyle) : undefined;

    createPost(updateText.trim(), singleImg, updatePrivacy, {
      media: updateMedia.length > 0 ? updateMedia : undefined,
      videoUrl: singleVid,
      bgStyle: theme ? theme.id : undefined,
      isPinned: updatePin ? true : undefined,
      isFounderUpdate: true,
    });

    const countLabel =
      updateMedia.length > 0
        ? ` with ${updateMedia.length} ${updateMedia.length === 1 ? 'file' : 'files'}`
        : '';
    setStatusMessage({
      type: 'success',
      text: `Your update has been published to the feed${countLabel}!`,
    });
    setUpdateText('');
    setUpdateMedia([]);
    setUpdateBgStyle('none');
    setShowThemeRow(false);
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-lg ${
              isFounder
                ? 'bg-gradient-to-br from-amber-500 to-yellow-600'
                : 'bg-blue-600'
            }`}
          >
            {isFounder ? <Crown size={26} /> : <Shield size={26} />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {isFounder ? 'Founder Control Center' : 'Admin Control Center'}
              </h1>
              {isFounder && <FounderBadge size="sm" />}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isFounder
                ? `Welcome, ${currentUser.name} — full ownership, member deletion, roles, and moderation.`
                : 'Platform statistics and content moderation.'}
            </p>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-xs font-semibold border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="hover:opacity-75 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center font-bold">
            <Users size={24} />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-semibold">Total Users</p>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{users.length}</h3>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/40 text-green-600 flex items-center justify-center font-bold">
            <FileText size={24} />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-semibold">Total Posts</p>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{posts.length}</h3>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-600 flex items-center justify-center font-bold">
            <CheckCircle size={24} />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-semibold">Platform Status</p>
            <h3 className="text-xl font-bold text-green-500">Operational</h3>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/40 text-red-600 flex items-center justify-center font-bold">
            <AlertTriangle size={24} />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-semibold">Open Reports</p>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{reports.length}</h3>
          </div>
        </div>
      </div>

      {/* Founder Update & Unlimited Media Composer (Founder Only) */}
      {isFounder && (
        <form
          onSubmit={handlePublishFounderUpdate}
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-amber-200/80 dark:border-amber-800/60 p-5 sm:p-6 space-y-4"
        >
          <input
            ref={updateFileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={(e) => {
              if (e.target.files) void handleAddFounderFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Megaphone size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  Post an Update
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                    Unlimited Media
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Publish announcements, news, or unlimited photos and videos directly to FRIENDS CHAT.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-center cursor-pointer"
            >
              View Feed →
            </button>
          </div>

          {/* Textarea or Theme Card */}
          {updateMedia.length === 0 && getPostBgTheme(updateBgStyle) ? (
            <div className={`rounded-2xl p-6 min-h-[140px] flex items-center justify-center ${getPostBgTheme(updateBgStyle)!.className}`}>
              <textarea
                value={updateText}
                onChange={(e) => setUpdateText(e.target.value)}
                rows={3}
                placeholder="Write your update or announcement..."
                className="w-full resize-none border-none outline-none bg-transparent text-center font-display font-bold text-xl text-white placeholder-white/70"
              />
            </div>
          ) : (
            <textarea
              value={updateText}
              onChange={(e) => setUpdateText(e.target.value)}
              rows={3}
              placeholder="Write your update, announcement, or caption for your photos & videos..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-500/40 resize-none"
            />
          )}

          {/* Theme Picker */}
          {showThemeRow && updateMedia.length === 0 && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Card theme</span>
              <div className="flex items-center gap-2 flex-wrap">
                {POST_BG_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setUpdateBgStyle(theme.id)}
                    title={theme.label}
                    className={`w-7 h-7 rounded-lg cursor-pointer transition-transform ${theme.previewClassName} ${
                      updateBgStyle === theme.id
                        ? 'ring-2 ring-amber-500 ring-offset-2 dark:ring-offset-slate-900 scale-110'
                        : 'hover:scale-105'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Media Drop Zone or Preview Grid */}
          {updateMedia.length > 0 ? (
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold tabular-nums">
                  {updateMedia.length} {updateMedia.length === 1 ? 'file' : 'files'} attached (no limit)
                </span>
                <button
                  type="button"
                  onClick={() => setUpdateMedia([])}
                  className="text-xs font-semibold text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <MediaComposerGrid
                items={updateMedia}
                onRemove={(id) => setUpdateMedia((prev) => prev.filter((m) => m.id !== id))}
                onAddMore={() => updateFileRef.current?.click()}
                isUploading={isUploadingMedia}
                uploadingText="Saving photos & videos..."
              />
            </div>
          ) : (
            <div
              onClick={() => !isUploadingMedia && updateFileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingMedia(true);
              }}
              onDragLeave={() => setIsDraggingMedia(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingMedia(false);
                if (e.dataTransfer.files?.length) void handleAddFounderFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col sm:flex-row items-center justify-center gap-3 rounded-xl border-2 border-dashed p-4 cursor-pointer transition-all ${
                isDraggingMedia
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-amber-400'
              }`}
            >
              <UploadCloud size={22} className="text-amber-500 shrink-0" />
              <div className="text-center sm:text-left">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Drag & drop or click to attach unlimited photos & videos
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Upload as many images and videos as you want with no file-count or size restriction.
                </p>
              </div>
            </div>
          )}

          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateFileRef.current?.click()}
                disabled={isUploadingMedia}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                <ImageIcon size={14} />
                Photos
              </button>
              <button
                type="button"
                onClick={() => updateFileRef.current?.click()}
                disabled={isUploadingMedia}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                <Film size={14} />
                Videos
              </button>
              {updateMedia.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowThemeRow((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    showThemeRow || updateBgStyle !== 'none'
                      ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Palette size={14} />
                  Theme
                </button>
              )}
              <button
                type="button"
                onClick={() => setUpdatePin((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  updatePin
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Pin size={13} className={updatePin ? 'fill-current' : ''} />
                {updatePin ? 'Pinned' : 'Pin'}
              </button>

              <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-xl text-xs text-slate-700 dark:text-slate-300">
                {updatePrivacy === 'public' && <Globe size={13} />}
                {updatePrivacy === 'friends' && <UsersIcon size={13} />}
                {updatePrivacy === 'only_me' && <Lock size={13} />}
                <select
                  value={updatePrivacy}
                  onChange={(e) => setUpdatePrivacy(e.target.value as 'public' | 'friends' | 'only_me')}
                  className="bg-transparent border-none outline-none cursor-pointer text-xs font-semibold"
                >
                  <option value="public" className="bg-white dark:bg-slate-900">Public</option>
                  <option value="friends" className="bg-white dark:bg-slate-900">Friends</option>
                  <option value="only_me" className="bg-white dark:bg-slate-900">Only Me</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isUploadingMedia || (!updateText.trim() && updateMedia.length === 0)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white disabled:text-slate-500 text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-colors"
            >
              <Send size={14} />
              {isUploadingMedia ? 'Saving...' : 'Publish Update'}
            </button>
          </div>
        </form>
      )}

      {/* Reports & Moderation */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <h3 className="font-bold text-lg text-gray-900 dark:text-white">Content Moderation & Reports</h3>
        {reports.length === 0 ? (
          <p className="text-gray-400 text-sm py-6 text-center">No reported items requiring moderation.</p>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <div key={rep.id} className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-xs text-red-600 uppercase tracking-wider">{rep.targetType} Report</span>
                  <p className="text-sm text-gray-800 dark:text-gray-200 mt-1">{rep.reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => resolveReport(rep.id)}
                  className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                >
                  <Check size={14} />
                  Resolve
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User Management */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">Member & Role Management</h3>
            <p className="text-xs text-gray-400">
              {users.length} accounts on platform
              {newMemberCount24h > 0 && (
                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                  +{newMemberCount24h} new (24h)
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-xl flex-1 sm:w-64">
              <Search size={15} className="text-gray-400 shrink-0" />
              <input
                type="text"
                placeholder="Search user to manage..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-full bg-transparent text-xs text-gray-900 dark:text-white outline-none placeholder-gray-400"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (isSyncingUsers) return;
                setIsSyncingUsers(true);
                try {
                  await syncNow();
                } finally {
                  setIsSyncingUsers(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors cursor-pointer shrink-0"
              title="Sync latest accounts from server"
            >
              <RefreshCw size={14} className={isSyncingUsers ? 'animate-spin text-blue-600' : ''} />
              Sync
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {filteredUsers.length === 0 ? (
            <p className="text-center text-xs text-gray-400 py-6">No matching users found.</p>
          ) : (
            filteredUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800"
              >
                <div
                  onClick={() => {
                    setSelectedProfileUser(u);
                    setActiveTab('profile');
                  }}
                  className="flex items-center gap-3 cursor-pointer group min-w-0"
                >
                  <Avatar src={u.avatar} alt={u.name} className="w-10 h-10 rounded-full shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white group-hover:underline truncate">
                        {u.name}
                      </h4>
                      {isFounder && u.isFounder && <FounderBadge size="xs" />}
                      {(!u.isFounder || !isFounder) && u.isAdmin && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
                          Admin
                        </span>
                      )}
                      {u.isBanned && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400">
                          Suspended
                        </span>
                      )}
                      {isNewMember(u) && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                          NEW
                        </span>
                      )}
                      {u.phoneVerified && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300">
                          SMS Verified
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 truncate">
                      @{u.username} • {u.email || u.phone || 'Member'}
                      {(() => {
                        const memberAge = resolveUserAge(u);
                        return memberAge ? <> • {memberAge} yrs old</> : null;
                      })()}
                      {u.createdAt && !Number.isNaN(new Date(u.createdAt).getTime()) && (
                        <> • Joined {new Date(u.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {u.isFounder ? (
                    <span
                      className={`text-xs px-3 py-1 rounded-full font-bold ${
                        isFounder
                          ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                          : 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {isFounder ? 'App Founder' : 'Admin'}
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleUserAdmin(u.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          u.isAdmin
                            ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 hover:bg-blue-200'
                            : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600'
                        }`}
                        title={u.isAdmin ? 'Remove Admin role' : 'Promote to Admin'}
                      >
                        <UserCog size={13} />
                        {u.isAdmin ? 'Remove Admin' : 'Make Admin'}
                      </button>

                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => toggleBanUser(u.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            u.isBanned
                              ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200'
                              : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 hover:bg-amber-200'
                          }`}
                        >
                          <Ban size={13} />
                          {u.isBanned ? 'Restore' : 'Suspend'}
                        </button>
                      )}

                      {isFounder && u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => setUserToDelete(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white cursor-pointer transition-colors"
                          title={`Delete ${u.name}'s account permanently`}
                        >
                          <Trash2 size={13} />
                          Delete Account
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Platform Posts Moderation */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg text-gray-900 dark:text-white">Recent Feed Posts</h3>
          <span className="text-xs text-gray-400">{posts.length} posts</span>
        </div>
        {posts.length === 0 ? (
          <p className="text-gray-400 text-sm py-6 text-center">No posts yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {posts.slice(0, 20).map((post) => {
              const mediaCount = getPostMediaItems(post).length;
              return (
                <div
                  key={post.id}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      <span className="font-bold text-gray-900 dark:text-white">{post.author.name}</span>
                      <span className="text-gray-400">· {new Date(post.createdAt).toLocaleDateString()}</span>
                      {post.isPinned && (
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-0.5">
                          <Pin size={10} className="fill-current" /> Pinned
                        </span>
                      )}
                      {mediaCount > 0 && (
                        <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                          {mediaCount} {mediaCount === 1 ? 'media' : 'media files'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 line-clamp-2">
                      {post.content || (post.sharedPost ? `Shared post from ${post.sharedPost.author.name}` : 'Media post')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isFounder && post.userId === currentUser.id && (
                      <button
                        type="button"
                        onClick={() => togglePinPost(post.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          post.isPinned
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                        }`}
                        title={post.isPinned ? 'Unpin post' : 'Pin post'}
                      >
                        <Pin size={12} className={post.isPinned ? 'fill-current' : ''} />
                        {post.isPinned ? 'Unpin' : 'Pin'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deletePost(post.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-200 text-xs font-semibold cursor-pointer"
                      title="Delete post"
                    >
                      <Trash2 size={13} />
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Founder Account Deletion Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold text-base">
                <Trash2 size={18} />
                <span>Delete User Account?</span>
              </div>
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
              <Avatar src={userToDelete.avatar} alt={userToDelete.name} className="w-11 h-11 rounded-full shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-sm text-gray-900 dark:text-white truncate">{userToDelete.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  @{userToDelete.username} • {userToDelete.email || userToDelete.phone || 'Member'}
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              This will permanently remove <span className="font-bold">{userToDelete.name}</span>&apos;s account along with all of their posts, comments, stories, reels, marketplace listings, and chats. This cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow cursor-pointer"
              >
                <Trash2 size={14} />
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
