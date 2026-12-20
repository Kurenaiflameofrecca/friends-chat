import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Plus,
  Film,
  Search,
  X,
  Upload,
  Loader2,
  Bookmark,
  Video,
  Trash2,
  Music,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { Reel } from '../types';
import { saveMediaBlob } from '../utils/mediaStore';
import { getUserSettings } from '../utils/settingsStore';
import { ReelCard } from '../components/ReelCard';

type ReelFilter = 'all' | 'videos' | 'saved';

const REEL_CATEGORIES = [
  'All',
  'Lifestyle',
  'Tech',
  'Comedy',
  'Music',
  'Travel',
  'Food',
  'Gaming',
];

export function ReelsPage() {
  const { currentUser } = useAuth();
  const [reels, setReels] = useState<Reel[]>(() => db.getReels());
  const [filter, setFilter] = useState<ReelFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMuted, setIsMuted] = useState(true);
  const [copiedReelId, setCopiedReelId] = useState<string | null>(null);

  // Create Reel Modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [caption, setCaption] = useState('');
  const [audioTitle, setAudioTitle] = useState('');
  const [category, setCategory] = useState('Lifestyle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [mediaType, setMediaType] = useState<'video' | 'image'>('video');
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const userSettings = getUserSettings(currentUser.id);
  const autoPlay = userSettings.autoPlayVideos;

  const refreshReels = useCallback(() => {
    setReels(db.getReels());
  }, []);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_reels') {
        refreshReels();
      }
    };
    window.addEventListener('fc-cloud-updated', refreshReels);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc-cloud-updated', refreshReels);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshReels]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetModal = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setCaption('');
    setAudioTitle('');
    setCategory('Lifestyle');
    setUploadError('');
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCloseModal = () => {
    if (isUploading) return;
    resetModal();
    setShowUploadModal(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setUploadError('Please select a video (MP4, WebM, MOV) or photo.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setMediaType(isVideo ? 'video' : 'image');
    setPreviewUrl(URL.createObjectURL(file));
    setUploadError('');
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    if (!selectedFile) {
      setUploadError('Please select a video or photo to post.');
      return;
    }
    if (!caption.trim()) {
      setUploadError('Please add a caption for your reel.');
      return;
    }

    setIsUploading(true);
    setUploadError('');
    try {
      const storedUrl = await saveMediaBlob(
        selectedFile,
        `reel_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      );

      const newReel: Reel = {
        id: `reel_${Date.now()}`,
        userId: currentUser.id,
        authorName: currentUser.name,
        authorAvatar: currentUser.avatar,
        videoUrl: storedUrl,
        mediaType,
        caption: caption.trim(),
        audioTitle: audioTitle.trim() || `Original Audio • ${currentUser.name}`,
        category,
        likes: [],
        saves: [],
        shares: 0,
        views: 0,
        comments: [],
        createdAt: new Date().toISOString(),
      };

      db.addReel(newReel);
      refreshReels();
      resetModal();
      setShowUploadModal(false);
      setFilter('all');
      setCategoryFilter('All');
      setSearchQuery('');
    } catch (err) {
      console.error('Reel upload failed:', err);
      setUploadError('Could not save your reel. Please try again.');
      setIsUploading(false);
    }
  };

  const handleLike = (reelId: string) => {
    const allReels = db.getReels();
    const target = allReels.find((item) => item.id === reelId);
    if (!target) return;
    if (target.likes.includes(currentUser.id)) {
      target.likes = target.likes.filter((id) => id !== currentUser.id);
    } else {
      target.likes.push(currentUser.id);
    }
    db.saveReels(allReels);
    setReels([...allReels]);
  };

  const handleSave = (reelId: string) => {
    db.toggleSaveReel(reelId, currentUser.id);
    refreshReels();
  };

  const handleShare = (reelId: string) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#reel-${reelId}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    db.incrementReelShares(reelId);
    refreshReels();
    setCopiedReelId(reelId);
    window.setTimeout(() => {
      setCopiedReelId((prev) => (prev === reelId ? null : prev));
    }, 2000);
  };

  const handleAddComment = (reelId: string, text: string) => {
    db.addReelComment(reelId, {
      id: `rc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: currentUser.id,
      authorName: currentUser.name,
      authorAvatar: currentUser.avatar,
      text,
      createdAt: new Date().toISOString(),
    });
    refreshReels();
  };

  const handleDelete = (reelId: string) => {
    db.deleteReel(reelId);
    refreshReels();
  };

  const handleRecordView = useCallback((reelId: string) => {
    db.incrementReelViews(reelId);
    setReels(db.getReels());
  }, []);

  const filteredReels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reels.filter((r) => {
      if (filter === 'videos' && r.mediaType === 'image') return false;
      if (filter === 'saved' && !(r.saves || []).includes(currentUser.id)) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (q) {
        const match =
          r.caption.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q) ||
          (r.audioTitle || '').toLowerCase().includes(q) ||
          (r.category || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [reels, filter, categoryFilter, searchQuery, currentUser.id]);

  const videoCount = reels.filter((r) => r.mediaType !== 'image').length;
  const savedCount = reels.filter((r) => (r.saves || []).includes(currentUser.id)).length;

  return (
    <div className="max-w-lg mx-auto py-6 px-4 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-200 dark:border-gray-800">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Film className="text-blue-600 dark:text-blue-400" />
            Reels Hub
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Watch, like, comment, save, and share short videos
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUploadModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow flex items-center gap-2 text-sm transition-all shrink-0"
        >
          <Plus size={18} />
          Create Reel
        </button>
      </div>

      {/* Search + Filter Controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reels, hashtags, audio, or creators..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filter === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            All ({reels.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('videos')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              filter === 'videos'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            <Video size={13} />
            Videos ({videoCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('saved')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
              filter === 'saved'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            <Bookmark size={13} />
            Saved ({savedCount})
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {REEL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold transition-all border ${
                categoryFilter === cat
                  ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-gray-900 dark:border-white'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Reels Feed */}
      {filteredReels.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-10 text-center space-y-3">
          <Film size={40} className="mx-auto text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
            {filter === 'saved'
              ? 'You have not saved any reels yet.'
              : searchQuery.trim()
              ? `No reels matched "${searchQuery}".`
              : 'No reels found for this filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setCategoryFilter('All');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            Show All Reels
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredReels.map((reel) => (
            <ReelCard
              key={reel.id}
              reel={reel}
              isMuted={isMuted}
              autoPlay={autoPlay}
              onToggleMute={() => setIsMuted((m) => !m)}
              onLike={handleLike}
              onSave={handleSave}
              onShare={handleShare}
              onAddComment={handleAddComment}
              onDelete={handleDelete}
              onRecordView={handleRecordView}
              isCopied={copiedReelId === reel.id}
            />
          ))}
        </div>
      )}

      {/* Create Reel Modal */}
      {showUploadModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-gray-900 w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Film className="text-blue-600" size={20} />
                Create New Reel
              </h3>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isUploading}
                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-300"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpload} className="p-5 space-y-4 overflow-y-auto">
              {/* Video / Photo Upload */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Reel Video or Photo
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {previewUrl ? (
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-[9/12] max-h-64 w-full flex items-center justify-center">
                    {mediaType === 'video' ? (
                      <video
                        src={previewUrl}
                        controls
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <img
                        src={previewUrl}
                        alt="Reel preview"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (previewUrl) URL.revokeObjectURL(previewUrl);
                        setSelectedFile(null);
                        setPreviewUrl('');
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="absolute top-2.5 right-2.5 p-2 rounded-full bg-black/65 hover:bg-black/85 text-white"
                      title="Remove file"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-8 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-400 bg-gray-50 dark:bg-gray-800/50 flex flex-col items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Upload size={22} />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                        Upload Video or Photo
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        MP4, WebM, MOV, JPG, or PNG
                      </p>
                    </div>
                  </button>
                )}

                {previewUrl && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 w-full py-1.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                  >
                    Change Video / Photo
                  </button>
                )}
              </div>

              {/* Caption */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Caption
                </label>
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a caption and add #hashtags..."
                  className="w-full bg-gray-100 dark:bg-gray-800 px-3 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Audio Title + Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                    <Music size={12} />
                    Audio / Music
                  </label>
                  <input
                    type="text"
                    value={audioTitle}
                    onChange={(e) => setAudioTitle(e.target.value)}
                    placeholder={`Original Audio • ${currentUser.name.split(' ')[0]}`}
                    className="w-full bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-xl text-xs text-gray-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-xl text-xs text-gray-900 dark:text-white border-none outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {REEL_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {uploadError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
                  {uploadError}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isUploading}
                  className="flex-1 bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 font-semibold py-2.5 rounded-xl text-sm cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !selectedFile || !caption.trim()}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl text-sm shadow cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
                >
                  {isUploading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    'Post Reel'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
