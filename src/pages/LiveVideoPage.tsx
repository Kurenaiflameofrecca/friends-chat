import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Radio,
  Monitor,
  FlipHorizontal,
  Settings,
  Send,
  Users,
  Square,
  Globe,
  Lock,
  Sparkles,
  Clock,
  Play,
  ArrowLeft,
  AlertCircle,
  ExternalLink,
  Copy,
  RefreshCw,
  Eye,
  Download,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { RTC_CONFIG, RTCSignalBase, rtcSignaling } from '../utils/rtcSignaling';
import { ReactionType } from '../types';
import { ReactionIcon } from '../components/ReactionIcons';
import { Avatar } from '../components/Avatar';
import { LiveCameraFilter, getUserSettings } from '../utils/settingsStore';
import { saveAndUploadMediaBlob, getMediaObjectUrl } from '../utils/mediaStore';
import {
  LiveReactionEvent,
  LiveStreamSession,
  addLiveComment,
  addLiveReaction,
  applyCloudLiveStreams,
  canManageLiveStream,
  canViewLiveStream,
  createLiveStream,
  endLiveStream,
  formatLiveDuration,
  formatViewsCount,
  getFilterCss,
  getLiveStreams,
  incrementLiveViews,
} from '../utils/liveStore';

const FILTERS: { id: LiveCameraFilter; label: string }[] = [
  { id: 'none', label: 'Normal' },
  { id: 'warm', label: 'Warm' },
  { id: 'vivid', label: 'Vivid' },
  { id: 'bw', label: 'B&W' },
  { id: 'vintage', label: 'Vintage' },
];

const QUICK_REACTIONS: ReactionType[] = ['love', 'like', 'haha', 'wow', 'sad', 'angry'];

interface FloatingBurst {
  key: string;
  type: ReactionType;
  leftPct: number;
}

export function LiveVideoPage() {
  const {
    currentUser,
    users,
    createPost,
    upsertLivePost,
    removeLiveBroadcast,
    setActiveTab,
    watchLiveStreamId,
    setWatchLiveStreamId,
    notifyUsersWentLive,
  } = useAuth();
  const prefs = getUserSettings(currentUser.id);

  // Saved streams state (synced across tabs)
  const [streams, setStreams] = useState<LiveStreamSession[]>(() => getLiveStreams());
  const [viewingStreamId, setViewingStreamId] = useState<string | null>(null);

  // Broadcast studio state
  const [title, setTitle] = useState(`${currentUser.name.split(' ')[0]}'s Live Stream`);
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<'public' | 'friends' | 'only_me'>(prefs.liveDefaultAudience);
  const [filter, setFilter] = useState<LiveCameraFilter>(prefs.liveDefaultFilter);
  const [mirror, setMirror] = useState<boolean>(prefs.liveMirrorCamera);
  const [autoSavePost, setAutoSavePost] = useState<boolean>(prefs.liveAutoSavePost);
  const [sourceType, setSourceType] = useState<'camera' | 'screen' | 'audio'>('camera');
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(!prefs.liveStartMuted);
  const [mediaError, setMicOrCamError] = useState('');
  const [isScreenBlockedByPolicy, setIsScreenBlockedByPolicy] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Live status
  const [activeHostStreamId, setActiveHostStreamId] = useState<string | null>(null);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [floatingBursts, setFloatingBursts] = useState<FloatingBurst[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isSavingReplay, setIsSavingReplay] = useState(false);
  const [replayObjectUrl, setReplayObjectUrl] = useState('');
  const [replayLoading, setReplayLoading] = useState(false);
  const [sharedReplayFeedId, setSharedReplayFeedId] = useState<string | null>(null);
  const [remoteLiveStream, setRemoteLiveStream] = useState<MediaStream | null>(null);
  const [liveAudioBlocked, setLiveAudioBlocked] = useState(false);
  const [liveConnState, setLiveConnState] = useState<'connecting' | 'connected' | 'reconnecting' | 'fallback'>('connecting');
  const [liveRetryNonce, setLiveRetryNonce] = useState(0);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [fallbackFrameUrl, setFallbackFrameUrl] = useState('');
  const [hostHasNoMedia, setHostHasNoMedia] = useState(false);
  const [confirmDeleteLiveId, setConfirmDeleteLiveId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const viewerVideoRef = useRef<HTMLVideoElement>(null);
  const viewerAudioRef = useRef<HTMLAudioElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordedMimeRef = useRef<string>('video/webm');
  const timerRef = useRef<number | null>(null);
  const liveStartRef = useRef<number>(0);
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const chatEndRef = useRef<HTMLDivElement>(null);

  const activeHostStreamIdRef = useRef<string | null>(null);
  const viewingStreamIdRef = useRef<string | null>(null);
  const lastOfferAtRef = useRef<number>(0);
  const fallbackBlobUrlRef = useRef<string>('');
  const frameUploadingRef = useRef<boolean>(false);
  const autoSavePostRef = useRef<boolean>(autoSavePost);
  const compositeTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const audioSourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const compositeStateRef = useRef({
    filter,
    mirror,
    cameraEnabled,
    sourceType,
    micEnabled,
    title,
    hostName: currentUser.name,
  });
  const hostAvatarImgRef = useRef<HTMLImageElement | null>(null);

  const hostPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const hostPendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);
  const viewerPendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  useEffect(() => {
    activeHostStreamIdRef.current = activeHostStreamId;
  }, [activeHostStreamId]);

  useEffect(() => {
    viewingStreamIdRef.current = viewingStreamId;
  }, [viewingStreamId]);

  // Keep fast HTTP fallback signaling active whenever hosting or watching a live stream
  useEffect(() => {
    const active = Boolean(activeHostStreamId || viewingStreamId);
    rtcSignaling.setActiveLiveMode(active);
    return () => {
      rtcSignaling.setActiveLiveMode(false);
    };
  }, [activeHostStreamId, viewingStreamId]);

  // Immediately pull latest live streams from server when opening Live Video page
  const syncLiveFromServer = useCallback(async () => {
    try {
      const res = await fetch(`/api/cloud/data?_=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        liveStreams?: LiveStreamSession[];
        deletedItemIds?: string[];
      };
      if (Array.isArray(data?.liveStreams)) {
        applyCloudLiveStreams(data.liveStreams, data.deletedItemIds);
        const latest = getLiveStreams();
        setStreams(latest);
        const deletedSet = new Set(Array.isArray(data.deletedItemIds) ? data.deletedItemIds : []);
        const currentViewing = viewingStreamIdRef.current;
        if (currentViewing && deletedSet.has(currentViewing)) {
          setViewingStreamId(null);
          viewingStreamIdRef.current = null;
        }
      }
    } catch {
      // Ignore transient network error
    }
  }, []);

  useEffect(() => {
    void syncLiveFromServer();
  }, [syncLiveFromServer]);

  useEffect(() => {
    autoSavePostRef.current = autoSavePost;
  }, [autoSavePost]);

  useEffect(() => {
    compositeStateRef.current = {
      filter,
      mirror,
      cameraEnabled,
      sourceType,
      micEnabled,
      title,
      hostName: currentUser.name,
    };
  }, [filter, mirror, cameraEnabled, sourceType, micEnabled, title, currentUser.name]);

  useEffect(() => {
    if (!currentUser.avatar) {
      hostAvatarImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      hostAvatarImgRef.current = img;
    };
    img.onerror = () => {
      hostAvatarImgRef.current = null;
    };
    img.src = currentUser.avatar;
  }, [currentUser.avatar]);

  const closeAllHostPeers = useCallback(() => {
    for (const pc of hostPeersRef.current.values()) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.oniceconnectionstatechange = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore close error
      }
    }
    hostPeersRef.current.clear();
    hostPendingIceRef.current.clear();
  }, []);

  const closeViewerPeer = useCallback(() => {
    if (viewerPcRef.current) {
      const pc = viewerPcRef.current;
      viewerPcRef.current = null;
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.oniceconnectionstatechange = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore close error
      }
    }
    viewerPendingIceRef.current = [];
    setRemoteLiveStream(null);
    setLiveAudioBlocked(false);
  }, []);

  const stopMediaTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const connectStreamToAudioMixer = useCallback((mediaStream: MediaStream | null) => {
    const ctx = audioCtxRef.current;
    const dest = audioDestRef.current;
    if (!ctx || !dest) return;
    if (audioSourceNodeRef.current) {
      try {
        audioSourceNodeRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      audioSourceNodeRef.current = null;
    }
    if (mediaStream && mediaStream.getAudioTracks().length > 0) {
      try {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(mediaStream);
        source.connect(dest);
        audioSourceNodeRef.current = source;
      } catch {
        // Ignore mixer connect error
      }
    }
  }, []);

  const attachStreamToVideo = useCallback(
    (mediaStream: MediaStream) => {
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        void videoRef.current.play().catch(() => {});
      }
      connectStreamToAudioMixer(mediaStream);
      // Propagate updated camera/screen video & audio tracks to any watching viewers (and renegotiate if new track kind added)
      const currentHostStreamId = activeHostStreamIdRef.current;
      for (const [viewerId, pc] of hostPeersRef.current.entries()) {
        if (pc.signalingState === 'closed') continue;
        const senders = pc.getSenders();
        let needsRenegotiate = false;
        mediaStream.getTracks().forEach((track) => {
          const matchingSender = senders.find((s) => s.track?.kind === track.kind);
          if (matchingSender) {
            void matchingSender.replaceTrack(track).catch(() => {});
          } else {
            try {
              pc.addTrack(track, mediaStream);
              needsRenegotiate = true;
            } catch {
              // Ignore
            }
          }
        });
        if (needsRenegotiate && currentHostStreamId) {
          void (async () => {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              const sdp = pc.localDescription
                ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
                : offer;
              rtcSignaling.send({
                type: 'live-offer',
                signalId: `loff_${currentHostStreamId}_${viewerId}_${Date.now()}`,
                streamId: currentHostStreamId,
                fromUserId: currentUser.id,
                toUserId: viewerId,
                sdp,
                sentAt: Date.now(),
              });
            } catch {
              // Ignore renegotiate failure
            }
          })();
        }
      }
    },
    [connectStreamToAudioMixer, currentUser.id]
  );

  const [isRetryingCamera, setIsRetryingCamera] = useState(false);

  const startCameraPreview = useCallback(async () => {
    setMicOrCamError('');
    setIsScreenBlockedByPolicy(false);
    setIsRetryingCamera(true);

    if (!window.isSecureContext) {
      setSourceType('audio');
      setCameraEnabled(false);
      setMicOrCamError('Camera/Mic access requires HTTPS (secure connection).');
      setIsRetryingCamera(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setSourceType('audio');
      setCameraEnabled(false);
      setMicOrCamError('Camera is not supported in this browser. Try opening in Chrome, Edge, or Safari.');
      setIsRetryingCamera(false);
      return;
    }

    const constraintsMap = {
      '480p': { width: { ideal: 854 }, height: { ideal: 480 } },
      '720p': { width: { ideal: 1280 }, height: { ideal: 720 } },
      '1080p': { width: { ideal: 1920 }, height: { ideal: 1080 } },
    };
    const videoConstraint = constraintsMap[prefs.liveVideoQuality] || constraintsMap['720p'];

    const attempts: { constraints: MediaStreamConstraints; label: 'both' | 'video-only' | 'audio-only' }[] = [
      { constraints: { video: videoConstraint, audio: true }, label: 'both' },
      { constraints: { video: { facingMode: 'user' }, audio: true }, label: 'both' },
      { constraints: { video: true, audio: false }, label: 'video-only' },
      { constraints: { video: false, audio: true }, label: 'audio-only' },
    ];

    let acquired: MediaStream | null = null;
    let mode: 'both' | 'video-only' | 'audio-only' = 'both';
    let lastError: unknown = null;

    for (const attempt of attempts) {
      try {
        acquired = await navigator.mediaDevices.getUserMedia(attempt.constraints);
        mode = attempt.label;
        break;
      } catch (err) {
        lastError = err;
        const domErr = err as DOMException;
        const msg = (domErr?.message || '').toLowerCase();
        // If browser/iframe policy blocks camera & mic globally, no need to spam retries
        if (
          msg.includes('permissions policy') ||
          msg.includes('disallowed') ||
          domErr?.name === 'SecurityError'
        ) {
          break;
        }
      }
    }

    if (acquired) {
      stopMediaTracks();
      acquired.getVideoTracks().forEach((t) => (t.enabled = true));
      acquired.getAudioTracks().forEach((t) => (t.enabled = micEnabled));

      if (mode === 'audio-only') {
        setSourceType('audio');
        setCameraEnabled(false);
        setMicOrCamError('Microphone is active, but no camera was available. Click Retry Camera to try turning on your video.');
      } else {
        setSourceType('camera');
        setCameraEnabled(true);
        if (mode === 'video-only') {
          setMicOrCamError('Camera preview is ON (video only). Microphone was unavailable or denied.');
        }
      }

      attachStreamToVideo(acquired);
      setIsRetryingCamera(false);
      return;
    }

    // All attempts failed
    const err = lastError as DOMException | null;
    const name = err?.name || '';
    const msg = (err?.message || '').toLowerCase();
    const blockedByPolicy =
      msg.includes('permissions policy') ||
      msg.includes('disallowed') ||
      name === 'SecurityError';

    setSourceType('audio');
    setCameraEnabled(false);

    if (blockedByPolicy) {
      setIsScreenBlockedByPolicy(true);
      setMicOrCamError(
        'Camera/Mic access is blocked inside this embedded preview window. Click Open in New Tab so you can see yourself live and use your camera & mic.'
      );
    } else if (name === 'NotAllowedError') {
      setIsScreenBlockedByPolicy(true);
      setMicOrCamError(
        'Camera/Mic permission was denied. Allow Camera & Microphone in your browser address bar, then click Retry Camera — or open in a new tab.'
      );
    } else if (name === 'NotFoundError') {
      setMicOrCamError('No camera or microphone was detected on this device. Connect a webcam or use Share Screen.');
    } else if (name === 'NotReadableError') {
      setMicOrCamError('Your camera is currently used by another app (like Zoom/Meet/OBS). Close it and click Retry Camera.');
    } else {
      setMicOrCamError(
        'Camera/Mic access unavailable or denied. Click Retry Camera to request permission again, or open the app in a new tab.'
      );
    }
    setIsRetryingCamera(false);
  }, [attachStreamToVideo, stopMediaTracks, prefs.liveVideoQuality, micEnabled]);

  const handleToggleCamera = () => {
    const hasLiveVideoTrack = Boolean(
      streamRef.current?.getVideoTracks().some((t) => t.readyState === 'live')
    );
    if (sourceType === 'audio' || !hasLiveVideoTrack) {
      void startCameraPreview();
      return;
    }
    setCameraEnabled((v) => !v);
  };

  const startScreenShare = async () => {
    setMicOrCamError('');
    setIsScreenBlockedByPolicy(false);

    if (!window.isSecureContext) {
      setMicOrCamError('Screen sharing requires HTTPS (secure connection).');
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMicOrCamError(
        'Screen sharing is not supported in this browser or device (some mobile browsers do not allow it). You can use Camera or Studio Audio mode instead.'
      );
      return;
    }

    let screen: MediaStream | null = null;
    try {
      try {
        screen = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
      } catch (firstErr) {
        const err = firstErr as DOMException;
        const msg = (err?.message || '').toLowerCase();
        // If browser/device rejected audio option, retry video-only
        if (err?.name === 'TypeError' || err?.name === 'NotSupportedError' || msg.includes('audio')) {
          screen = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false,
          });
        } else {
          throw firstErr;
        }
      }

      // Only stop the old camera/audio stream AFTER screen share succeeds
      stopMediaTracks();
      setSourceType('screen');
      setCameraEnabled(true);
      attachStreamToVideo(screen);

      screen.getVideoTracks()[0]?.addEventListener('ended', () => {
        setSourceType('audio');
        setCameraEnabled(false);
      });
    } catch (error) {
      const err = error as DOMException;
      const name = err?.name || '';
      const msg = (err?.message || '').toLowerCase();

      const blockedByIframePolicy =
        msg.includes('permissions policy') ||
        msg.includes('display-capture') ||
        msg.includes('disallowed') ||
        name === 'SecurityError';

      if (blockedByIframePolicy) {
        setIsScreenBlockedByPolicy(true);
        setMicOrCamError(
          'Screen sharing is blocked inside this embedded preview window by browser security settings. Open this app in its own browser tab to share your screen.'
        );
      } else if (name === 'NotAllowedError') {
        setMicOrCamError(
          'Screen share was cancelled or blocked by browser permissions. Your current preview is unchanged — click Share Screen again to pick a tab, window, or screen.'
        );
      } else if (name === 'NotFoundError') {
        setMicOrCamError('No shareable screen or window was found on this device.');
      } else if (name === 'NotReadableError') {
        setMicOrCamError('Could not capture your screen right now. Another app may be blocking screen recording.');
      } else if (name === 'AbortError') {
        setMicOrCamError('Screen sharing was stopped before it could start. Please try again.');
      } else {
        setMicOrCamError(
          err?.message
            ? `Could not start screen share: ${err.message}`
            : 'Could not start screen share in this browser. Try opening the app in a separate tab.'
        );
      }
    }
  };

  const handleCopyAppLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  // Start preview when entering studio (not watching someone else)
  useEffect(() => {
    if (!viewingStreamId) {
      void startCameraPreview();
    }
    return () => {
      stopMediaTracks();
    };
    // Run only when mounting / leaving viewer mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewingStreamId]);

  // Keep mic/cam track enabled states synced
  useEffect(() => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
    }
  }, [micEnabled]);

  useEffect(() => {
    if (streamRef.current && sourceType === 'camera') {
      streamRef.current.getVideoTracks().forEach((t) => (t.enabled = cameraEnabled));
    }
  }, [cameraEnabled, sourceType]);

  const spawnFloatingBurst = useCallback((type: ReactionType, id?: string) => {
    const burst: FloatingBurst = {
      key: id || `${Date.now()}_${Math.random()}`,
      type,
      leftPct: 14 + Math.random() * 72,
    };
    setFloatingBursts((prev) => [...prev.slice(-18), burst]);
    window.setTimeout(() => {
      setFloatingBursts((prev) => prev.filter((b) => b.key !== burst.key));
    }, 2300);
  }, []);

  // Sync live streams & reactions across tabs
  useEffect(() => {
    const refresh = () => {
      const latest = getLiveStreams();
      setStreams(latest);
      const focusedId = activeHostStreamId || viewingStreamId;
      if (focusedId) {
        const current = latest.find((s) => s.id === focusedId);
        if (current) {
          current.recentReactions.forEach((r) => {
            if (!seenReactionIdsRef.current.has(r.id)) {
              seenReactionIdsRef.current.add(r.id);
              if (Date.now() - r.createdAt < 4000) {
                spawnFloatingBurst(r.type, r.id);
              }
            }
          });
        }
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_live_streams') refresh();
    };

    window.addEventListener('fc:live-changed', refresh);
    window.addEventListener('fc-cloud-updated', refresh);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc:live-changed', refresh);
      window.removeEventListener('fc-cloud-updated', refresh);
      window.removeEventListener('storage', handleStorage);
    };
  }, [activeHostStreamId, viewingStreamId, spawnFloatingBurst]);

  // Open a specific live broadcast or replay when navigated via Home / Navbar / Notification
  useEffect(() => {
    if (!watchLiveStreamId) return;
    const latest = getLiveStreams();
    setStreams(latest);
    // Always open the requested stream immediately even if cloud sync hasn't finished pulling it yet on mobile
    setActiveHostStreamId(null);
    activeHostStreamIdRef.current = null;
    if (latest.some((s) => s.id === watchLiveStreamId)) {
      incrementLiveViews(watchLiveStreamId);
    }
    setViewingStreamId(watchLiveStreamId);
    viewingStreamIdRef.current = watchLiveStreamId;
    setWatchLiveStreamId(null);
    void syncLiveFromServer();
  }, [watchLiveStreamId, setWatchLiveStreamId, syncLiveFromServer]);

  // Auto-scroll live chat
  const focusedStreamId = activeHostStreamId || viewingStreamId;
  const focusedStream = streams.find((s) => s.id === focusedStreamId) || null;
  const focusedHostUser = focusedStream ? users.find((u) => u.id === focusedStream.hostId) : undefined;
  const focusedHostName = focusedHostUser?.name || focusedStream?.hostName || 'Host';
  const focusedHostAvatar = focusedHostUser?.avatar ?? focusedStream?.hostAvatar ?? '';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [focusedStream?.comments.length]);

  // Resolve IndexedDB replay video/audio URL when watching an ended live stream
  useEffect(() => {
    let cancelled = false;
    if (!viewingStreamId || !focusedStream || focusedStream.status !== 'ended' || !focusedStream.recordingUrl) {
      setReplayObjectUrl('');
      setReplayLoading(false);
      return;
    }

    setReplayLoading(true);
    getMediaObjectUrl(focusedStream.recordingUrl)
      .then((resolved) => {
        if (!cancelled) setReplayObjectUrl(resolved);
      })
      .catch(() => {
        if (!cancelled) setReplayObjectUrl('');
      })
      .finally(() => {
        if (!cancelled) setReplayLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [viewingStreamId, focusedStream?.status, focusedStream?.recordingUrl]);

  // Derived flag for whether WebRTC video track is active on the viewer
  const hasRemoteWebRtcVideo = Boolean(remoteLiveStream && remoteLiveStream.getVideoTracks().length > 0);

  // Bind live WebRTC stream to viewer <video> and <audio> elements
  useEffect(() => {
    const hasRemoteVideo = hasRemoteWebRtcVideo;
    const hasRemoteAudio = Boolean(remoteLiveStream && remoteLiveStream.getAudioTracks().length > 0);
    if (viewerVideoRef.current) {
      const el = viewerVideoRef.current;
      el.srcObject = hasRemoteVideo ? remoteLiveStream : null;
      if (hasRemoteVideo) {
        // Attempt unmuted playback through the single <video> element first (most reliable on iOS/Android)
        el.muted = false;
        void el
          .play()
          .then(() => {
            setLiveAudioBlocked(false);
          })
          .catch(() => {
            el.muted = true;
            void el.play().catch(() => {});
            if (hasRemoteAudio) {
              setLiveAudioBlocked(true);
            }
          });
      }
    }
    if (viewerAudioRef.current) {
      // Only use separate <audio> when audio-only (no video track) so we never double-play audio
      viewerAudioRef.current.srcObject = !hasRemoteVideo && hasRemoteAudio ? remoteLiveStream : null;
      if (!hasRemoteVideo && hasRemoteAudio) {
        void viewerAudioRef.current
          .play()
          .then(() => setLiveAudioBlocked(false))
          .catch(() => setLiveAudioBlocked(true));
      } else if (!hasRemoteAudio) {
        setLiveAudioBlocked(false);
      }
    }
  }, [remoteLiveStream, viewingStreamId, hasRemoteWebRtcVideo]);

  const handleUnlockLiveAudio = () => {
    if (viewerVideoRef.current && viewerVideoRef.current.srcObject) {
      viewerVideoRef.current.muted = false;
      void viewerVideoRef.current
        .play()
        .then(() => setLiveAudioBlocked(false))
        .catch(() => {});
    }
    if (viewerAudioRef.current && viewerAudioRef.current.srcObject) {
      void viewerAudioRef.current
        .play()
        .then(() => setLiveAudioBlocked(false))
        .catch(() => {});
    }
  };

  // Host: push lightweight live frame snapshot (~1 fps) as fallback for strict mobile firewalls/NAT
  useEffect(() => {
    if (!activeHostStreamId) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const pushFrame = () => {
      const hostStreamId = activeHostStreamIdRef.current;
      const v = videoRef.current;
      if (!hostStreamId || !ctx || !v || frameUploadingRef.current) return;
      if (v.readyState < 2 || v.videoWidth === 0 || v.videoHeight === 0) return;

      const st = compositeStateRef.current;
      if (!st.cameraEnabled || st.sourceType === 'audio') return;

      const targetW = Math.min(480, v.videoWidth);
      const targetH = Math.max(1, Math.round((v.videoHeight / v.videoWidth) * targetW));
      canvas.width = targetW;
      canvas.height = targetH;

      ctx.save();
      ctx.filter = getFilterCss(st.filter);
      if (st.mirror && st.sourceType === 'camera') {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, 0, 0, targetW, targetH);
      ctx.restore();

      frameUploadingRef.current = true;
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size < 100 || activeHostStreamIdRef.current !== hostStreamId) {
            frameUploadingRef.current = false;
            return;
          }
          void fetch(
            `/api/live/frame?streamId=${encodeURIComponent(hostStreamId)}&hostId=${encodeURIComponent(currentUser.id)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'image/jpeg' },
              body: blob,
            }
          )
            .then((res) => {
              if (res.status === 410 && activeHostStreamIdRef.current === hostStreamId) {
                void syncLiveFromServer();
              }
            })
            .catch(() => {})
            .finally(() => {
              frameUploadingRef.current = false;
            });
        },
        'image/jpeg',
        0.58
      );
    };

    pushFrame();
    const interval = window.setInterval(pushFrame, 850);
    return () => {
      window.clearInterval(interval);
    };
  }, [activeHostStreamId, currentUser.id, syncLiveFromServer]);

  // Viewer: poll live frame fallback while WebRTC video isn't connected yet so ANY user can watch in real time
  useEffect(() => {
    const clearFallback = () => {
      if (fallbackBlobUrlRef.current) {
        URL.revokeObjectURL(fallbackBlobUrlRef.current);
        fallbackBlobUrlRef.current = '';
      }
      setFallbackFrameUrl('');
    };

    if (
      !viewingStreamId ||
      !focusedStream ||
      focusedStream.status !== 'live' ||
      focusedStream.hostId === currentUser.id ||
      hasRemoteWebRtcVideo
    ) {
      clearFallback();
      return;
    }

    let cancelled = false;
    let fetching = false;
    let missCount = 0;
    const sid = focusedStream.id;

    const pullFrame = async () => {
      if (cancelled || fetching) return;
      fetching = true;
      try {
        const res = await fetch(`/api/live/frame/${encodeURIComponent(sid)}?_=${Date.now()}`, {
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.status === 404 || res.status === 410) {
          missCount += 1;
          if (missCount >= 4) {
            clearFallback();
            if (res.status === 410) {
              void syncLiveFromServer();
            }
          }
          return;
        }
        if (!res.ok) return;
        const blob = await res.blob();
        if (cancelled || blob.size < 100) return;
        missCount = 0;
        const nextUrl = URL.createObjectURL(blob);
        const prevUrl = fallbackBlobUrlRef.current;
        fallbackBlobUrlRef.current = nextUrl;
        setFallbackFrameUrl(nextUrl);
        setLiveConnState((prev) => (prev === 'connected' ? prev : 'fallback'));
        if (prevUrl) {
          window.setTimeout(() => URL.revokeObjectURL(prevUrl), 400);
        }
      } catch {
        // Ignore frame fetch blip
      } finally {
        fetching = false;
      }
    };

    void pullFrame();
    const timer = window.setInterval(() => {
      void pullFrame();
    }, 850);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [viewingStreamId, focusedStream?.id, focusedStream?.status, focusedStream?.hostId, currentUser.id, hasRemoteWebRtcVideo, syncLiveFromServer]);

  // WebRTC signaling handler for Live Broadcast Host & Viewers (ref-safe so zero stale closures)
  useEffect(() => {
    const handleLiveSignal = async (raw: RTCSignalBase) => {
      if (!raw || raw.toUserId !== currentUser.id) return;
      const myActiveHostId = activeHostStreamIdRef.current;
      const myViewingId = viewingStreamIdRef.current;

      if (raw.type === 'live-watch-request') {
        const streamId = String(raw.streamId || '');
        const viewerId = String(raw.fromUserId || '');
        if (!myActiveHostId || streamId !== myActiveHostId || !viewerId || viewerId === currentUser.id) {
          return;
        }
        if (typeof RTCPeerConnection === 'undefined') return;

        const existingPc = hostPeersRef.current.get(viewerId);
        if (existingPc) {
          existingPc.onicecandidate = null;
          existingPc.ontrack = null;
          existingPc.oniceconnectionstatechange = null;
          existingPc.onconnectionstatechange = null;
          try {
            existingPc.close();
          } catch {
            // Ignore
          }
          hostPeersRef.current.delete(viewerId);
        }

        const localTracks = streamRef.current?.getTracks().filter((t) => t.readyState === 'live') || [];
        if (localTracks.length === 0) {
          rtcSignaling.send({
            type: 'live-status',
            signalId: `lstat_${streamId}_${viewerId}_${Date.now()}`,
            streamId,
            fromUserId: currentUser.id,
            toUserId: viewerId,
            status: 'no-media',
            sentAt: Date.now(),
          });
          return;
        }

        const pc = new RTCPeerConnection(RTC_CONFIG);
        hostPeersRef.current.set(viewerId, pc);
        hostPendingIceRef.current.set(viewerId, []);

        pc.onconnectionstatechange = () => {
          if (
            hostPeersRef.current.get(viewerId) === pc &&
            (pc.connectionState === 'failed' || pc.connectionState === 'closed')
          ) {
            pc.onicecandidate = null;
            pc.onconnectionstatechange = null;
            hostPeersRef.current.delete(viewerId);
            hostPendingIceRef.current.delete(viewerId);
            try {
              pc.close();
            } catch {
              // Ignore
            }
          }
        };

        localTracks.forEach((track) => {
          pc.addTrack(track, streamRef.current as MediaStream);
        });

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            rtcSignaling.send({
              type: 'live-ice',
              signalId: `lice_h_${streamId}_${viewerId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              streamId,
              fromUserId: currentUser.id,
              toUserId: viewerId,
              role: 'host',
              candidate: event.candidate.toJSON(),
              sentAt: Date.now(),
            });
          }
        };

        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          const sdp = pc.localDescription
            ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            : offer;
          rtcSignaling.send({
            type: 'live-offer',
            signalId: `loff_${streamId}_${viewerId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            streamId,
            fromUserId: currentUser.id,
            toUserId: viewerId,
            sdp,
            sentAt: Date.now(),
          });
        } catch {
          // Ignore transient offer error
        }
      } else if (raw.type === 'live-answer') {
        const streamId = String(raw.streamId || '');
        const viewerId = String(raw.fromUserId || '');
        if (!myActiveHostId || streamId !== myActiveHostId) return;
        const pc = hostPeersRef.current.get(viewerId);
        if (pc && raw.sdp && pc.signalingState !== 'closed') {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(raw.sdp as RTCSessionDescriptionInit));
            const pending = hostPendingIceRef.current.get(viewerId) || [];
            for (const ice of pending) {
              await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
            }
            hostPendingIceRef.current.set(viewerId, []);
          } catch {
            // Ignore SDP race
          }
        }
      } else if (raw.type === 'live-status') {
        const streamId = String(raw.streamId || '');
        if (!myViewingId || streamId !== myViewingId) return;
        if (raw.status === 'no-media') {
          setHostHasNoMedia(true);
        }
      } else if (raw.type === 'live-ended') {
        const streamId = String(raw.streamId || '');
        if (!myViewingId || streamId !== myViewingId) return;
        closeViewerPeer();
        void syncLiveFromServer();
      } else if (raw.type === 'live-offer') {
        const streamId = String(raw.streamId || '');
        const hostId = String(raw.fromUserId || '');
        if (!myViewingId || streamId !== myViewingId || !raw.sdp) return;
        if (typeof RTCPeerConnection === 'undefined') return;

        lastOfferAtRef.current = Date.now();
        setHostHasNoMedia(false);
        closeViewerPeer();
        const pc = new RTCPeerConnection(RTC_CONFIG);
        viewerPcRef.current = pc;

        const syncConn = () => {
          if (viewerPcRef.current !== pc) return;
          const ice = pc.iceConnectionState;
          const conn = pc.connectionState;
          if (ice === 'connected' || ice === 'completed' || conn === 'connected') {
            setLiveConnState('connected');
            setIsReconnecting(false);
          } else if (ice === 'failed' || conn === 'failed' || ice === 'disconnected') {
            setLiveConnState((prev) => (prev === 'fallback' ? prev : 'reconnecting'));
          }
        };
        pc.oniceconnectionstatechange = syncConn;
        pc.onconnectionstatechange = syncConn;

        const incomingStream = new MediaStream();
        pc.ontrack = (event) => {
          if (viewerPcRef.current !== pc) return;
          if (event.track && !incomingStream.getTracks().some((t) => t.id === event.track.id)) {
            incomingStream.addTrack(event.track);
          }
          if (event.streams && event.streams[0]) {
            event.streams[0].getTracks().forEach((t) => {
              if (!incomingStream.getTracks().some((x) => x.id === t.id)) {
                incomingStream.addTrack(t);
              }
            });
          }
          setRemoteLiveStream(new MediaStream(incomingStream.getTracks()));
          if (incomingStream.getVideoTracks().length > 0 || incomingStream.getAudioTracks().length > 0) {
            setLiveConnState('connected');
            setIsReconnecting(false);
          }
        };

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            rtcSignaling.send({
              type: 'live-ice',
              signalId: `lice_v_${streamId}_${currentUser.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              streamId,
              fromUserId: currentUser.id,
              toUserId: hostId,
              role: 'viewer',
              candidate: event.candidate.toJSON(),
              sentAt: Date.now(),
            });
          }
        };

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(raw.sdp as RTCSessionDescriptionInit));
          for (const ice of viewerPendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
          }
          viewerPendingIceRef.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          const answerSdp = pc.localDescription
            ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            : answer;
          rtcSignaling.send({
            type: 'live-answer',
            signalId: `lans_${streamId}_${currentUser.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            streamId,
            fromUserId: currentUser.id,
            toUserId: hostId,
            sdp: answerSdp,
            sentAt: Date.now(),
          });
        } catch {
          // Ignore offer race
        }
      } else if (raw.type === 'live-ice') {
        const streamId = String(raw.streamId || '');
        const fromId = String(raw.fromUserId || '');
        const candidate = raw.candidate as RTCIceCandidateInit | undefined;
        if (!candidate) return;

        if (raw.role === 'viewer' && myActiveHostId === streamId) {
          const pc = hostPeersRef.current.get(fromId);
          if (pc && pc.remoteDescription) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch {
              // Ignore stale ICE
            }
          } else {
            const list = hostPendingIceRef.current.get(fromId) || [];
            list.push(candidate);
            hostPendingIceRef.current.set(fromId, list);
          }
        } else if (raw.role === 'host' && myViewingId === streamId) {
          if (viewerPcRef.current && viewerPcRef.current.remoteDescription) {
            try {
              await viewerPcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
            } catch {
              // Ignore stale ICE
            }
          } else {
            viewerPendingIceRef.current.push(candidate);
          }
        }
      }
    };

    return rtcSignaling.subscribe((msg) => {
      void handleLiveSignal(msg);
    });
  }, [currentUser.id, closeViewerPeer, syncLiveFromServer]);

  // Viewer automatically requests live WebRTC feed & retries reliably while stream is live
  useEffect(() => {
    if (
      !viewingStreamId ||
      !focusedStream ||
      focusedStream.status !== 'live' ||
      focusedStream.hostId === currentUser.id
    ) {
      closeViewerPeer();
      setLiveConnState('connecting');
      setHostHasNoMedia(false);
      return;
    }

    setLiveConnState('connecting');
    setHostHasNoMedia(false);
    lastOfferAtRef.current = 0;

    const sendRequest = () => {
      rtcSignaling.send({
        type: 'live-watch-request',
        signalId: `lreq_${focusedStream.id}_${currentUser.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        streamId: focusedStream.id,
        fromUserId: currentUser.id,
        toUserId: focusedStream.hostId,
        sentAt: Date.now(),
      });
    };

    sendRequest();
    const retryInterval = window.setInterval(() => {
      const pc = viewerPcRef.current;
      const connected =
        pc &&
        (pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed' ||
          pc.connectionState === 'connected');
      if (connected) return;

      const stuckConnecting =
        pc &&
        (pc.connectionState === 'connecting' ||
          pc.connectionState === 'new' ||
          pc.iceConnectionState === 'disconnected') &&
        lastOfferAtRef.current > 0 &&
        Date.now() - lastOfferAtRef.current > 8000;

      if (
        !pc ||
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed' ||
        pc.iceConnectionState === 'failed' ||
        stuckConnecting
      ) {
        if (stuckConnecting) {
          closeViewerPeer();
        }
        sendRequest();
      }
    }, 3500);

    return () => {
      window.clearInterval(retryInterval);
      closeViewerPeer();
    };
  }, [viewingStreamId, focusedStream?.id, focusedStream?.status, focusedStream?.hostId, currentUser.id, closeViewerPeer, liveRetryNonce]);

  const handleReconnectLive = useCallback(() => {
    setIsReconnecting(true);
    setHostHasNoMedia(false);
    lastOfferAtRef.current = 0;
    closeViewerPeer();
    setLiveConnState('connecting');
    setLiveRetryNonce((n) => n + 1);
    void syncLiveFromServer();
    window.setTimeout(() => {
      setIsReconnecting(false);
    }, 1500);
  }, [closeViewerPeer, syncLiveFromServer]);

  // Clean up host peers on unmount
  useEffect(() => {
    return () => {
      closeAllHostPeers();
      closeViewerPeer();
    };
  }, [closeAllHostPeers, closeViewerPeer]);

  const handleOpenStream = (streamId: string) => {
    setActiveHostStreamId(null);
    setConfirmDeleteLiveId(null);
    incrementLiveViews(streamId);
    setViewingStreamId(streamId);
  };

  const handleDeleteLiveOrReplay = (e: React.MouseEvent, streamId: string) => {
    e.stopPropagation();
    setConfirmDeleteLiveId(null);
    removeLiveBroadcast(streamId);
    if (viewingStreamId === streamId) {
      closeViewerPeer();
      setViewingStreamId(null);
    }
    setStreams(getLiveStreams());
  };

  const pickBestRecordingMime = (hasVideo: boolean): string => {
    const candidates = hasVideo
      ? ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']
      : ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    if (typeof MediaRecorder === 'undefined') return '';
    return candidates.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
  };

  const cleanupCompositeRecorder = useCallback(() => {
    if (compositeTimerRef.current !== null) {
      window.clearInterval(compositeTimerRef.current);
      compositeTimerRef.current = null;
    }
    if (audioSourceNodeRef.current) {
      try {
        audioSourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      audioSourceNodeRef.current = null;
    }
    audioDestRef.current = null;
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore
      }
      audioCtxRef.current = null;
    }
  }, []);

  const buildCompositeRecordStream = (): MediaStream | null => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof canvas.captureStream !== 'function') {
        return streamRef.current;
      }

      const drawFrame = () => {
        const st = compositeStateRef.current;
        const v = videoRef.current;
        const w = canvas.width;
        const h = canvas.height;
        const hasVideoReady = Boolean(
          st.cameraEnabled &&
            st.sourceType !== 'audio' &&
            v &&
            v.readyState >= 2 &&
            v.videoWidth > 0 &&
            v.videoHeight > 0
        );

        ctx.save();
        ctx.filter = 'none';
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, w, h);

        if (hasVideoReady && v) {
          const vw = v.videoWidth;
          const vh = v.videoHeight;
          const scale =
            st.sourceType === 'screen'
              ? Math.min(w / vw, h / vh)
              : Math.max(w / vw, h / vh);
          const dw = vw * scale;
          const dh = vh * scale;
          const dx = (w - dw) / 2;
          const dy = (h - dh) / 2;

          ctx.filter = getFilterCss(st.filter);
          if (st.mirror && st.sourceType === 'camera') {
            ctx.translate(w, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(v, dx, dy, dw, dh);
        } else {
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, '#0f172a');
          grad.addColorStop(0.55, '#111827');
          grad.addColorStop(1, '#3b0764');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          const cx = w / 2;
          const cy = h / 2 - 22;
          const r = 64;

          ctx.beginPath();
          ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
          ctx.fill();

          const avatarImg = hostAvatarImgRef.current;
          if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(avatarImg, cx - r, cy - r, r * 2, r * 2);
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fillStyle = '#2563eb';
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 44px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText((st.hostName || 'F').charAt(0).toUpperCase(), cx, cy);
          }

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(st.title || `${st.hostName}'s Live`, cx, cy + r + 38);

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px sans-serif';
          ctx.fillText(
            st.sourceType === 'audio' ? 'Studio Audio Broadcast' : `${st.hostName} · Camera Off`,
            cx,
            cy + r + 66
          );
        }
        ctx.restore();
      };

      drawFrame();
      compositeTimerRef.current = window.setInterval(drawFrame, 42);
      const canvasStream = canvas.captureStream(24);
      const combined = new MediaStream();
      canvasStream.getVideoTracks().forEach((t) => combined.addTrack(t));

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const dest = audioCtx.createMediaStreamDestination();
        // Keep a silent anchor oscillator so the audio track stays active even if mic toggles
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(dest);
        osc.start();

        audioCtxRef.current = audioCtx;
        audioDestRef.current = dest;
        connectStreamToAudioMixer(streamRef.current);
        dest.stream.getAudioTracks().forEach((t) => combined.addTrack(t));
      } else if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((t) => combined.addTrack(t));
      }

      return combined;
    } catch {
      cleanupCompositeRecorder();
      return streamRef.current;
    }
  };

  const startBroadcastRecording = () => {
    recordedChunksRef.current = [];
    if (typeof MediaRecorder === 'undefined') return;

    cleanupCompositeRecorder();
    const recordStream = buildCompositeRecordStream();
    if (!recordStream || recordStream.getTracks().length === 0) return;

    try {
      const hasVideo = recordStream.getVideoTracks().length > 0;
      const mimeType = pickBestRecordingMime(hasVideo);
      const options: MediaRecorderOptions = mimeType
        ? { mimeType, videoBitsPerSecond: 1_100_000, audioBitsPerSecond: 96_000 }
        : { videoBitsPerSecond: 1_100_000, audioBitsPerSecond: 96_000 };
      const recorder = new MediaRecorder(recordStream, options);

      recordedMimeRef.current =
        recorder.mimeType || mimeType || (hasVideo ? 'video/webm' : 'audio/webm');

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      cleanupCompositeRecorder();
      recorderRef.current = null;
      setIsRecording(false);
    }
  };

  const stopAndSaveRecording = useCallback(
    async (streamId: string): Promise<{ url?: string; mime?: string }> => {
      const recorder = recorderRef.current;
      recorderRef.current = null;
      setIsRecording(false);

      if (!recorder || recorder.state === 'inactive') {
        cleanupCompositeRecorder();
        if (recordedChunksRef.current.length === 0) return {};
      } else {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          recorder.addEventListener('stop', done, { once: true });
          try {
            if (recorder.state === 'recording') {
              recorder.requestData();
            }
          } catch {
            // Ignore requestData errors
          }
          try {
            recorder.stop();
          } catch {
            resolve();
          }
          window.setTimeout(resolve, 1800);
        });
        cleanupCompositeRecorder();
      }

      const chunks = recordedChunksRef.current;
      recordedChunksRef.current = [];
      if (chunks.length === 0) return {};

      try {
        const mime = recordedMimeRef.current || 'video/webm';
        const blob = new Blob(chunks, { type: mime });
        if (blob.size < 100) return {};
        const saved = await saveAndUploadMediaBlob(blob, `live_replay_${streamId}`);
        return saved.url ? { url: saved.url, mime: saved.mime } : {};
      } catch (err) {
        console.error('Failed to save live replay', err);
        return {};
      }
    },
    [cleanupCompositeRecorder]
  );

  const thumbnailRef = useRef<string>('');

  const captureVideoThumbnail = useCallback((): string => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return '';
    try {
      const targetW = Math.min(640, video.videoWidth);
      const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      if (compositeStateRef.current.mirror && compositeStateRef.current.sourceType === 'camera') {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, targetW, targetH);
      return canvas.toDataURL('image/jpeg', 0.72);
    } catch {
      return '';
    }
  }, []);

  // Auto-finalize if the host switches tabs away from LiveVideoPage while still broadcasting
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const pendingHostId = activeHostStreamIdRef.current;
      if (pendingHostId) {
        const elapsed = Math.max(1, Math.floor((Date.now() - liveStartRef.current) / 1000));
        const finalThumb = thumbnailRef.current || captureVideoThumbnail() || undefined;
        void stopAndSaveRecording(pendingHostId).then((saved) => {
          const ended = endLiveStream(pendingHostId, elapsed, saved.url, saved.mime, finalThumb);
          if ((autoSavePostRef.current || ended?.audience === 'public') && ended) {
            upsertLivePost(
              ended.id,
              `🔴 Went live: "${ended.title}" (${formatLiveDuration(elapsed)} • ${formatViewsCount(ended.views || ended.viewerCount)})${ended.description ? `\n${ended.description}` : ''}`,
              finalThumb,
              ended.audience,
              saved.url
            );
          }
        });
      } else if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore
        }
        cleanupCompositeRecorder();
      }
    };
    // Run only on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoLive = () => {
    const initialThumb = captureVideoThumbnail();
    thumbnailRef.current = initialThumb;
    const created = createLiveStream({
      id: `live_${Date.now()}`,
      hostId: currentUser.id,
      hostName: currentUser.name,
      hostUsername: currentUser.username,
      hostAvatar: currentUser.avatar,
      title: title.trim() || `${currentUser.name.split(' ')[0]} is Live!`,
      description: description.trim(),
      audience,
      filter,
      sourceType,
      startedAt: new Date().toISOString(),
      thumbnailUrl: initialThumb || undefined,
    });
    setActiveHostStreamId(created.id);
    activeHostStreamIdRef.current = created.id;
    setViewingStreamId(null);
    setLiveSeconds(0);
    liveStartRef.current = Date.now();
    // Publish directly to the News Feed right away so Public/Friends viewers see it live while broadcasting
    if (autoSavePost || audience === 'public') {
      upsertLivePost(
        created.id,
        `🔴 LIVE NOW: "${created.title}"${created.description ? `\n${created.description}` : ''}`,
        initialThumb || undefined,
        audience
      );
    }
    if (prefs.liveNotifyFriends) {
      notifyUsersWentLive(created.id, created.title, audience);
    }
    startBroadcastRecording();
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setLiveSeconds(Math.floor((Date.now() - liveStartRef.current) / 1000));
      if (!thumbnailRef.current) {
        const snap = captureVideoThumbnail();
        if (snap) thumbnailRef.current = snap;
      }
    }, 500);
  };

  const handleEndLive = async () => {
    if (isSavingReplay) return;
    const endingId = activeHostStreamId;
    // Notify all connected viewers immediately that the live stream ended
    if (endingId) {
      for (const viewerId of hostPeersRef.current.keys()) {
        rtcSignaling.send({
          type: 'live-ended',
          signalId: `lend_${endingId}_${viewerId}_${Date.now()}`,
          streamId: endingId,
          fromUserId: currentUser.id,
          toUserId: viewerId,
          sentAt: Date.now(),
        });
      }
      void fetch(`/api/live/frame/${encodeURIComponent(endingId)}`, { method: 'DELETE' }).catch(() => {});
    }
    closeAllHostPeers();
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const elapsed = Math.max(1, Math.floor((Date.now() - liveStartRef.current) / 1000));
    activeHostStreamIdRef.current = null;
    if (endingId) {
      setIsSavingReplay(true);
      const finalThumb = thumbnailRef.current || captureVideoThumbnail() || undefined;
      thumbnailRef.current = '';
      const saved = await stopAndSaveRecording(endingId);
      const ended = endLiveStream(endingId, elapsed, saved.url, saved.mime, finalThumb);
      setIsSavingReplay(false);
      if ((autoSavePost || ended?.audience === 'public') && ended) {
        upsertLivePost(
          ended.id,
          `🔴 Went live: "${ended.title}" (${formatLiveDuration(elapsed)} • ${formatViewsCount(ended.views || ended.viewerCount)})${ended.description ? `\n${ended.description}` : ''}`,
          finalThumb,
          ended.audience,
          saved.url
        );
      }
    }
    setActiveHostStreamId(null);
    setLiveSeconds(0);
  };

  const handleShareReplayToFeed = (stream: LiveStreamSession) => {
    createPost(
      `🔴 Watch live replay: "${stream.title}" (${formatLiveDuration(stream.durationSec || 0)} • ${formatViewsCount(Math.max(stream.views || 0, stream.viewerCount || 0))})${stream.description ? `\n${stream.description}` : ''}`,
      stream.thumbnailUrl,
      stream.audience,
      { liveStreamId: stream.id, videoUrl: stream.recordingUrl }
    );
    setSharedReplayFeedId(stream.id);
    window.setTimeout(() => {
      setSharedReplayFeedId((cur) => (cur === stream.id ? null : cur));
    }, 2500);
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedStreamId || !chatInput.trim()) return;
    if (!prefs.liveAllowComments && activeHostStreamId === focusedStreamId) return;

    addLiveComment(focusedStreamId, {
      id: `lc_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userAvatar: currentUser.avatar,
      text: chatInput.trim(),
      createdAt: new Date().toISOString(),
    });
    setChatInput('');
  };

  const handleReact = (type: ReactionType) => {
    if (!focusedStreamId) return;
    const ev: LiveReactionEvent = {
      id: `lr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      userId: currentUser.id,
      createdAt: Date.now(),
    };
    seenReactionIdsRef.current.add(ev.id);
    spawnFloatingBurst(type, ev.id);
    addLiveReaction(focusedStreamId, ev);
  };

  const activeOthersLive = streams.filter(
    (s) => s.status === 'live' && s.id !== activeHostStreamId && canViewLiveStream(s, currentUser)
  );
  const pastStreams = streams
    .filter((s) => s.status === 'ended' && canViewLiveStream(s, currentUser))
    .slice(0, 24);
  const isHostingLive = Boolean(activeHostStreamId);
  const isViewingLive = Boolean(viewingStreamId && focusedStream);
  const isViewingReplay = Boolean(isViewingLive && focusedStream?.status === 'ended');
  const stageFilter = isViewingLive ? focusedStream?.filter || 'none' : filter;
  const focusedViews = Math.max(focusedStream?.views || 0, focusedStream?.viewerCount || 0);

  const liveNowSection = activeOthersLive.length > 0 && (
    <section className="space-y-3">
      <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
        Happening Live Now ({activeOthersLive.length})
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {activeOthersLive.map((s) => {
          const hostUser = users.find((u) => u.id === s.hostId);
          const hostName = hostUser?.name || s.hostName;
          const hostAvatar = hostUser?.avatar ?? s.hostAvatar;
          const canManage = canManageLiveStream(s, currentUser);
          const isConfirming = confirmDeleteLiveId === s.id;
          return (
            <div
              key={s.id}
              onClick={() => {
                if (isConfirming) return;
                handleOpenStream(s.id);
              }}
              className="group bg-white dark:bg-gray-900 rounded-2xl border border-red-200 dark:border-red-900/60 overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              <div className="relative h-36 bg-gradient-to-br from-slate-900 to-rose-950 flex items-center justify-center overflow-hidden">
                {s.thumbnailUrl ? (
                  <>
                    <img src={s.thumbnailUrl} alt={s.title} className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform" />
                    <div className="absolute inset-0 bg-black/25" />
                  </>
                ) : (
                  <Avatar src={hostAvatar} alt={hostName} className="w-16 h-16 rounded-full ring-4 ring-red-500 shadow-lg group-hover:scale-105 transition-transform" iconSize={30} />
                )}
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase animate-pulse">
                  LIVE
                </span>
                <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                  <Eye size={10} /> {Math.max(s.views || 0, s.viewerCount || 1)}
                </span>
                <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-bold inline-flex items-center gap-1">
                  <Play size={11} className="fill-current" /> Watch Live
                </span>
              </div>
              <div className="p-3.5 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">{s.title}</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {hostName} • {formatViewsCount(Math.max(s.views || 0, s.viewerCount || 1))} • {(s.comments || []).length} comments
                  </p>
                </div>
                {canManage && (
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteLiveOrReplay(e, s.id)}
                          className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-extrabold cursor-pointer"
                          title="Confirm delete live"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLiveId(null)}
                          className="p-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
                          title="Cancel"
                        >
                          <X size={13} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLiveId(s.id)}
                        title="Delete live broadcast"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="max-w-6xl mx-auto py-3.5 sm:py-5 px-2.5 sm:px-4 pb-16 space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {isViewingLive ? (
            <button
              type="button"
              onClick={() => setViewingStreamId(null)}
              className="w-10 h-10 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
              title="Back to Live Studio"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-red-600 to-rose-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Radio size={22} />
            </div>
          )}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white leading-tight flex items-center gap-2">
              {isViewingLive ? focusedStream?.title : 'Live Video'}
              {(isHostingLive || (isViewingLive && focusedStream?.status === 'live')) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  Live
                </span>
              )}
              {isViewingReplay && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-800 dark:bg-gray-700 text-white text-[10px] font-extrabold uppercase tracking-wider">
                  Replay
                </span>
              )}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isViewingReplay
                ? `Live replay by ${focusedHostName} • ${formatViewsCount(focusedViews)} • ${formatLiveDuration(focusedStream?.durationSec || 0)}`
                : isViewingLive
                ? `Watching ${focusedHostName} • ${formatViewsCount(focusedViews)}`
                : 'Go live to show friends what you are doing right now — all broadcasts save as replays with views.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {isViewingLive && focusedStream && canManageLiveStream(focusedStream, currentUser) && (
            confirmDeleteLiveId === focusedStream.id ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800">
                <span className="text-[11px] font-bold text-red-700 dark:text-red-300">Remove?</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteLiveOrReplay(e, focusedStream.id)}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteLiveId(null)}
                  className="p-1 rounded-lg text-gray-500 hover:bg-white/70 dark:hover:bg-gray-800 cursor-pointer"
                  title="Cancel"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteLiveId(focusedStream.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 hover:bg-red-100 dark:hover:bg-red-900/60 text-xs font-bold text-red-600 dark:text-red-400 cursor-pointer"
                title="Remove this live broadcast"
              >
                <Trash2 size={14} />
                {isViewingReplay ? 'Delete Replay' : 'Remove Live'}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 shadow-xs cursor-pointer"
          >
            <Settings size={15} />
            Live Settings
          </button>
        </div>
      </div>

      {/* Show active live broadcasts immediately at the top when browsing */}
      {!isHostingLive && !isViewingLive && liveNowSection}

      {/* Main Broadcast / Viewer Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Video Theater */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div className="relative aspect-video bg-gray-950 rounded-3xl overflow-hidden shadow-xl border border-gray-800 flex items-center justify-center">
            {isViewingLive ? (
              isViewingReplay && replayObjectUrl ? (
                focusedStream?.recordingMime?.startsWith('audio/') ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-gray-950 to-indigo-950/70 p-6 text-center gap-4">
                    <Avatar
                      src={focusedHostAvatar}
                      alt={focusedHostName}
                      className="w-24 h-24 rounded-full ring-4 ring-blue-500/60 shadow-2xl"
                      iconSize={44}
                    />
                    <div>
                      <p className="text-white font-bold text-lg">{focusedStream.title}</p>
                      <p className="text-gray-300 text-xs mt-0.5">
                        Audio replay by {focusedHostName} • {formatViewsCount(focusedViews)}
                      </p>
                    </div>
                    <audio src={replayObjectUrl} controls autoPlay className="w-full max-w-md" />
                  </div>
                ) : (
                  <video
                    src={replayObjectUrl}
                    poster={focusedStream?.thumbnailUrl || undefined}
                    controls
                    playsInline
                    autoPlay
                    preload="metadata"
                    className="w-full h-full object-contain bg-black"
                    style={
                      focusedStream?.recordingUrl?.startsWith('/api/media/')
                        ? undefined
                        : { filter: getFilterCss(stageFilter) }
                    }
                  />
                )
              ) : isViewingReplay && replayLoading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-300 gap-2">
                  <RefreshCw size={24} className="animate-spin text-blue-400" />
                  <p className="text-xs font-semibold">Loading live replay...</p>
                </div>
              ) : (
                <>
                  <audio ref={viewerAudioRef} autoPlay playsInline className="sr-only pointer-events-none" />
                  {!isViewingReplay && remoteLiveStream && remoteLiveStream.getVideoTracks().length > 0 ? (
                    <video
                      ref={viewerVideoRef}
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover bg-black"
                      style={{ filter: getFilterCss(stageFilter) }}
                    />
                  ) : !isViewingReplay && fallbackFrameUrl ? (
                    <div className="relative w-full h-full bg-black flex items-center justify-center">
                      <img
                        src={fallbackFrameUrl}
                        alt={`${focusedHostName} live broadcast`}
                        className="w-full h-full object-contain bg-black"
                      />
                      <button
                        type="button"
                        onClick={handleReconnectLive}
                        disabled={isReconnecting}
                        className="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/85 disabled:opacity-75 text-white text-[11px] font-semibold backdrop-blur-xs cursor-pointer"
                        title="Try upgrading to HD video & audio"
                      >
                        <RefreshCw size={12} className={isReconnecting ? 'animate-spin' : ''} />
                        {isReconnecting ? 'Connecting HD...' : 'Upgrade HD + Audio'}
                      </button>
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-gray-950 to-rose-950/60 p-6 text-center">
                      <div className="relative mb-4">
                        {!isViewingReplay && <span className="absolute -inset-2 rounded-full bg-red-500/30 animate-ping" />}
                        <Avatar
                          src={focusedHostAvatar}
                          alt={focusedHostName}
                          className={`relative w-24 h-24 rounded-full ring-4 ${isViewingReplay ? 'ring-gray-500' : 'ring-red-500'} shadow-2xl`}
                          iconSize={44}
                        />
                      </div>
                      <p className="text-white font-bold text-lg">
                        {isViewingReplay ? `${focusedHostName}'s Live Ended` : `${focusedHostName} is Live!`}
                      </p>
                      <p className="text-gray-300 text-xs mt-1 max-w-md">
                        {isViewingReplay
                          ? focusedStream?.description || 'This broadcast ended without a saved video file. You can still browse comments, drop reactions, and see views below.'
                          : hostHasNoMedia
                          ? `${focusedHostName}'s camera/microphone is currently off or blocked. Waiting for their video feed...`
                          : remoteLiveStream
                          ? focusedStream?.description || 'Audio stream connected — listening live!'
                          : liveConnState === 'reconnecting'
                          ? 'Reconnecting to live video & audio...'
                          : 'Connecting to live video & audio...'}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-gray-200 text-[11px] font-semibold backdrop-blur-xs">
                          {isViewingReplay ? <Eye size={13} /> : focusedStream?.sourceType === 'screen' ? <Monitor size={13} /> : <Video size={13} />}
                          <span>
                            {isViewingReplay
                              ? `${formatViewsCount(focusedViews)} • ${formatLiveDuration(focusedStream?.durationSec || 0)}`
                              : focusedStream?.sourceType === 'screen'
                              ? 'Screen Share Broadcast'
                              : focusedStream?.sourceType === 'audio'
                              ? 'Live Studio Audio'
                              : 'Live Camera Broadcast'}
                          </span>
                        </div>
                        {!isViewingReplay && (
                          <button
                            type="button"
                            onClick={handleReconnectLive}
                            disabled={isReconnecting}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 disabled:opacity-75 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <RefreshCw size={12} className={isReconnecting ? 'animate-spin' : ''} />
                            {isReconnecting ? 'Reconnecting...' : 'Reconnect Live'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {liveAudioBlocked && !isViewingReplay && remoteLiveStream && (
                    <button
                      type="button"
                      onClick={handleUnlockLiveAudio}
                      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-xl animate-bounce cursor-pointer"
                    >
                      <Volume2 size={15} />
                      Tap to Hear Live Audio
                    </button>
                  )}
                </>
              )
            ) : (
              <>
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  autoPlay
                  className={`w-full h-full object-cover transition-all ${cameraEnabled && sourceType !== 'audio' ? 'opacity-100' : 'opacity-0'}`}
                  style={{
                    transform: mirror && sourceType === 'camera' ? 'scaleX(-1)' : 'none',
                    filter: getFilterCss(stageFilter),
                  }}
                />
                {(!cameraEnabled || sourceType === 'audio') && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-gray-950 to-indigo-950/60 p-6 text-center pb-20">
                    <Avatar
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-24 h-24 rounded-full ring-4 ring-blue-500/40 mb-3 shadow-2xl"
                      iconSize={44}
                    />
                    <p className="text-white font-bold text-base">
                      {sourceType === 'audio' ? 'Studio Audio Mode' : 'Camera is Off'}
                    </p>
                    <p className="text-gray-400 text-xs mt-1 max-w-sm">
                      {sourceType === 'audio'
                        ? 'Allow camera access so you can see yourself live on screen.'
                        : 'Turn your camera back on anytime.'}
                    </p>
                    <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void startCameraPreview()}
                        disabled={isRetryingCamera}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold shadow-md cursor-pointer"
                      >
                        <RefreshCw size={13} className={isRetryingCamera ? 'animate-spin' : ''} />
                        {isRetryingCamera ? 'Connecting...' : 'Turn On Camera'}
                      </button>
                      {isScreenBlockedByPolicy && (
                        <a
                          href={window.location.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold backdrop-blur-xs"
                        >
                          <ExternalLink size={13} />
                          Open in New Tab
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Top Overlay Badges */}
            <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none">
              <div className="flex items-center gap-2">
                {isViewingReplay ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-sm text-white text-xs font-extrabold shadow">
                    <Clock size={12} />
                    REPLAY • {formatLiveDuration(focusedStream?.durationSec || 0)}
                  </span>
                ) : (isHostingLive || isViewingLive) ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold shadow">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    LIVE {isHostingLive ? formatLiveDuration(liveSeconds) : ''}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-xs font-bold">
                    <Sparkles size={12} className="text-amber-400" />
                    Preview • {prefs.liveVideoQuality}
                  </span>
                )}

                {isHostingLive && isRecording && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/65 backdrop-blur-sm text-red-300 text-[10px] font-extrabold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                    REC
                  </span>
                )}

                {(isHostingLive || isViewingLive) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-xs font-semibold">
                    <Eye size={12} />
                    {formatViewsCount(focusedViews)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 pointer-events-auto">
                {isViewingReplay && focusedStream && (
                  <button
                    type="button"
                    onClick={() => handleShareReplayToFeed(focusedStream)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full backdrop-blur-sm text-white text-[11px] font-semibold cursor-pointer ${
                      sharedReplayFeedId === focusedStream.id
                        ? 'bg-emerald-600'
                        : 'bg-black/65 hover:bg-black/80'
                    }`}
                    title="Share Replay to News Feed"
                  >
                    <Send size={11} />
                    {sharedReplayFeedId === focusedStream.id ? 'Shared!' : 'Share'}
                  </button>
                )}
                {isViewingReplay && replayObjectUrl && (
                  <a
                    href={replayObjectUrl}
                    download={`${(focusedStream?.title || 'live-replay').replace(/[^a-z0-9-_]+/gi, '_')}.${focusedStream?.recordingMime?.includes('mp4') ? 'mp4' : 'webm'}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/65 hover:bg-black/80 backdrop-blur-sm text-white text-[11px] font-semibold"
                    title="Download Replay"
                  >
                    <Download size={12} />
                    Save
                  </a>
                )}
                {stageFilter !== 'none' && (
                  <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-semibold capitalize pointer-events-none">
                    {stageFilter} filter
                  </span>
                )}
              </div>
            </div>

            {/* Floating Reactions Overlay */}
            {(prefs.liveAllowReactions || isViewingLive) && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                {floatingBursts.map((b) => (
                  <div
                    key={b.key}
                    className="animate-live-float absolute bottom-10"
                    style={{ left: `${b.leftPct}%` }}
                  >
                    <ReactionIcon type={b.type} size={34} className="drop-shadow-lg" />
                  </div>
                ))}
              </div>
            )}

            {/* Quick Controls Overlay (when hosting/previewing) */}
            {!isViewingLive && (
              <div className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full bg-black/65 backdrop-blur-md border border-white/10 max-w-[calc(100%-1rem)]">
                <button
                  type="button"
                  onClick={() => setMicEnabled((v) => !v)}
                  className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                    micEnabled ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-red-600 text-white'
                  }`}
                  title={micEnabled ? 'Mute mic' : 'Unmute mic'}
                >
                  {micEnabled ? <Mic size={17} /> : <MicOff size={17} />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleCamera}
                  className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                    cameraEnabled && sourceType !== 'audio' ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-red-600 text-white'
                  }`}
                  title={cameraEnabled && sourceType !== 'audio' ? 'Turn camera off' : 'Turn camera on'}
                >
                  {cameraEnabled && sourceType !== 'audio' ? <Video size={17} /> : <VideoOff size={17} />}
                </button>
                <button
                  type="button"
                  onClick={() => void (sourceType === 'screen' ? startCameraPreview() : startScreenShare())}
                  className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                    sourceType === 'screen' ? 'bg-blue-600 text-white' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                  title={sourceType === 'screen' ? 'Switch back to camera' : 'Share screen'}
                >
                  <Monitor size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => setMirror((v) => !v)}
                  className={`p-2.5 rounded-full transition-colors cursor-pointer ${
                    mirror ? 'bg-white/25 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'
                  }`}
                  title="Mirror camera"
                >
                  <FlipHorizontal size={17} />
                </button>
              </div>
            )}
          </div>

          {mediaError && !isViewingLive && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
              <div className="flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{mediaError}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 sm:pl-0">
                <button
                  type="button"
                  onClick={() => void startCameraPreview()}
                  disabled={isRetryingCamera}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-200/80 dark:bg-amber-900/70 hover:bg-amber-200 dark:hover:bg-amber-900 font-bold text-[11px] cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw size={12} className={isRetryingCamera ? 'animate-spin' : ''} />
                  Retry Camera
                </button>
                {isScreenBlockedByPolicy && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleCopyAppLink()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-200/70 dark:bg-amber-900/60 hover:bg-amber-200 dark:hover:bg-amber-900 font-bold text-[11px] cursor-pointer"
                    >
                      <Copy size={12} />
                      {copiedUrl ? 'Copied!' : 'Copy Link'}
                    </button>
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px]"
                    >
                      <ExternalLink size={12} />
                      Open in New Tab
                    </a>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Filter Pills + Reaction Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-2.5 shadow-xs">
            {!isViewingLive ? (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[11px] font-bold text-gray-400 px-1.5 uppercase tracking-wider shrink-0">Filter</span>
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      filter === f.id
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-xs font-semibold text-gray-500 px-2">
                {isViewingReplay ? 'Send a reaction:' : 'Send a live reaction:'}
              </span>
            )}

            {(isHostingLive || isViewingLive) && prefs.liveAllowReactions && (
              <div className="flex items-center gap-1">
                {QUICK_REACTIONS.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleReact(type)}
                    className="p-1 rounded-full hover:scale-125 transition-transform cursor-pointer"
                    title={`Send ${type} reaction`}
                  >
                    <ReactionIcon type={type} size={26} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Pre-Live Setup OR Live Chat */}
        <div className="lg:col-span-4 bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col overflow-hidden min-h-[420px]">
          {isHostingLive || isViewingLive ? (
            <>
              <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                    {isViewingReplay ? 'Replay Comments' : 'Live Chat'}
                  </h3>
                  <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
                    <span>{focusedStream?.comments.length || 0} comments</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Eye size={11} />
                      {formatViewsCount(focusedViews)}
                    </span>
                  </p>
                </div>
                {isHostingLive && (
                  <button
                    type="button"
                    disabled={isSavingReplay}
                    onClick={() => void handleEndLive()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white text-xs font-bold shadow cursor-pointer"
                  >
                    <Square size={12} className="fill-current" />
                    {isSavingReplay ? 'Saving...' : 'End Live'}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[340px]">
                {(!focusedStream?.comments || focusedStream.comments.length === 0) ? (
                  <p className="text-center text-xs text-gray-400 py-10">
                    No comments yet. Say hi to start the live chat!
                  </p>
                ) : (
                  focusedStream.comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <Avatar src={c.userAvatar} alt={c.userName} className="w-7 h-7 rounded-full shrink-0 mt-0.5" iconSize={14} />
                      <div className="bg-gray-100 dark:bg-gray-800 rounded-2xl px-3 py-2 text-xs flex-1 min-w-0">
                        <span className="font-bold text-gray-900 dark:text-white mr-1.5">{c.userName}</span>
                        <span className="text-gray-700 dark:text-gray-300 break-words">{c.text}</span>
                      </div>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleSendComment} className="p-3 border-t border-gray-200 dark:border-gray-800 flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={!prefs.liveAllowComments && isHostingLive}
                  placeholder={prefs.liveAllowComments || isViewingLive ? 'Say something live...' : 'Live comments disabled'}
                  className="flex-1 bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-full text-xs text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-red-500/40"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="p-2.5 rounded-full bg-red-600 hover:bg-red-700 disabled:bg-gray-300 dark:disabled:bg-gray-800 text-white cursor-pointer disabled:cursor-not-allowed"
                  title="Send live comment"
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          ) : (
            <div className="p-5 flex-1 flex flex-col gap-4">
              <div>
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Broadcast Setup</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Let friends see what you're up to in real time.</p>
              </div>

              <div className="space-y-3 flex-1">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Live Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="What's happening?"
                    className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-red-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell friends what you are doing..."
                    className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-red-500/40 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Who can watch?</label>
                  <div className="relative">
                    <select
                      value={audience}
                      onChange={(e) => setAudience(e.target.value as 'public' | 'friends' | 'only_me')}
                      className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer"
                    >
                      <option value="public">🌍 Public (Everyone)</option>
                      <option value="friends">👥 Friends Only</option>
                      <option value="only_me">🔒 Only Me</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-gray-600 dark:text-gray-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={autoSavePost}
                    onChange={(e) => setAutoSavePost(e.target.checked)}
                    className="accent-red-600 w-4 h-4 rounded cursor-pointer"
                  />
                  Share a recap post to News Feed when Live ends
                </label>
              </div>

              <button
                type="button"
                onClick={handleGoLive}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Radio size={18} />
                Go Live Now
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Live Now From Other Users (also shown below theater when switching between streams) */}
      {(isHostingLive || isViewingLive) && liveNowSection}

      {/* Past / Ended Live Replays */}
      {pastStreams.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Clock size={17} className="text-gray-400" />
            Recent Live Replays ({pastStreams.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pastStreams.map((s) => {
              const views = Math.max(s.views || 0, s.viewerCount || 0);
              const hostUser = users.find((u) => u.id === s.hostId);
              const hostName = hostUser?.name || s.hostName;
              const hostAvatar = hostUser?.avatar ?? s.hostAvatar;
              return (
                <div
                  key={s.id}
                  onClick={() => handleOpenStream(s.id)}
                  className="group bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col"
                >
                  <div className="relative h-36 bg-gradient-to-br from-slate-800 via-gray-900 to-indigo-950 flex items-center justify-center overflow-hidden">
                    {s.thumbnailUrl ? (
                      <>
                        <img
                          src={s.thumbnailUrl}
                          alt={s.title}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/25" />
                      </>
                    ) : (
                      <Avatar
                        src={hostAvatar}
                        alt={hostName}
                        className="w-16 h-16 rounded-full ring-2 ring-white/40 shadow-lg group-hover:scale-105 transition-transform"
                        iconSize={30}
                      />
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-extrabold uppercase tracking-wider">
                      {s.recordingUrl ? 'REPLAY' : 'ENDED'}
                    </span>
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                      <Eye size={10} /> {views}
                    </span>
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                      {formatLiveDuration(s.durationSec || 0)}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-blue-600 group-hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow">
                      <Play size={11} className="fill-current" /> Watch Replay
                    </span>
                  </div>
                  <div className="p-3.5 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">{s.title}</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {hostName} • {formatViewsCount(views)}
                      </p>
                      <p className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                        {s.audience === 'public' ? <Globe size={10} /> : s.audience === 'friends' ? <Users size={10} /> : <Lock size={10} />}
                        <span>{new Date(s.startedAt).toLocaleString()}</span>
                        <span>• {s.comments.length} comments</span>
                      </p>
                    </div>
                    {canManageLiveStream(s, currentUser) && (
                      confirmDeleteLiveId === s.id ? (
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => handleDeleteLiveOrReplay(e, s.id)}
                            className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-extrabold cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLiveId(null)}
                            className="p-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-500 cursor-pointer"
                            title="Cancel"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteLiveId(s.id);
                          }}
                          title="Delete replay"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                        >
                          <Trash2 size={14} />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
