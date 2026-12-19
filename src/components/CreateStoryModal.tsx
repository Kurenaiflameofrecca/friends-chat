import React, { useState, useRef, useEffect } from 'react';
import { X, Image as ImageIcon, Type, Upload, Loader2, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { saveMediaBlob } from '../utils/mediaStore';
import { Story } from '../types';
import { Avatar } from './Avatar';

interface CreateStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const STORY_GRADIENTS = [
  { id: 'blue', label: 'Ocean', className: 'from-blue-600 via-indigo-600 to-violet-700' },
  { id: 'sunset', label: 'Sunset', className: 'from-orange-500 via-rose-500 to-pink-600' },
  { id: 'emerald', label: 'Forest', className: 'from-emerald-500 via-teal-600 to-cyan-700' },
  { id: 'purple', label: 'Berry', className: 'from-fuchsia-600 via-purple-600 to-indigo-700' },
  { id: 'amber', label: 'Gold', className: 'from-amber-500 via-orange-500 to-red-600' },
  { id: 'slate', label: 'Night', className: 'from-slate-800 via-gray-900 to-zinc-950' },
];

export function CreateStoryModal({ isOpen, onClose, onCreated }: CreateStoryModalProps) {
  const { currentUser } = useAuth();
  const [mode, setMode] = useState<'media' | 'text'>('media');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mediaKind, setMediaKind] = useState<'image' | 'video'>('image');
  const [caption, setCaption] = useState('');
  const [textContent, setTextContent] = useState('');
  const [gradient, setGradient] = useState(STORY_GRADIENTS[0].className);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    setCaption('');
    setTextContent('');
    setError('');
    setMode('media');
    setIsSaving(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const isVideo = selected.type.startsWith('video/');
    const isImage = selected.type.startsWith('image/');

    if (!isVideo && !isImage) {
      setError('Please select a photo or video file.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setMediaKind(isVideo ? 'video' : 'image');
    setPreviewUrl(URL.createObjectURL(selected));
    setError('');
  };

  const handleClearMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePublish = async () => {
    setError('');

    if (mode === 'media') {
      if (!file) {
        setError('Please choose a photo or video for your story.');
        return;
      }

      setIsSaving(true);
      try {
        const storedUrl = await saveMediaBlob(file, `story_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
        const newStory: Story = {
          id: `story_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          userId: currentUser.id,
          authorName: currentUser.name,
          authorAvatar: currentUser.avatar,
          mediaUrl: storedUrl,
          mediaType: mediaKind,
          caption: caption.trim() || undefined,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          views: [],
        };
        db.addStory(newStory);
        onCreated();
        resetForm();
        onClose();
      } catch (err) {
        console.error('Story upload failed:', err);
        setError('Could not save your story. Please try again.');
        setIsSaving(false);
      }
      return;
    }

    // Text story
    const trimmed = textContent.trim();
    if (!trimmed) {
      setError('Write something for your text story.');
      return;
    }

    setIsSaving(true);
    try {
      const newStory: Story = {
        id: `story_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: currentUser.id,
        authorName: currentUser.name,
        authorAvatar: currentUser.avatar,
        mediaUrl: '',
        mediaType: 'text',
        text: trimmed,
        bgGradient: gradient,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        views: [],
      };
      db.addStory(newStory);
      onCreated();
      resetForm();
      onClose();
    } catch (err) {
      console.error('Text story save failed:', err);
      setError('Could not publish your story. Please try again.');
      setIsSaving(false);
    }
  };

  const canPublish = mode === 'media' ? Boolean(file) : Boolean(textContent.trim());

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) handleClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2.5">
            <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-8 h-8 rounded-full" iconSize={16} />
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white leading-tight">Create Story</h3>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">Visible for 24 hours</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center justify-center text-gray-600 dark:text-gray-300 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-3 border-b border-gray-100 dark:border-gray-700/80 bg-gray-50 dark:bg-gray-900/50">
          <button
            type="button"
            onClick={() => {
              setMode('media');
              setError('');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
              mode === 'media'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            <ImageIcon size={15} />
            Photo / Video
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('text');
              setError('');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
              mode === 'text'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            <Type size={15} />
            Text Story
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {mode === 'media' ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {previewUrl ? (
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-[9/12] max-h-80 w-full mx-auto flex items-center justify-center">
                  {mediaKind === 'video' ? (
                    <video src={previewUrl} controls className="w-full h-full object-contain" />
                  ) : (
                    <img src={previewUrl} alt="Story preview" className="w-full h-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={handleClearMedia}
                    className="absolute top-2.5 right-2.5 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors"
                    title="Remove media"
                  >
                    <Trash2 size={15} />
                  </button>
                  {caption.trim() && (
                    <div className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-xl bg-black/55 text-white text-xs text-center backdrop-blur-xs pointer-events-none">
                      {caption}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full aspect-[4/3] rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-blue-500 dark:hover:border-blue-400 bg-gray-50 dark:bg-gray-900/40 flex flex-col items-center justify-center gap-3 transition-colors cursor-pointer group"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Upload size={22} />
                  </div>
                  <div className="text-center px-4">
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                      Choose a Photo or Video
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      JPG, PNG, GIF, MP4, or WebM
                    </p>
                  </div>
                </button>
              )}

              <div>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={140}
                  placeholder="Add a caption (optional)..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-700/80 text-sm text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {previewUrl && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                >
                  Change Photo / Video
                </button>
              )}
            </>
          ) : (
            <>
              <div
                className={`relative rounded-2xl bg-gradient-to-br ${gradient} aspect-[9/12] max-h-72 w-full flex items-center justify-center p-6 shadow-inner`}
              >
                <textarea
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  maxLength={220}
                  placeholder="Start typing your story..."
                  className="w-full h-full bg-transparent text-white placeholder-white/70 text-center text-xl font-bold resize-none border-none outline-none flex items-center justify-center leading-relaxed"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">Background</p>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {STORY_GRADIENTS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGradient(g.className)}
                      title={g.label}
                      className={`w-8 h-8 rounded-full bg-gradient-to-br ${g.className} transition-transform ${
                        gradient === g.className
                          ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-gray-800 scale-110'
                          : 'hover:scale-105'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-right text-gray-400">{textContent.length}/220</p>
            </>
          )}

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center gap-2 bg-gray-50 dark:bg-gray-900/40">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            className="flex-1 py-2.5 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={!canPublish || isSaving}
            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            {isSaving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Sharing...
              </>
            ) : (
              'Share to Story'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
