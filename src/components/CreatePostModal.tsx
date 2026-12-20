import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Image as ImageIcon,
  Film,
  Smile,
  Globe,
  Users,
  Lock,
  BarChart3,
  Plus,
  Palette,
  UploadCloud,
  Pin,
  Link2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractImageFileFromClipboard } from '../utils/imageUpload';
import { savePostMediaFile } from '../utils/postMedia';
import { getUserSettings } from '../utils/settingsStore';
import { Avatar } from './Avatar';
import { MediaComposerGrid } from './PostMediaGallery';
import { POST_BG_THEMES, POST_FEELINGS, getPostBgTheme } from '../utils/postStyles';
import { PostMediaItem } from '../types';

export type CreatePostMode = 'default' | 'media' | 'poll';

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: CreatePostMode;
  pageId?: string;
}

const PRESET_IMAGES = [
  'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80',
];

export function CreatePostModal({
  isOpen,
  onClose,
  initialMode = 'default',
  pageId,
}: CreatePostModalProps) {
  const { currentUser, createPost } = useAuth();
  const isFounder = Boolean(currentUser.isFounder);

  const [content, setContent] = useState('');
  const [mediaItems, setMediaItems] = useState<PostMediaItem[]>([]);
  const [privacy, setPrivacy] = useState<'public' | 'friends' | 'only_me'>(
    () => getUserSettings(currentUser.id).defaultPostPrivacy
  );
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [showFeelingPicker, setShowFeelingPicker] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [pinOnPost, setPinOnPost] = useState(false);

  const [bgStyle, setBgStyle] = useState<string>('none');
  const [feeling, setFeeling] = useState<string>('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPrivacy(getUserSettings(currentUser.id).defaultPostPrivacy);
      setUploadError('');
      if (initialMode === 'media') {
        setShowMediaPicker(true);
        setShowPollBuilder(false);
        setShowThemePicker(false);
        setBgStyle('none');
      } else if (initialMode === 'poll') {
        setShowPollBuilder(true);
        setShowMediaPicker(false);
        setShowThemePicker(false);
        setBgStyle('none');
      } else {
        setShowMediaPicker(false);
        setShowPollBuilder(false);
      }
    }
  }, [isOpen, initialMode, currentUser.id]);

  if (!isOpen) return null;

  const activeTheme = mediaItems.length === 0 && !showPollBuilder ? getPostBgTheme(bgStyle) : undefined;
  const cleanPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const hasValidPoll =
    showPollBuilder && pollQuestion.trim().length > 0 && cleanPollOptions.length >= 2;
  const canSubmit = !isUploading && (Boolean(content.trim()) || mediaItems.length > 0 || hasValidPoll);

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setShowMediaPicker(true);
    setBgStyle('none');
    setUploadError('');
    setIsUploading(true);

    const added: PostMediaItem[] = [];
    const errors: string[] = [];

    for (const file of list) {
      try {
        const item = await savePostMediaFile(file, { unlimited: isFounder });
        added.push(item);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Could not add ${file.name}.`);
      }
    }

    if (added.length > 0) {
      setMediaItems((prev) => [...prev, ...added]);
    }
    if (errors.length > 0) {
      setUploadError(errors[0]);
    }
    setIsUploading(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void addFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void addFiles(e.dataTransfer.files);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const file = extractImageFileFromClipboard(e);
    if (!file) return;
    e.preventDefault();
    await addFiles([file]);
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    const isVideo = /\.(mp4|webm|mov|m4v|ogg|ogv)(\?|$)/i.test(trimmed);
    setMediaItems((prev) => [
      ...prev,
      {
        id: `pm_url_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        url: trimmed,
        type: isVideo ? 'video' : 'image',
      },
    ]);
    setBgStyle('none');
    setUrlDraft('');
    setShowUrlInput(false);
    setUploadError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const singleImage = mediaItems.length === 1 && mediaItems[0].type === 'image' ? mediaItems[0].url : undefined;
    const singleVideo = mediaItems.length === 1 && mediaItems[0].type === 'video' ? mediaItems[0].url : undefined;

    createPost(content, singleImage, privacy, {
      media: mediaItems.length > 0 ? mediaItems : undefined,
      videoUrl: singleVideo,
      bgStyle: activeTheme ? activeTheme.id : undefined,
      feeling: feeling || undefined,
      pageId: pageId || undefined,
      isPinned: isFounder && pinOnPost ? true : undefined,
      isFounderUpdate: isFounder ? true : undefined,
      poll: hasValidPoll
        ? {
            question: pollQuestion.trim(),
            options: cleanPollOptions.map((text) => ({ text, votes: [] })),
          }
        : undefined,
    });

    setContent('');
    setMediaItems([]);
    setBgStyle('none');
    setFeeling('');
    setPinOnPost(false);
    setPollQuestion('');
    setPollOptions(['', '']);
    setShowMediaPicker(false);
    setShowPollBuilder(false);
    setShowFeelingPicker(false);
    setShowThemePicker(false);
    setShowUrlInput(false);
    setUrlDraft('');
    setUploadError('');
    onClose();
  };

  const handleAddPollOption = () => {
    if (pollOptions.length >= 4) return;
    setPollOptions((prev) => [...prev, '']);
  };

  const handleRemovePollOption = (idx: number) => {
    if (pollOptions.length <= 2) return;
    setPollOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const photosCount = mediaItems.filter((m) => m.type === 'image').length;
  const videosCount = mediaItems.filter((m) => m.type === 'video').length;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-modal-pop max-h-[92vh] overflow-y-auto">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Header */}
        <div className="relative flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mx-auto">
            {isFounder ? 'Create Post / Update' : 'Create Post'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute right-4 w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* User Info + Feeling */}
          <div className="flex items-center gap-3">
            <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-11 h-11 rounded-full shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">{currentUser.name}</h4>
                {feeling && (
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    is feeling <span className="font-semibold text-slate-900 dark:text-white">{feeling}</span>
                    <button
                      type="button"
                      onClick={() => setFeeling('')}
                      className="ml-1 text-slate-400 hover:text-red-500 cursor-pointer"
                      title="Remove feeling"
                    >
                      ×
                    </button>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-lg text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  {privacy === 'public' && <Globe size={12} />}
                  {privacy === 'friends' && <Users size={12} />}
                  {privacy === 'only_me' && <Lock size={12} />}
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as 'public' | 'friends' | 'only_me')}
                    className="bg-transparent border-none outline-none cursor-pointer text-xs font-medium"
                  >
                    <option value="public" className="bg-white dark:bg-slate-900">Public</option>
                    <option value="friends" className="bg-white dark:bg-slate-900">Friends</option>
                    <option value="only_me" className="bg-white dark:bg-slate-900">Only Me</option>
                  </select>
                </div>

                {isFounder && (
                  <button
                    type="button"
                    onClick={() => setPinOnPost((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      pinOnPost
                        ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Pin size={11} className={pinOnPost ? 'fill-current' : ''} />
                    {pinOnPost ? 'Pinned to profile' : 'Pin post'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Text Area (supports Colored Theme Card when selected) */}
          {activeTheme ? (
            <div className={`rounded-2xl p-6 min-h-[168px] flex items-center justify-center transition-all ${activeTheme.className}`}>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onPaste={handlePaste}
                placeholder={`What's on your mind, ${currentUser.name.split(' ')[0]}?`}
                rows={3}
                className="w-full resize-none border-none outline-none text-center font-display font-bold text-xl sm:text-2xl text-white placeholder-white/70 bg-transparent"
              />
            </div>
          ) : (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={handlePaste}
              placeholder={
                showPollBuilder
                  ? 'Add context for your poll (optional)...'
                  : isFounder
                  ? 'Share an update, announcement, photos, or videos...'
                  : `What's on your mind, ${currentUser.name.split(' ')[0]}?`
              }
              rows={showPollBuilder ? 2 : 4}
              className="w-full resize-none border-none outline-none text-slate-900 dark:text-white placeholder-slate-400 bg-transparent text-base sm:text-lg leading-relaxed"
            />
          )}

          {/* Background Theme Picker */}
          {showThemePicker && mediaItems.length === 0 && !showPollBuilder && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Card theme</span>
              <div className="flex items-center gap-2">
                {POST_BG_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setBgStyle(theme.id)}
                    title={theme.label}
                    className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${theme.previewClassName} ${
                      bgStyle === theme.id
                        ? 'ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-slate-900 scale-110'
                        : 'hover:scale-105'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Feeling / Activity Picker */}
          {showFeelingPicker && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  How are you feeling?
                </span>
                <button
                  type="button"
                  onClick={() => setShowFeelingPicker(false)}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  Done
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {POST_FEELINGS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setFeeling(item);
                      setShowFeelingPicker(false);
                    }}
                    className={`px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ${
                      feeling === item
                        ? 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Poll Builder */}
          {showPollBuilder && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <BarChart3 size={14} className="text-blue-600 dark:text-blue-400" />
                  Create a Poll
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPollBuilder(false);
                    setPollQuestion('');
                    setPollOptions(['', '']);
                  }}
                  className="text-xs text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  Remove
                </button>
              </div>

              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white outline-none focus:border-blue-500"
              />

              <div className="space-y-1.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPollOptions((prev) => prev.map((o, i) => (i === idx ? val : o)));
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePollOption(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer"
                        title="Remove option"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddPollOption}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <Plus size={13} />
                  Add option
                </button>
              )}
            </div>
          )}

          {/* Unlimited Photos & Videos Uploader */}
          {(showMediaPicker || mediaItems.length > 0) && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-3 border border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5 tabular-nums">
                  Photos & Videos
                  {mediaItems.length > 0 && (
                    <span className="text-[11px] font-normal text-slate-400">
                      · {photosCount > 0 ? `${photosCount} photo${photosCount > 1 ? 's' : ''}` : ''}
                      {photosCount > 0 && videosCount > 0 ? ', ' : ''}
                      {videosCount > 0 ? `${videosCount} video${videosCount > 1 ? 's' : ''}` : ''}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowMediaPicker(false);
                    setMediaItems([]);
                    setUploadError('');
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>

              {mediaItems.length > 0 ? (
                <MediaComposerGrid
                  items={mediaItems}
                  onRemove={(id) => setMediaItems((prev) => prev.filter((m) => m.id !== id))}
                  onAddMore={() => fileInputRef.current?.click()}
                  isUploading={isUploading}
                  uploadingText="Saving selected photos & videos..."
                />
              ) : (
                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center text-center rounded-xl border-2 border-dashed p-5 cursor-pointer transition-all ${
                    isDragging
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-blue-400'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2">
                    <UploadCloud size={22} />
                  </div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    Select multiple photos or videos
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isFounder
                      ? 'No limit on count or file size — drag & drop or browse'
                      : 'Drag & drop, browse files, or paste a screenshot'}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <ImageIcon size={13} className="text-emerald-500" />
                      Photos
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Film size={13} className="text-rose-500" />
                      Videos
                    </span>
                  </div>
                </div>
              )}

              {uploadError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{uploadError}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {!showUrlInput ? (
                  <button
                    type="button"
                    onClick={() => setShowUrlInput(true)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 font-medium cursor-pointer"
                  >
                    <Link2 size={12} />
                    Add photo or video link
                  </button>
                ) : (
                  <div className="w-full flex items-center gap-2">
                    <input
                      type="url"
                      placeholder="https://example.com/media.jpg or .mp4"
                      value={urlDraft}
                      onChange={(e) => setUrlDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyUrl();
                        }
                      }}
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleApplyUrl}
                      className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowUrlInput(false);
                        setUrlDraft('');
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {mediaItems.length === 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-400 font-medium">Or pick a quick photo:</span>
                  <div className="grid grid-cols-5 gap-2">
                    {PRESET_IMAGES.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt="Sample preset"
                        referrerPolicy="no-referrer"
                        onClick={() => {
                          setMediaItems((prev) => [
                            ...prev,
                            { id: `preset_${Date.now()}_${idx}`, url, type: 'image' },
                          ]);
                          setBgStyle('none');
                        }}
                        className="w-full h-12 object-cover rounded-lg cursor-pointer hover:opacity-85 border-2 border-transparent hover:border-blue-600 transition-all"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add to Post Options */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="font-semibold text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              Add to your post
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowMediaPicker(true);
                  setShowThemePicker(false);
                  fileInputRef.current?.click();
                }}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  showMediaPicker || mediaItems.length > 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-500'
                }`}
                title="Add Photos or Videos"
              >
                <ImageIcon size={20} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMediaPicker(true);
                  setShowThemePicker(false);
                  fileInputRef.current?.click();
                }}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-rose-500 transition-colors cursor-pointer"
                title="Upload Videos"
              >
                <Film size={20} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPollBuilder((v) => !v);
                  setShowThemePicker(false);
                  setBgStyle('none');
                }}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  showPollBuilder
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-500'
                }`}
                title="Create Poll"
              >
                <BarChart3 size={20} />
              </button>
              <button
                type="button"
                onClick={() => setShowFeelingPicker((v) => !v)}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  showFeelingPicker || feeling
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-500'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-500'
                }`}
                title="Feeling/Activity"
              >
                <Smile size={20} />
              </button>
              {mediaItems.length === 0 && !showPollBuilder && (
                <button
                  type="button"
                  onClick={() => setShowThemePicker((v) => !v)}
                  className={`p-2 rounded-lg transition-colors cursor-pointer ${
                    showThemePicker || bgStyle !== 'none'
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-500'
                  }`}
                  title="Card Theme"
                >
                  <Palette size={20} />
                </button>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!canSubmit}
            className={`w-full py-3 rounded-xl font-bold text-white transition-all shadow-sm ${
              canSubmit
                ? 'bg-blue-600 hover:bg-blue-700 cursor-pointer'
                : 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isUploading
              ? 'Saving media...'
              : mediaItems.length > 0
              ? `Post (${mediaItems.length} ${mediaItems.length === 1 ? 'file' : 'files'})`
              : isFounder
              ? 'Publish Update'
              : 'Post'}
          </button>
        </form>
      </div>
    </div>
  );
}
