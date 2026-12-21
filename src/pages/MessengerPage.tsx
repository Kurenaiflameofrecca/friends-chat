import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  Send,
  Image as ImageIcon,
  Phone,
  Video,
  Info,
  CheckCheck,
  X,
  Loader2,
  Download,
  UploadCloud,
  Paperclip,
  Mic,
  Music,
  Square,
  Trash2,
  ShoppingBag,
  MapPin,
  MoreVertical,
  Smile,
  RotateCcw,
  Copy,
  Check,
  ExternalLink,
  User as UserIcon,
  ShieldBan,
  ShieldCheck,
  Film,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { getUserSettings, saveUserSettings } from '../utils/settingsStore';
import { MessageAudio, MessageVideo, ReactionType } from '../types';
import { REACTIONS, getReactionOption } from '../components/ReactionPicker';
import { uploadImageFile, extractImageFileFromClipboard } from '../utils/imageUpload';
import {
  isAudioFile,
  validateAudioFile,
  uploadAudioBlob,
  formatAudioDuration,
  formatFileSize,
  getBestRecorderMimeType,
} from '../utils/audioUpload';
import { isVideoFile, validateVideoFile, uploadVideoFile } from '../utils/videoUpload';
import { ChatAudioPlayer } from '../components/ChatAudioPlayer';
import { Avatar } from '../components/Avatar';

export function MessengerPage() {
  const {
    currentUser,
    users,
    conversations,
    messages,
    sendMessage,
    unsendMessage,
    reactToMessage,
    activeConversationId,
    setActiveConversationId,
    markConversationAsRead,
    setActiveTab,
    setSelectedProfileUser,
  } = useAuth();
  const { startCall } = useCall();

  const [messageText, setMessageText] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [imageFileName, setImageFileName] = useState('');
  const [audioAttachment, setAudioAttachment] = useState<MessageAudio | null>(null);
  const [videoAttachment, setVideoAttachment] = useState<MessageVideo | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadingLabel, setUploadingLabel] = useState('Preparing file...');
  const [uploadError, setUploadError] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isFilesMenuOpen, setIsFilesMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [openMenuMsgId, setOpenMenuMsgId] = useState<string | null>(null);
  const [openReactionMsgId, setOpenReactionMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [infoSearchQuery, setInfoSearchQuery] = useState('');
  const [settingsTick, setSettingsTick] = useState(0);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>(Array(20).fill(18));

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const filesMenuRef = useRef<HTMLDivElement>(null);
  const dragCounterRef = useRef(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordingStartTimeRef = useRef<number>(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const recordingActionRef = useRef<'cancel' | 'preview' | 'send'>('preview');
  const hasAutoSelectedRef = useRef(false);

  // Default to first conversation once on desktop only so mobile users start cleanly on the full-width Chats list
  useEffect(() => {
    if (hasAutoSelectedRef.current) return;
    if (activeConversationId) {
      hasAutoSelectedRef.current = true;
      return;
    }
    if (conversations.length > 0 && window.innerWidth >= 768) {
      const myConvs = conversations.filter(c => c.participantIds.includes(currentUser.id));
      if (myConvs.length > 0) {
        hasAutoSelectedRef.current = true;
        setActiveConversationId(myConvs[0].id);
      }
    }
  }, [conversations, activeConversationId, currentUser.id, setActiveConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeConversationId]);

  useEffect(() => {
    if (activeConversationId) {
      markConversationAsRead(activeConversationId);
    }
  }, [activeConversationId, messages.length, markConversationAsRead]);

  // Close Files menu when clicking outside
  useEffect(() => {
    if (!isFilesMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (filesMenuRef.current && !filesMenuRef.current.contains(e.target as Node)) {
        setIsFilesMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isFilesMenuOpen]);

  // Close message 3-dot / reaction popovers when clicking anywhere outside
  useEffect(() => {
    if (!openMenuMsgId && !openReactionMsgId) return;
    const handleClosePopovers = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-msg-popover-root="true"]')) return;
      setOpenMenuMsgId(null);
      setOpenReactionMsgId(null);
    };
    document.addEventListener('mousedown', handleClosePopovers);
    return () => document.removeEventListener('mousedown', handleClosePopovers);
  }, [openMenuMsgId, openReactionMsgId]);

  const stopRecordingResources = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (analyserRafRef.current !== null) {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordingSeconds(0);
    setAudioLevels(Array(20).fill(18));
  }, []);

  // Ensure mic resources are cleaned up on unmount
  useEffect(() => {
    return () => {
      recordingActionRef.current = 'cancel';
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      stopRecordingResources();
    };
  }, [stopRecordingResources]);

  const activeConv = conversations.find(c => c.id === activeConversationId);
  const activeMessages = messages.filter(m => m.conversationId === activeConversationId);

  const otherParticipantId = activeConv?.participantIds.find(id => id !== currentUser.id);
  const otherParticipantUser = otherParticipantId ? users.find((u) => u.id === otherParticipantId) : undefined;
  const fallbackParticipantInfo = otherParticipantId ? activeConv?.participants[otherParticipantId] : null;
  const otherParticipantInfo = otherParticipantUser
    ? {
        name: otherParticipantUser.name,
        avatar: otherParticipantUser.avatar,
        isOnline: otherParticipantUser.isOnline,
      }
    : fallbackParticipantInfo;

  const userSettings = getUserSettings(currentUser.id);
  void settingsTick;
  const isPeerBlocked = Boolean(otherParticipantId && userSettings.blockedUserIds.includes(otherParticipantId));
  const currencySymbol = userSettings.currency === 'PHP' ? '₱' : userSettings.currency === 'EUR' ? '€' : '$';

  const activeMarketplaceItem = [...activeMessages]
    .reverse()
    .find((m) => m.marketplaceItem)?.marketplaceItem;

  const sharedPhotos = activeMessages.filter((m) => !m.isUnsent && m.image);
  const sharedVideos = activeMessages.filter((m) => !m.isUnsent && m.video);
  const sharedAudios = activeMessages.filter((m) => !m.isUnsent && m.audio);
  const matchingInfoMessages = infoSearchQuery.trim()
    ? activeMessages.filter(
        (m) =>
          !m.isUnsent &&
          m.text?.toLowerCase().includes(infoSearchQuery.trim().toLowerCase())
      )
    : [];

  const handleStartCall = (type: 'audio' | 'video') => {
    if (!activeConv || !otherParticipantId || !otherParticipantInfo) return;
    void startCall(
      {
        id: otherParticipantId,
        name: otherParticipantInfo.name,
        avatar: otherParticipantInfo.avatar,
        isOnline: otherParticipantInfo.isOnline,
      },
      type,
      activeConv.id
    );
  };

  const handleToggleBlockPeer = () => {
    if (!otherParticipantId) return;
    const latest = getUserSettings(currentUser.id);
    const nextBlocked = latest.blockedUserIds.includes(otherParticipantId)
      ? latest.blockedUserIds.filter((id) => id !== otherParticipantId)
      : [...latest.blockedUserIds, otherParticipantId];
    saveUserSettings(currentUser.id, { ...latest, blockedUserIds: nextBlocked });
    setSettingsTick((t) => t + 1);
  };

  const clearAttachment = () => {
    setImagePreview('');
    setImageFileName('');
    setAudioAttachment(null);
    setVideoAttachment(null);
    setUploadProgress(null);
    setUploadError('');
  };

  const handleAttachPhoto = async (file: File) => {
    setUploadError('');
    setAudioAttachment(null);
    setVideoAttachment(null);
    setUploadProgress(null);
    setUploadingLabel('Preparing photo...');
    setIsUploadingMedia(true);
    try {
      const result = await uploadImageFile(file, 'messages', { maxDimension: 1280 });
      setImagePreview(result.url);
      setImageFileName(result.fileName);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load photo.');
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleAttachVideo = async (file: File) => {
    setUploadError('');
    const validationErr = validateVideoFile(file);
    if (validationErr) {
      setUploadError(validationErr);
      return;
    }
    setImagePreview('');
    setImageFileName('');
    setAudioAttachment(null);
    setVideoAttachment(null);
    setUploadProgress(0);
    setUploadingLabel('Uploading video...');
    setIsUploadingMedia(true);
    try {
      const uploaded = await uploadVideoFile(file, (pct) => {
        setUploadProgress(pct);
        setUploadingLabel(pct < 100 ? `Uploading video... ${pct}%` : 'Processing video...');
      });
      setVideoAttachment(uploaded);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload video.');
    } finally {
      setIsUploadingMedia(false);
      setUploadProgress(null);
    }
  };

  const handleAttachAudio = async (file: File) => {
    setUploadError('');
    const validationErr = validateAudioFile(file);
    if (validationErr) {
      setUploadError(validationErr);
      return;
    }
    setImagePreview('');
    setImageFileName('');
    setVideoAttachment(null);
    setUploadProgress(null);
    setUploadingLabel('Uploading audio...');
    setIsUploadingMedia(true);
    try {
      const uploaded = await uploadAudioBlob(file, file.name, 'music');
      setAudioAttachment({
        url: uploaded.url,
        type: 'music',
        name: uploaded.name,
        duration: uploaded.duration,
        size: uploaded.size,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load audio file.');
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleAttachPhoto(file);
    }
    e.target.value = '';
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleAttachVideo(file);
    }
    e.target.value = '';
  };

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleAttachAudio(file);
    }
    e.target.value = '';
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const file = extractImageFileFromClipboard(e);
    if (file) {
      e.preventDefault();
      void handleAttachPhoto(file);
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDraggingOver(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (isVideoFile(file)) {
      void handleAttachVideo(file);
    } else if (isAudioFile(file)) {
      void handleAttachAudio(file);
    } else {
      void handleAttachPhoto(file);
    }
  };

  const startVoiceRecording = async () => {
    setIsFilesMenuOpen(false);
    setUploadError('');

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setUploadError('Voice recording is not supported in this browser. You can upload an audio file instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = getBestRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recordingActionRef.current = 'preview';
      recordingStartTimeRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const action = recordingActionRef.current;
        const durationSec = Math.max(1, (Date.now() - recordingStartTimeRef.current) / 1000);
        const chunks = [...audioChunksRef.current];
        const rawFinalMime = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
        const finalMime = rawFinalMime.startsWith('video/')
          ? rawFinalMime.replace('video/', 'audio/')
          : rawFinalMime;

        stopRecordingResources();

        if (action === 'cancel' || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: finalMime });
        const ext = finalMime.includes('mp4') ? 'm4a' : finalMime.includes('ogg') ? 'ogg' : 'webm';
        const fileName = `voice-message-${Date.now()}.${ext}`;

        void (async () => {
          setUploadingLabel(action === 'send' ? 'Sending voice message...' : 'Saving voice message...');
          setIsUploadingMedia(true);
          try {
            const uploaded = await uploadAudioBlob(blob, fileName, 'voice', durationSec);
            const audioData: MessageAudio = {
              url: uploaded.url,
              type: 'voice',
              name: uploaded.name,
              duration: uploaded.duration ?? durationSec,
              size: uploaded.size,
            };

            if (action === 'send' && activeConversationId) {
              sendMessage(activeConversationId, '', undefined, audioData);
            } else {
              setImagePreview('');
              setImageFileName('');
              setVideoAttachment(null);
              setAudioAttachment(audioData);
            }
          } catch (err) {
            setUploadError(err instanceof Error ? err.message : 'Could not save voice message.');
          } finally {
            setIsUploadingMedia(false);
          }
        })();
      };

      // Live microphone waveform visualizer
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioContextRef.current = ctx;

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const updateLevels = () => {
            analyser.getByteFrequencyData(dataArray);
            const bars: number[] = [];
            for (let i = 0; i < 20; i++) {
              const val = dataArray[i % dataArray.length] || 0;
              bars.push(Math.max(16, Math.min(100, Math.round((val / 255) * 100))));
            }
            setAudioLevels(bars);
            analyserRafRef.current = window.requestAnimationFrame(updateLevels);
          };
          updateLevels();
        }
      } catch {
        // Visualizer is optional; recording still works cleanly
      }

      setIsRecording(true);
      setRecordingSeconds(0);
      recorder.start();

      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartTimeRef.current) / 1000);
        setRecordingSeconds(elapsed);
      }, 250);
    } catch (err) {
      stopRecordingResources();
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow mic access in your browser to send voice messages.'
          : 'Could not access your microphone. You can still upload a voice recording or music file.';
      setUploadError(message);
    }
  };

  const stopRecording = (action: 'cancel' | 'preview' | 'send') => {
    recordingActionRef.current = action;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingResources();
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingMedia || isRecording) return;
    if ((!messageText.trim() && !imagePreview && !audioAttachment && !videoAttachment) || !activeConversationId) return;
    sendMessage(
      activeConversationId,
      messageText,
      imagePreview || undefined,
      audioAttachment || undefined,
      undefined,
      undefined,
      videoAttachment || undefined
    );
    setMessageText('');
    clearAttachment();
  };

  const myConversations = conversations
    .filter(c => c.participantIds.includes(currentUser.id))
    .filter(c => {
      if (!searchQuery.trim()) return true;
      const otherId = c.participantIds.find(id => id !== currentUser.id);
      const liveUser = otherId ? users.find((u) => u.id === otherId) : undefined;
      const name = liveUser?.name || (otherId ? c.participants[otherId]?.name || '' : '');
      return name.toLowerCase().includes(searchQuery.toLowerCase());
    });

  const hasAttachment = Boolean(imagePreview || audioAttachment || videoAttachment);

  return (
    <div className="flex h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-3.5rem)] w-full min-w-0 bg-white dark:bg-gray-900 overflow-hidden relative">
      {/* Hidden File Inputs for Photos, Videos, and Music/Audio */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoChange}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*,.mp4,.mov,.webm,.m4v,.mkv,.3gp"
        onChange={handleVideoChange}
        className="hidden"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac,.webm,.opus"
        onChange={handleAudioChange}
        className="hidden"
      />

      {/* Left Conversation List Sidebar (full-width on mobile when no chat is open) */}
      <div
        className={`${
          activeConv && otherParticipantInfo ? 'hidden md:flex' : 'flex'
        } w-full md:w-80 border-r border-gray-200 dark:border-gray-800 flex-col shrink-0 min-w-0`}
      >
        <div className="p-4 border-b border-gray-200 dark:border-gray-800">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Chats</h2>
          <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-full">
            <Search size={18} className="text-gray-400" />
            <input
              type="text"
              placeholder="Search Messenger"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-xs w-full text-gray-900 dark:text-white placeholder-gray-400"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {myConversations.length === 0 ? (
            <p className="text-center text-gray-400 text-xs py-8">No conversations yet.</p>
          ) : (
            myConversations.map(conv => {
              const otherId = conv.participantIds.find(id => id !== currentUser.id);
              const liveUser = otherId ? users.find((u) => u.id === otherId) : undefined;
              const fallbackP = otherId ? conv.participants[otherId] : null;
              const participant = liveUser
                ? { name: liveUser.name, avatar: liveUser.avatar, isOnline: liveUser.isOnline }
                : fallbackP;
              const isSelected = conv.id === activeConversationId;
              const unreadCount = conv.unreadCount?.[currentUser.id] || 0;

              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    if (isRecording) stopRecording('cancel');
                    setActiveConversationId(conv.id);
                    markConversationAsRead(conv.id);
                  }}
                  className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-900/30'
                      : 'hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <div className="relative shrink-0">
                    <Avatar src={participant?.avatar} alt={participant?.name} className="w-12 h-12 rounded-full" iconSize={22} />
                    {participant?.isOnline && (
                      <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white dark:border-gray-900" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className={`text-sm truncate ${unreadCount > 0 ? 'font-extrabold text-gray-950 dark:text-white' : 'font-bold text-gray-900 dark:text-white'}`}>
                        {participant?.name}
                      </h4>
                      <span className={`text-[10px] shrink-0 ${unreadCount > 0 ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-400'}`}>
                        {conv.lastMessageTime ? new Date(conv.lastMessageTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className={`text-xs truncate ${unreadCount > 0 ? 'font-semibold text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'}`}>
                        {conv.lastMessage}
                      </p>
                      {unreadCount > 0 && (
                        <span className="shrink-0 bg-blue-600 text-white text-[10px] font-bold min-w-5 h-5 px-1.5 rounded-full flex items-center justify-center">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Window with Drag & Drop Photo + Music/Audio Support */}
      {activeConv && otherParticipantInfo ? (
        <div
          className="relative flex-1 min-w-0 flex flex-col h-full bg-gray-50 dark:bg-gray-950"
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {/* Drag-and-drop overlay */}
          {isDraggingOver && (
            <div className="absolute inset-0 z-30 bg-blue-600/15 backdrop-blur-xs border-4 border-dashed border-blue-500 flex flex-col items-center justify-center pointer-events-none m-2 rounded-2xl">
              <div className="bg-white dark:bg-gray-900 px-6 py-5 rounded-2xl shadow-2xl flex flex-col items-center gap-2">
                <UploadCloud size={36} className="text-blue-600" />
                <p className="text-sm font-bold text-gray-900 dark:text-white">Drop photo, video, or audio here to attach</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Images, Videos (MP4, MOV, WebM), or Audio (MP3, WAV, M4A, OGG)</p>
              </div>
            </div>
          )}

          {/* Chat Header */}
          <div className="px-2.5 sm:px-6 py-2.5 sm:py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 shadow-xs shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => {
                  if (isRecording) stopRecording('cancel');
                  setShowInfoDrawer(false);
                  setActiveConversationId(null);
                }}
                aria-label="Back to chats"
                title="Back to chats"
                className="md:hidden w-9 h-9 rounded-full flex items-center justify-center text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 shrink-0 cursor-pointer"
              >
                <ArrowLeft size={20} />
              </button>
              <div
                onClick={() => {
                  if (otherParticipantUser) {
                    setSelectedProfileUser(otherParticipantUser);
                    setActiveTab('profile');
                  }
                }}
                className={`flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 ${otherParticipantUser ? 'cursor-pointer group' : ''}`}
              >
              <div className="relative">
                <Avatar src={otherParticipantInfo.avatar} alt={otherParticipantInfo.name} className="w-10 h-10 rounded-full" />
                {otherParticipantInfo.isOnline && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900" />
                )}
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-sm text-gray-900 dark:text-white group-hover:underline truncate">
                  {otherParticipantInfo.name}
                </h4>
                <p className="text-[10px] text-green-500 font-semibold">
                  {otherParticipantInfo.isOnline ? 'Active Now' : 'Offline'}
                </p>
              </div>
              </div>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-2 text-blue-600 dark:text-blue-400 shrink-0">
              <button
                type="button"
                onClick={() => handleStartCall('audio')}
                className="p-2 hover:bg-blue-50 dark:hover:bg-gray-800 rounded-full transition-all cursor-pointer"
                title="Start audio call"
              >
                <Phone size={20} />
              </button>
              <button
                type="button"
                onClick={() => handleStartCall('video')}
                className="p-2 hover:bg-blue-50 dark:hover:bg-gray-800 rounded-full transition-all cursor-pointer"
                title="Start video call"
              >
                <Video size={20} />
              </button>
              <button
                type="button"
                onClick={() => setShowInfoDrawer((prev) => !prev)}
                className={`p-2 rounded-full transition-all cursor-pointer ${
                  showInfoDrawer
                    ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                    : 'hover:bg-blue-50 dark:hover:bg-gray-800'
                }`}
                title="Conversation info"
              >
                <Info size={20} />
              </button>
            </div>
          </div>

          {/* Marketplace Pinned Product Banner */}
          {activeMarketplaceItem && (
            <div className="px-5 py-2.5 bg-blue-50/95 dark:bg-blue-950/45 border-b border-blue-100 dark:border-blue-900/60 flex items-center justify-between gap-3 text-xs shadow-2xs backdrop-blur-xs">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={activeMarketplaceItem.imageUrl}
                  alt={activeMarketplaceItem.title}
                  className="w-11 h-11 rounded-lg object-cover border border-blue-200 dark:border-blue-800 shrink-0 shadow-2xs"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-blue-600 text-white">
                      Marketplace Inquiry
                    </span>
                    {activeMarketplaceItem.category && (
                      <span className="text-gray-500 dark:text-gray-400 text-[11px] truncate">
                        • {activeMarketplaceItem.category}
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-gray-900 dark:text-white truncate text-xs sm:text-sm">
                    {activeMarketplaceItem.title}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-black text-sm text-blue-600 dark:text-blue-400">
                  {currencySymbol}{activeMarketplaceItem.price.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('marketplace')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <ShoppingBag size={13} />
                  <span className="hidden sm:inline">View Item</span>
                </button>
              </div>
            </div>
          )}

          {/* Messages Thread */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {activeMessages.map((msg, msgIdx) => {
              const isMe = msg.senderId === currentUser.id;
              const isTopMsg = msgIdx < 2;
              const isImageOnly = Boolean(
                msg.image && !msg.text?.trim() && !msg.audio && !msg.video && !msg.marketplaceItem && !msg.sharedPost
              );
              const isVideoOnly = Boolean(
                msg.video && !msg.text?.trim() && !msg.image && !msg.audio && !msg.marketplaceItem && !msg.sharedPost
              );
              const isMediaOnly = isImageOnly || isVideoOnly;
              const reactionsMap = msg.reactions || {};
              const reactionEntries = Object.entries(reactionsMap) as [string, ReactionType][];
              const myReaction = reactionsMap[currentUser.id];
              const isMenuOpen = openMenuMsgId === msg.id;
              const isReactionOpen = openReactionMsgId === msg.id;

              const groupedReactions = reactionEntries.reduce<Record<ReactionType, number>>((acc, [, r]) => {
                acc[r] = (acc[r] || 0) + 1;
                return acc;
              }, {} as Record<ReactionType, number>);
              const groupedList = (Object.entries(groupedReactions) as [ReactionType, number][])
                .sort((a, b) => b[1] - a[1]);

              const reactorNames = reactionEntries
                .map(([uid, type]) => {
                  const uName =
                    uid === currentUser.id
                      ? 'You'
                      : users.find((u) => u.id === uid)?.name || 'User';
                  return `${uName} (${getReactionOption(type).emoji})`;
                })
                .join(', ');

              if (msg.isUnsent) {
                return (
                  <div key={msg.id} className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    {!isMe && (
                      <Avatar src={otherParticipantInfo.avatar} alt={otherParticipantInfo.name} className="w-8 h-8 rounded-full mb-1" iconSize={16} />
                    )}
                    <div className="px-3.5 py-2 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-100/70 dark:bg-gray-900/50 text-xs italic text-gray-500 dark:text-gray-400">
                      {isMe ? 'You unsent a message' : `${otherParticipantInfo.name} unsent a message`}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`group/msg flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMe && (
                    <Avatar src={otherParticipantInfo.avatar} alt={otherParticipantInfo.name} className="w-8 h-8 rounded-full mb-1" iconSize={16} />
                  )}

                  {/* Message Column (Bubble + Reactions) */}
                  <div className={`relative flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-sm`}>
                    <div className={`flex items-center gap-1.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                      {/* Bubble */}
                      <div
                        className={`rounded-2xl text-sm overflow-hidden ${
                          isMediaOnly
                            ? 'bg-transparent'
                            : isMe
                            ? 'bg-blue-600 text-white rounded-br-xs px-3.5 py-2.5'
                            : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-bl-xs border border-gray-200 dark:border-gray-700 shadow-xs px-3.5 py-2.5'
                        }`}
                      >
                        {msg.marketplaceItem && (
                          <div className="mb-2.5 overflow-hidden rounded-xl border border-black/10 dark:border-white/15 bg-black/5 dark:bg-white/5 shadow-2xs">
                            <div className="relative aspect-video max-h-44 w-full overflow-hidden bg-black/10">
                              <img
                                src={msg.marketplaceItem.imageUrl}
                                alt={msg.marketplaceItem.title}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-xs">
                                Marketplace Item
                              </div>
                            </div>
                            <div className="p-2.5 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <h5 className="font-bold text-xs truncate">
                                  {msg.marketplaceItem.title}
                                </h5>
                                <span
                                  className={`text-xs font-black shrink-0 ${
                                    isMe ? 'text-white' : 'text-blue-600 dark:text-blue-400'
                                  }`}
                                >
                                  {currencySymbol}
                                  {msg.marketplaceItem.price.toLocaleString()}
                                </span>
                              </div>
                              {msg.marketplaceItem.location && (
                                <div className="flex items-center gap-1 text-[11px] opacity-80 truncate">
                                  <MapPin size={11} className="shrink-0" />
                                  <span className="truncate">{msg.marketplaceItem.location}</span>
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveTab('marketplace')}
                                className={`mt-1.5 w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                  isMe
                                    ? 'bg-white/20 hover:bg-white/30 text-white'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                                }`}
                              >
                                <ShoppingBag size={12} />
                                View in Marketplace
                              </button>
                            </div>
                          </div>
                        )}

                        {msg.sharedPost && (
                          <div className="mb-2 overflow-hidden rounded-xl border border-black/10 dark:border-white/15 bg-black/5 dark:bg-white/5">
                            {msg.sharedPost.image && (
                              <img
                                src={msg.sharedPost.image}
                                alt=""
                                className="w-full max-h-36 object-cover"
                              />
                            )}
                            <div className="p-2.5 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <Avatar
                                  src={msg.sharedPost.author.avatar}
                                  alt={msg.sharedPost.author.name}
                                  className="w-5 h-5 rounded-full"
                                  iconSize={10}
                                />
                                <span className="text-[11px] font-bold truncate">
                                  {msg.sharedPost.author.name}
                                </span>
                              </div>
                              {msg.sharedPost.content && (
                                <p className="text-xs opacity-90 line-clamp-3 whitespace-pre-wrap">
                                  {msg.sharedPost.content}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveTab('home')}
                                className={`mt-1 w-full py-1 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                                  isMe
                                    ? 'bg-white/20 hover:bg-white/30 text-white'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                                }`}
                              >
                                <ExternalLink size={11} />
                                View Post
                              </button>
                            </div>
                          </div>
                        )}

                        {msg.image && (
                          <button
                            type="button"
                            onClick={() => setLightboxImage(msg.image || null)}
                            className={`block group relative overflow-hidden rounded-xl cursor-zoom-in ${
                              msg.text || msg.audio ? 'mb-2' : 'border border-gray-200 dark:border-gray-700 shadow-sm'
                            }`}
                          >
                            <img
                              src={msg.image}
                              alt="Shared photo"
                              className="max-h-64 max-w-full object-cover rounded-xl group-hover:brightness-95 transition-all"
                            />
                          </button>
                        )}

                        {msg.video && (
                          <div className={msg.text || msg.audio ? 'mb-2' : ''}>
                            <div className="relative overflow-hidden rounded-xl bg-black border border-gray-200/80 dark:border-gray-700 shadow-sm max-w-[260px] sm:max-w-[300px]">
                              <video
                                src={msg.video.url}
                                controls
                                playsInline
                                preload="metadata"
                                className="w-full max-h-[340px] object-contain bg-black"
                              />
                              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-gray-900/90 text-[10px] text-gray-200">
                                <span className="truncate flex items-center gap-1">
                                  <Film size={11} className="shrink-0 text-indigo-300" />
                                  {msg.video.duration ? formatAudioDuration(msg.video.duration) : 'Video'}
                                  {msg.video.size ? ` • ${formatFileSize(msg.video.size)}` : ''}
                                </span>
                                <a
                                  href={msg.video.url}
                                  download={msg.video.name || 'video.mp4'}
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1 rounded hover:bg-white/15 text-white shrink-0"
                                  title="Download video"
                                >
                                  <Download size={12} />
                                </a>
                              </div>
                            </div>
                          </div>
                        )}

                        {msg.audio && (
                          <div className={msg.text ? 'mb-2' : ''}>
                            <ChatAudioPlayer audio={msg.audio} isMe={isMe} />
                          </div>
                        )}

                        {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}

                        <div
                          className={`text-[10px] mt-1 flex items-center gap-1 justify-end ${
                            isMediaOnly
                              ? 'text-gray-400 pr-1'
                              : isMe
                              ? 'text-blue-200'
                              : 'text-gray-400'
                          }`}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {isMe && <CheckCheck size={12} />}
                        </div>
                      </div>

                      {/* Message Action Controls: React & 3-Dot Menu */}
                      <div
                        data-msg-popover-root="true"
                        className={`relative flex items-center gap-0.5 shrink-0 transition-opacity ${
                          isMenuOpen || isReactionOpen
                            ? 'opacity-100'
                            : 'opacity-70 sm:opacity-50 group-hover/msg:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuMsgId(null);
                            setOpenReactionMsgId((prev) => (prev === msg.id ? null : msg.id));
                          }}
                          className={`p-1.5 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer ${
                            myReaction
                              ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30'
                              : 'text-gray-500 dark:text-gray-400'
                          }`}
                          title="React to message"
                        >
                          <Smile size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setOpenReactionMsgId(null);
                            setOpenMenuMsgId((prev) => (prev === msg.id ? null : msg.id));
                          }}
                          className="p-1.5 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-white transition-colors cursor-pointer"
                          title="More options"
                        >
                          <MoreVertical size={15} />
                        </button>

                        {/* Floating Emoji Reaction Picker */}
                        {isReactionOpen && (
                          <div
                            className={`absolute ${isTopMsg ? 'top-8' : 'bottom-9'} z-40 flex items-center gap-1 px-2 py-1.5 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl ${
                              isMe ? 'right-0' : 'left-0'
                            }`}
                          >
                            {REACTIONS.map((reaction) => {
                              const isSelected = myReaction === reaction.type;
                              return (
                                <button
                                  key={reaction.type}
                                  type="button"
                                  onClick={() => {
                                    reactToMessage(msg.id, reaction.type);
                                    setOpenReactionMsgId(null);
                                  }}
                                  title={reaction.label}
                                  className={`w-8 h-8 rounded-full flex items-center justify-center text-lg hover:scale-125 transition-transform cursor-pointer ${
                                    isSelected ? 'bg-blue-100 dark:bg-blue-900/50 ring-2 ring-blue-500 scale-110' : ''
                                  }`}
                                >
                                  {reaction.emoji}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* 3-Dot Message Dropdown Menu */}
                        {isMenuOpen && (
                          <div
                            className={`absolute ${isTopMsg ? 'top-8' : 'bottom-9'} z-40 w-44 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl p-1.5 space-y-0.5 ${
                              isMe ? 'right-0' : 'left-0'
                            }`}
                          >
                            {/* Quick Reaction Row inside 3-dot menu */}
                            <div className="flex items-center justify-between px-1.5 py-1 border-b border-gray-100 dark:border-gray-800 mb-1">
                              {REACTIONS.map((reaction) => {
                                const isSelected = myReaction === reaction.type;
                                return (
                                  <button
                                    key={reaction.type}
                                    type="button"
                                    onClick={() => {
                                      reactToMessage(msg.id, reaction.type);
                                      setOpenMenuMsgId(null);
                                    }}
                                    title={reaction.label}
                                    className={`w-6 h-6 rounded-full flex items-center justify-center text-sm hover:scale-125 transition-transform cursor-pointer ${
                                      isSelected ? 'bg-blue-100 dark:bg-blue-900/50 ring-1 ring-blue-500' : ''
                                    }`}
                                  >
                                    {reaction.emoji}
                                  </button>
                                );
                              })}
                            </div>

                            {msg.text?.trim() && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (navigator.clipboard?.writeText) {
                                    void navigator.clipboard.writeText(msg.text).catch(() => {});
                                  }
                                  setCopiedMsgId(msg.id);
                                  window.setTimeout(() => {
                                    setCopiedMsgId((cur) => (cur === msg.id ? null : cur));
                                  }, 1500);
                                  setOpenMenuMsgId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                              >
                                {copiedMsgId === msg.id ? (
                                  <Check size={14} className="text-emerald-500" />
                                ) : (
                                  <Copy size={14} className="text-gray-500" />
                                )}
                                <span>{copiedMsgId === msg.id ? 'Copied!' : 'Copy message'}</span>
                              </button>
                            )}

                            {isMe && (
                              <button
                                type="button"
                                onClick={() => {
                                  unsendMessage(msg.id);
                                  setOpenMenuMsgId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <RotateCcw size={14} />
                                <span>Unsend</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Reaction Badges Below Bubble */}
                    {groupedList.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (myReaction) {
                            reactToMessage(msg.id, myReaction);
                          } else {
                            setOpenReactionMsgId((prev) => (prev === msg.id ? null : msg.id));
                          }
                        }}
                        title={reactorNames}
                        className={`-mt-1.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs shadow-sm border transition-transform hover:scale-105 cursor-pointer ${
                          myReaction
                            ? 'bg-blue-50 dark:bg-blue-950/80 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                            : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                        }`}
                      >
                        <span className="flex items-center -space-x-0.5">
                          {groupedList.slice(0, 3).map(([type]) => (
                            <span key={type} className="text-xs leading-none">
                              {getReactionOption(type).emoji}
                            </span>
                          ))}
                        </span>
                        {reactionEntries.length > 1 && (
                          <span className="text-[10px] font-bold pl-0.5">
                            {reactionEntries.length}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Upload / Mic Error Banner */}
          {uploadError && (
            <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs flex items-center justify-between gap-2">
              <span>{uploadError}</span>
              <button type="button" onClick={() => setUploadError('')} className="hover:opacity-70 cursor-pointer shrink-0">
                <X size={14} />
              </button>
            </div>
          )}

          {/* Attached Media Preview Strip (Photo, Music, or Recorded Voice) */}
          {(hasAttachment || isUploadingMedia) && (
            <div className="px-4 py-2.5 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex items-center gap-3">
              {isUploadingMedia ? (
                <>
                  <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center border border-gray-200 dark:border-gray-700 shrink-0">
                    <Loader2 size={20} className="text-blue-600 animate-spin" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">{uploadingLabel}</p>
                    {uploadProgress !== null ? (
                      <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all duration-150"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-gray-400">Please wait a moment</p>
                    )}
                  </div>
                </>
              ) : videoAttachment ? (
                <>
                  <div className="relative shrink-0">
                    <video
                      src={videoAttachment.url}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-16 h-16 rounded-xl object-cover bg-black border border-gray-200 dark:border-gray-700 shadow-xs"
                    />
                    <button
                      type="button"
                      onClick={clearAttachment}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gray-900 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors cursor-pointer"
                      title="Remove video"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate flex items-center gap-1">
                      <Film size={12} className="text-indigo-500 shrink-0" />
                      {videoAttachment.name || 'Video ready to send'}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      {videoAttachment.duration ? formatAudioDuration(videoAttachment.duration) : 'Video'}
                      {videoAttachment.size ? ` • ${formatFileSize(videoAttachment.size)}` : ''} • Add a caption or press Send
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline px-2 py-1 cursor-pointer"
                  >
                    Change
                  </button>
                </>
              ) : audioAttachment ? (
                <>
                  <div className="flex-1 min-w-0 bg-gray-100 dark:bg-gray-800 rounded-xl px-3 py-2 border border-gray-200 dark:border-gray-700">
                    <ChatAudioPlayer audio={audioAttachment} compact />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {audioAttachment.type === 'music' ? (
                      <button
                        type="button"
                        onClick={() => audioInputRef.current?.click()}
                        className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline px-2 py-1 cursor-pointer"
                      >
                        Change
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void startVoiceRecording()}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1 cursor-pointer"
                      >
                        Re-record
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={clearAttachment}
                      className="p-1.5 rounded-full text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                      title="Remove audio"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="relative shrink-0 group">
                    <img
                      src={imagePreview}
                      alt="Attachment preview"
                      className="w-16 h-16 rounded-xl object-cover border border-gray-200 dark:border-gray-700 shadow-xs"
                    />
                    <button
                      type="button"
                      onClick={clearAttachment}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gray-900 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors cursor-pointer"
                      title="Remove photo"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">
                      {imageFileName || 'Photo ready to send'}
                    </p>
                    <p className="text-[11px] text-gray-400">Add a caption or press Send</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline px-2 py-1 cursor-pointer"
                  >
                    Change
                  </button>
                </>
              )}
            </div>
          )}

          {/* Message Input Bar OR Live Voice Recording Bar */}
          {isRecording ? (
            <div className="p-3.5 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => stopRecording('cancel')}
                className="p-2.5 rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                title="Cancel recording"
              >
                <Trash2 size={19} />
              </button>

              <div className="flex-1 flex items-center gap-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 px-4 py-2 rounded-full">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
                <span className="text-xs font-bold text-red-600 dark:text-red-400 tabular-nums shrink-0">
                  {formatAudioDuration(recordingSeconds)}
                </span>
                <div className="flex-1 flex items-center gap-[3px] h-5 overflow-hidden">
                  {audioLevels.map((lvl, idx) => (
                    <span
                      key={idx}
                      className="flex-1 bg-red-500/80 dark:bg-red-400/80 rounded-full transition-all duration-75"
                      style={{ height: `${lvl}%` }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => stopRecording('preview')}
                className="p-2.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                title="Stop and preview"
              >
                <Square size={15} className="fill-current" />
              </button>

              <button
                type="button"
                onClick={() => stopRecording('send')}
                className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all cursor-pointer"
                title="Send voice message"
              >
                <Send size={18} />
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSend}
              className="p-2 sm:p-3.5 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex items-center gap-1 sm:gap-2 shrink-0"
            >
              {/* Files Attachment Menu (Photo, Music/Audio, Voice Chat) */}
              <div className="relative" ref={filesMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsFilesMenuOpen(prev => !prev)}
                  disabled={isUploadingMedia}
                  className={`p-2 rounded-full transition-all cursor-pointer disabled:opacity-50 ${
                    isFilesMenuOpen
                      ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                  title="Attach Files (Photo, Music, Voice)"
                >
                  <Paperclip size={20} />
                </button>

                {isFilesMenuOpen && (
                  <div className="absolute bottom-12 left-0 w-56 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-xl p-1.5 z-40">
                    <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Send from Files
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFilesMenuOpen(false);
                        photoInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-gray-800 dark:text-gray-100 hover:bg-blue-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <ImageIcon size={16} />
                      </span>
                      <div>
                        <p>Photo</p>
                        <p className="text-[10px] font-normal text-gray-400">JPG, PNG, GIF, WebP</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsFilesMenuOpen(false);
                        videoInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-gray-800 dark:text-gray-100 hover:bg-indigo-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                        <Film size={16} />
                      </span>
                      <div>
                        <p>Video</p>
                        <p className="text-[10px] font-normal text-gray-400">MP4, MOV, WebM (up to 150 MB)</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsFilesMenuOpen(false);
                        audioInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-gray-800 dark:text-gray-100 hover:bg-violet-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                        <Music size={16} />
                      </span>
                      <div>
                        <p>Music / Audio</p>
                        <p className="text-[10px] font-normal text-gray-400">MP3, WAV, M4A, OGG</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void startVoiceRecording()}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-gray-800 dark:text-gray-100 hover:bg-rose-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <Mic size={16} />
                      </span>
                      <div>
                        <p>Voice Message</p>
                        <p className="text-[10px] font-normal text-gray-400">Record with microphone</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={isUploadingMedia}
                className="hidden min-[420px]:flex p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-800 rounded-full transition-all cursor-pointer disabled:opacity-50 shrink-0"
                title="Send a photo from your device"
              >
                <ImageIcon size={20} />
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={isUploadingMedia}
                className="hidden sm:flex p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-gray-800 rounded-full transition-all cursor-pointer disabled:opacity-50 shrink-0"
                title="Send a video from your device"
              >
                <Film size={20} />
              </button>

              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                disabled={isUploadingMedia}
                className="hidden sm:flex p-2 text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-gray-800 rounded-full transition-all cursor-pointer disabled:opacity-50"
                title="Send music or audio file"
              >
                <Music size={20} />
              </button>

              <input
                type="text"
                placeholder={
                  videoAttachment || audioAttachment || imagePreview
                    ? 'Add a caption...'
                    : 'Message... (photo, video, or voice)'
                }
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onPaste={handlePaste}
                className="flex-1 bg-gray-100 dark:bg-gray-800 px-4 py-2.5 rounded-full text-sm text-gray-900 dark:text-white placeholder-gray-400 border-none outline-none focus:ring-2 focus:ring-blue-500/40 transition-all min-w-0"
              />

              {messageText.trim() || hasAttachment ? (
                <button
                  type="submit"
                  disabled={isUploadingMedia}
                  className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  title="Send message"
                >
                  <Send size={18} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  disabled={isUploadingMedia}
                  className="p-2.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  title="Record voice message"
                >
                  <Mic size={18} />
                </button>
              )}
            </form>
          )}
        </div>
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center text-gray-400">
          Select a conversation to start chatting.
        </div>
      )}

      {/* Right Conversation Info Drawer (full-screen sheet on mobile, docked sidebar on desktop) */}
      {showInfoDrawer && activeConv && otherParticipantInfo && (
        <aside className="fixed inset-0 z-50 w-full md:static md:w-80 md:z-auto border-l border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 h-full overflow-y-auto shrink-0 flex flex-col pb-[env(safe-area-inset-bottom)] md:pb-0">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
            <h4 className="font-bold text-sm text-gray-900 dark:text-white">Conversation Info</h4>
            <button
              type="button"
              onClick={() => setShowInfoDrawer(false)}
              className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 cursor-pointer"
              title="Close info"
            >
              <X size={16} />
            </button>
          </div>

          <div className="p-5 flex flex-col items-center text-center border-b border-gray-100 dark:border-gray-800">
            <div className="relative">
              <Avatar
                src={otherParticipantInfo.avatar}
                alt={otherParticipantInfo.name}
                className="w-20 h-20 rounded-full border-2 border-gray-200 dark:border-gray-700 shadow-sm"
                iconSize={34}
              />
              {otherParticipantInfo.isOnline && (
                <span className="absolute bottom-1 right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-gray-900" />
              )}
            </div>
            <h5 className="font-bold text-base text-gray-900 dark:text-white mt-3">
              {otherParticipantInfo.name}
            </h5>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {otherParticipantUser?.username ? `@${otherParticipantUser.username}` : 'FRIENDS CHAT User'}
            </p>
            {otherParticipantUser?.bio && (
              <p className="text-xs text-gray-600 dark:text-gray-300 mt-2 line-clamp-2">
                {otherParticipantUser.bio}
              </p>
            )}
            {otherParticipantUser?.location && (
              <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
                <MapPin size={11} />
                {otherParticipantUser.location}
              </p>
            )}

            {/* Quick Action Icons */}
            <div className="flex items-center justify-center gap-5 mt-4">
              {otherParticipantUser && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProfileUser(otherParticipantUser);
                    setActiveTab('profile');
                  }}
                  className="flex flex-col items-center gap-1 group cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-gray-100 dark:bg-gray-800 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 flex items-center justify-center text-gray-700 dark:text-gray-200 transition-colors">
                    <UserIcon size={16} />
                  </span>
                  <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Profile</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleStartCall('audio')}
                className="flex flex-col items-center gap-1 group cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-900/30 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 transition-colors">
                  <Phone size={16} />
                </span>
                <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Audio</span>
              </button>

              <button
                type="button"
                onClick={() => handleStartCall('video')}
                className="flex flex-col items-center gap-1 group cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-900/30 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 transition-colors">
                  <Video size={16} />
                </span>
                <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Video</span>
              </button>
            </div>
          </div>

          <div className="p-4 space-y-5 flex-1">
            {/* Search in Conversation */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-700 dark:text-gray-300">Search in Conversation</p>
              <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-xl">
                <Search size={14} className="text-gray-400 shrink-0" />
                <input
                  type="text"
                  value={infoSearchQuery}
                  onChange={(e) => setInfoSearchQuery(e.target.value)}
                  placeholder="Find messages..."
                  className="bg-transparent text-xs w-full text-gray-900 dark:text-white outline-none placeholder-gray-400"
                />
                {infoSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setInfoSearchQuery('')}
                    className="text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              {infoSearchQuery.trim() && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                  {matchingInfoMessages.length === 0 ? (
                    <p className="text-[11px] text-gray-400">No matching messages found.</p>
                  ) : (
                    matchingInfoMessages.map((m) => (
                      <div
                        key={m.id}
                        className="p-2 rounded-xl bg-gray-50 dark:bg-gray-800/70 text-[11px] text-gray-700 dark:text-gray-200 border border-gray-100 dark:border-gray-800"
                      >
                        <div className="flex items-center justify-between text-[10px] text-gray-400 mb-0.5">
                          <span className="font-semibold">
                            {m.senderId === currentUser.id ? 'You' : otherParticipantInfo.name}
                          </span>
                          <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="line-clamp-2">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Shared Photos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-gray-700 dark:text-gray-300">Shared Photos</p>
                <span className="text-[11px] text-gray-400">{sharedPhotos.length}</span>
              </div>
              {sharedPhotos.length === 0 ? (
                <p className="text-[11px] text-gray-400">No photos shared in this chat yet.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {sharedPhotos.slice(-9).reverse().map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLightboxImage(m.image || null)}
                      className="aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 hover:opacity-90 transition-opacity cursor-zoom-in"
                    >
                      <img src={m.image} alt="Shared" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Shared Videos */}
            {sharedVideos.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-700 dark:text-gray-300">Shared Videos</p>
                  <span className="text-[11px] text-gray-400">{sharedVideos.length}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {sharedVideos.slice(-6).reverse().map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg overflow-hidden bg-black border border-gray-200 dark:border-gray-700"
                    >
                      <video
                        src={m.video?.url}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full aspect-video object-cover bg-black"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Shared Voice & Music */}
            {sharedAudios.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-700 dark:text-gray-300">Shared Audio & Music</p>
                  <span className="text-[11px] text-gray-400">{sharedAudios.length}</span>
                </div>
                <div className="space-y-1.5">
                  {sharedAudios.slice(-4).reverse().map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-2 p-2 rounded-xl bg-gray-50 dark:bg-gray-800/70 text-xs"
                    >
                      <Music size={14} className="text-violet-500 shrink-0" />
                      <span className="truncate text-gray-700 dark:text-gray-200 font-medium">
                        {m.audio?.name || 'Voice message'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Privacy Controls */}
            <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={handleToggleBlockPeer}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isPeerBlocked
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100'
                    : 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100'
                }`}
              >
                {isPeerBlocked ? <ShieldCheck size={15} /> : <ShieldBan size={15} />}
                <span>{isPeerBlocked ? `Unblock ${otherParticipantInfo.name}` : `Block ${otherParticipantInfo.name}`}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Full-Screen Image Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <a
              href={lightboxImage}
              download="friends-chat-photo.jpg"
              onClick={(e) => e.stopPropagation()}
              className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
              title="Download photo"
            >
              <Download size={20} />
            </a>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              title="Close"
            >
              <X size={20} />
            </button>
          </div>
          <img
            src={lightboxImage}
            alt="Full size preview"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
