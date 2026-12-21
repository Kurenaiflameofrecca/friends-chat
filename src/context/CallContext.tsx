import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import { useAuth } from './AuthContext';
import { RTC_CONFIG, RTCSignalBase, rtcSignaling } from '../utils/rtcSignaling';
import { getIncomingRingtoneUrl, getOutgoingRingbackUrl } from '../utils/ringtone';

export type CallType = 'audio' | 'video';
export type CallStatus = 'idle' | 'calling' | 'ringing' | 'connected';

export interface CallPeer {
  id: string;
  name: string;
  avatar: string;
  isOnline?: boolean;
}

type SignalMessage =
  | {
      type: 'call-invite';
      signalId?: string;
      callId: string;
      conversationId: string;
      callType: CallType;
      fromUser: CallPeer;
      toUserId: string;
      sdp: RTCSessionDescriptionInit | null;
      sentAt: number;
    }
  | {
      type: 'call-answer';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      sdp: RTCSessionDescriptionInit | null;
      sentAt: number;
    }
  | {
      type: 'call-renegotiate';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      sdp: RTCSessionDescriptionInit;
      sentAt: number;
    }
  | {
      type: 'call-renegotiate-answer';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      sdp: RTCSessionDescriptionInit;
      sentAt: number;
    }
  | {
      type: 'call-ice';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      candidate: RTCIceCandidateInit;
      sentAt: number;
    }
  | {
      type: 'call-reject';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      sentAt: number;
    }
  | {
      type: 'call-end';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      sentAt: number;
    }
  | {
      type: 'call-media-state';
      signalId?: string;
      callId: string;
      fromUserId: string;
      toUserId: string;
      isMuted: boolean;
      isCameraOff: boolean;
      sentAt: number;
    };

export type ScreenShareIssue = 'none' | 'policy' | 'cancelled' | 'unsupported';

interface CallContextType {
  callStatus: CallStatus;
  callType: CallType;
  callId: string | null;
  conversationId: string | null;
  peerUser: CallPeer | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMediaConnected: boolean;
  isMuted: boolean;
  isCameraOff: boolean;
  cameraFacing: 'user' | 'environment';
  isSwitchingCamera: boolean;
  peerMuted: boolean;
  peerCameraOff: boolean;
  isScreenSharing: boolean;
  isWhiteboardSharing: boolean;
  isEmbeddedFrame: boolean;
  screenShareIssue: ScreenShareIssue;
  isMinimized: boolean;
  callDuration: number;
  ringRemainingSec: number;
  isRingtoneBlocked: boolean;
  callEndedNotice: string;
  mediaNotice: string;
  startCall: (peer: CallPeer, type: CallType, conversationId: string) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleCamera: () => Promise<void>;
  switchCamera: () => Promise<void>;
  retryMedia: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  startWhiteboardMode: () => void;
  attachWhiteboardStream: (stream: MediaStream) => Promise<void>;
  stopScreenShare: () => void;
  setIsMinimized: (minimized: boolean) => void;
  unlockRingtoneSound: () => void;
  clearCallEndedNotice: () => void;
  clearMediaNotice: () => void;
}

const CallContext = createContext<CallContextType | undefined>(undefined);

function formatCallDurationText(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, isAuthenticated, sendMessage, startConversation } = useAuth();

  const [callStatus, setCallStatus] = useState<CallStatus>('idle');
  const [callType, setCallType] = useState<CallType>('video');
  const [callId, setCallId] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [peerUser, setPeerUser] = useState<CallPeer | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMediaConnected, setIsMediaConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const [peerMuted, setPeerMuted] = useState(false);
  const [peerCameraOff, setPeerCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isWhiteboardSharing, setIsWhiteboardSharing] = useState(false);
  const [screenShareIssue, setScreenShareIssue] = useState<ScreenShareIssue>('none');
  const [isMinimized, setIsMinimized] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [ringRemainingSec, setRingRemainingSec] = useState(30);
  const [isRingtoneBlocked, setIsRingtoneBlocked] = useState(false);
  const [callEndedNotice, setCallEndedNotice] = useState('');
  const [mediaNotice, setMediaNotice] = useState('');

  const isEmbeddedFrame = typeof window !== 'undefined' && window.self !== window.top;

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const finishedCallIdsRef = useRef<Set<string>>(new Set());
  const ringIntervalRef = useRef<number | null>(null);
  const vibrateIntervalRef = useRef<number | null>(null);
  const inviteRetryIntervalRef = useRef<number | null>(null);
  const callTimeoutRef = useRef<number | null>(null);
  const ringCountdownIntervalRef = useRef<number | null>(null);
  const endedNoticeTimeoutRef = useRef<number | null>(null);
  const activeInviteRef = useRef<Extract<SignalMessage, { type: 'call-invite' }> | null>(null);
  const ringAudioCtxRef = useRef<AudioContext | null>(null);
  const ringAudioElRef = useRef<HTMLAudioElement | null>(null);
  const durationIntervalRef = useRef<number | null>(null);
  const isInitiatorRef = useRef(false);
  const hasLoggedCallRef = useRef(false);
  const cameraFacingRef = useRef<'user' | 'environment'>('user');

  // Refs synced to latest state for async signaling handlers
  const statusRef = useRef<CallStatus>('idle');
  const callIdRef = useRef<string | null>(null);
  const callTypeRef = useRef<CallType>('video');
  const convIdRef = useRef<string | null>(null);
  const peerRef = useRef<CallPeer | null>(null);
  const durationRef = useRef<number>(0);
  const currentUserIdRef = useRef<string>(currentUser.id);
  const isMutedRef = useRef(false);
  const isCameraOffRef = useRef(false);

  useEffect(() => {
    statusRef.current = callStatus;
    rtcSignaling.setActiveCallMode(callStatus !== 'idle');
  }, [callStatus]);
  useEffect(() => {
    callIdRef.current = callId;
    rtcSignaling.setActiveCallId(callId);
  }, [callId]);
  useEffect(() => {
    callTypeRef.current = callType;
  }, [callType]);
  useEffect(() => {
    convIdRef.current = conversationId;
  }, [conversationId]);
  useEffect(() => {
    peerRef.current = peerUser;
  }, [peerUser]);
  useEffect(() => {
    durationRef.current = callDuration;
  }, [callDuration]);
  useEffect(() => {
    currentUserIdRef.current = currentUser.id;
  }, [currentUser.id]);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    isCameraOffRef.current = isCameraOff;
  }, [isCameraOff]);

  // Keep shared WebSocket + HTTP signaling active whenever user is signed in
  useEffect(() => {
    if (isAuthenticated && currentUser.id) {
      rtcSignaling.start(currentUser.id);
    } else {
      rtcSignaling.stop();
    }
  }, [isAuthenticated, currentUser.id]);

  const showCallEndedNotice = useCallback((message: string) => {
    if (endedNoticeTimeoutRef.current !== null) {
      window.clearTimeout(endedNoticeTimeoutRef.current);
    }
    setCallEndedNotice(message);
    endedNoticeTimeoutRef.current = window.setTimeout(() => {
      setCallEndedNotice('');
      endedNoticeTimeoutRef.current = null;
    }, 4500);
  }, []);

  const unlockAudioContext = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ringAudioCtxRef.current || ringAudioCtxRef.current.state === 'closed') {
        ringAudioCtxRef.current = new AudioCtx();
      }
      if (ringAudioCtxRef.current.state === 'suspended') {
        void ringAudioCtxRef.current.resume().catch(() => {});
      }
      return ringAudioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  // Pre-create & unlock audio engine on first user tap/key anywhere on the page so incoming calls ring aloud
  useEffect(() => {
    if (typeof Audio !== 'undefined' && !ringAudioElRef.current) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.85;
      ringAudioElRef.current = el;
    }

    const handleUserGesture = () => {
      unlockAudioContext();
      const el = ringAudioElRef.current;
      if (el && statusRef.current === 'ringing' && el.paused) {
        el.src = getIncomingRingtoneUrl();
        el.volume = 0.85;
        void el
          .play()
          .then(() => setIsRingtoneBlocked(false))
          .catch(() => {});
      }
    };

    window.addEventListener('pointerdown', handleUserGesture, { passive: true });
    window.addEventListener('touchstart', handleUserGesture, { passive: true });
    window.addEventListener('keydown', handleUserGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('touchstart', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };
  }, [unlockAudioContext]);

  const stopRingTone = useCallback(() => {
    if (ringIntervalRef.current !== null) {
      window.clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (vibrateIntervalRef.current !== null) {
      window.clearInterval(vibrateIntervalRef.current);
      vibrateIntervalRef.current = null;
    }
    if (ringAudioElRef.current) {
      try {
        ringAudioElRef.current.pause();
        ringAudioElRef.current.currentTime = 0;
      } catch {
        // Ignore audio pause error
      }
    }
    try {
      navigator.vibrate?.(0);
    } catch {
      // Ignore vibrate API unavailability
    }
    setIsRingtoneBlocked(false);
  }, []);

  const playWebAudioRingBurst = useCallback(
    async (incoming: boolean): Promise<boolean> => {
      try {
        const ctx = unlockAudioContext();
        if (!ctx) return false;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        if (ctx.state !== 'running') return false;

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        if (incoming) {
          osc.frequency.setValueAtTime(659.25, now);
          osc.frequency.setValueAtTime(830.61, now + 0.14);
          osc.frequency.setValueAtTime(987.77, now + 0.28);
          osc.frequency.setValueAtTime(1318.51, now + 0.42);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.78);
        } else {
          osc.frequency.setValueAtTime(440, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.98);
        }
        return true;
      } catch {
        return false;
      }
    },
    [unlockAudioContext]
  );

  const startRingtonePlayback = useCallback(
    (incoming: boolean) => {
      stopRingTone();

      const el = ringAudioElRef.current;
      if (el) {
        try {
          el.src = incoming ? getIncomingRingtoneUrl() : getOutgoingRingbackUrl();
          el.loop = true;
          el.volume = incoming ? 0.9 : 0.75;
          el.currentTime = 0;
          void el
            .play()
            .then(() => {
              setIsRingtoneBlocked(false);
            })
            .catch(async () => {
              // Fall back to WebAudio chime if HTMLAudio playback failed
              const webAudioOk = await playWebAudioRingBurst(incoming);
              if (webAudioOk) {
                setIsRingtoneBlocked(false);
                if (ringIntervalRef.current !== null) window.clearInterval(ringIntervalRef.current);
                ringIntervalRef.current = window.setInterval(() => {
                  void playWebAudioRingBurst(incoming);
                }, 2500);
              } else {
                setIsRingtoneBlocked(true);
              }
            });
        } catch {
          void playWebAudioRingBurst(incoming).then((ok) => setIsRingtoneBlocked(!ok));
        }
      } else {
        void playWebAudioRingBurst(incoming);
        ringIntervalRef.current = window.setInterval(() => {
          void playWebAudioRingBurst(incoming);
        }, 2500);
      }

      if (incoming) {
        try {
          navigator.vibrate?.([260, 140, 260]);
          vibrateIntervalRef.current = window.setInterval(() => {
            if (statusRef.current === 'ringing') {
              navigator.vibrate?.([260, 140, 260]);
            }
          }, 2600);
        } catch {
          // Ignore vibrate unsupported
        }
      }
    },
    [playWebAudioRingBurst, stopRingTone]
  );

  const unlockRingtoneSound = useCallback(() => {
    unlockAudioContext();
    if (statusRef.current === 'calling' || statusRef.current === 'ringing') {
      startRingtonePlayback(statusRef.current === 'ringing');
    }
  }, [startRingtonePlayback, unlockAudioContext]);

  useEffect(() => {
    stopRingTone();
    if (callStatus === 'calling' || callStatus === 'ringing') {
      startRingtonePlayback(callStatus === 'ringing');
    }
    return stopRingTone;
  }, [callStatus, startRingtonePlayback, stopRingTone]);

  useEffect(() => {
    if (durationIntervalRef.current !== null) {
      window.clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (callStatus === 'connected') {
      setCallDuration(0);
      durationIntervalRef.current = window.setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (durationIntervalRef.current !== null) {
        window.clearInterval(durationIntervalRef.current);
        durationIntervalRef.current = null;
      }
    };
  }, [callStatus]);

  const sendSignal = useCallback((msg: SignalMessage, options?: { keepalive?: boolean }) => {
    rtcSignaling.send(msg as unknown as RTCSignalBase, options);
  }, []);

  const sendTerminalSignal = useCallback(
    (type: 'call-end' | 'call-reject', targetCallId: string, toUserId: string) => {
      if (!targetCallId || !toUserId) return;
      const fromUserId = currentUserIdRef.current;
      const fire = () => {
        sendSignal(
          {
            type,
            signalId: `term_${type}_${targetCallId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            callId: targetCallId,
            fromUserId,
            toUserId,
            sentAt: Date.now(),
          },
          { keepalive: true }
        );
      };
      // Send immediately + two quick retries so cellular packet loss never leaves the other device stuck
      fire();
      window.setTimeout(fire, 600);
      window.setTimeout(fire, 1500);
    },
    [sendSignal]
  );

  // If user closes or refreshes the tab during an active call, notify the peer immediately
  useEffect(() => {
    const handleUnload = () => {
      if (statusRef.current !== 'idle' && callIdRef.current && peerRef.current) {
        sendSignal(
          {
            type: statusRef.current === 'ringing' ? 'call-reject' : 'call-end',
            signalId: `unload_${callIdRef.current}_${Date.now()}`,
            callId: callIdRef.current,
            fromUserId: currentUserIdRef.current,
            toUserId: peerRef.current.id,
            sentAt: Date.now(),
          },
          { keepalive: true }
        );
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [sendSignal]);

  const cleanupMediaAndRtc = useCallback(() => {
    stopRingTone();
    if (inviteRetryIntervalRef.current !== null) {
      window.clearInterval(inviteRetryIntervalRef.current);
      inviteRetryIntervalRef.current = null;
    }
    if (callTimeoutRef.current !== null) {
      window.clearTimeout(callTimeoutRef.current);
      callTimeoutRef.current = null;
    }
    if (ringCountdownIntervalRef.current !== null) {
      window.clearInterval(ringCountdownIntervalRef.current);
      ringCountdownIntervalRef.current = null;
    }
    activeInviteRef.current = null;
    if (durationIntervalRef.current !== null) {
      window.clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // Ignore close errors
      }
      pcRef.current = null;
    }
    pendingOfferRef.current = null;
    pendingIceRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setIsMediaConnected(false);
    setIsMuted(false);
    setIsCameraOff(false);
    setCameraFacing('user');
    cameraFacingRef.current = 'user';
    setIsSwitchingCamera(false);
    setPeerMuted(false);
    setPeerCameraOff(false);
    setIsScreenSharing(false);
    setIsWhiteboardSharing(false);
    setScreenShareIssue('none');
    setIsMinimized(false);
    setMediaNotice('');
  }, [stopRingTone]);

  const resetCallState = useCallback(() => {
    if (callIdRef.current) {
      finishedCallIdsRef.current.add(callIdRef.current);
    }
    statusRef.current = 'idle';
    callIdRef.current = null;
    peerRef.current = null;
    rtcSignaling.setActiveCallId(null);
    rtcSignaling.setActiveCallMode(false);
    cleanupMediaAndRtc();
    setCallStatus('idle');
    setCallId(null);
    setConversationId(null);
    setPeerUser(null);
    setCallDuration(0);
    isInitiatorRef.current = false;
  }, [cleanupMediaAndRtc]);

  const logCallMessage = useCallback(
    (outcome: 'ended' | 'missed' | 'declined') => {
      if (hasLoggedCallRef.current) return;
      const activeConvId = convIdRef.current;
      if (!activeConvId) return;
      hasLoggedCallRef.current = true;

      const label = callTypeRef.current === 'video' ? '📹 Video call' : '📞 Audio call';
      const detail =
        outcome === 'ended'
          ? formatCallDurationText(durationRef.current)
          : outcome === 'declined'
          ? 'Declined'
          : 'No answer';
      sendMessage(activeConvId, `${label} • ${detail}`);
    },
    [sendMessage]
  );

  const acquireMedia = useCallback(async (type: CallType): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setIsMuted(true);
      if (type === 'video') setIsCameraOff(true);
      setMediaNotice(
        isEmbeddedFrame
          ? 'Camera/microphone access is blocked in this embedded preview frame. Open in a new tab to talk live.'
          : 'Browser media devices unavailable. Continuing in listen-only mode.'
      );
      return null;
    }
    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: type === 'video' ? { facingMode: { ideal: cameraFacingRef.current }, width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      });
      setIsMuted(stream.getAudioTracks().length === 0);
      setIsCameraOff(type !== 'video' || stream.getVideoTracks().length === 0);
      setMediaNotice('');
      return stream;
    } catch {
      if (type === 'video') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: false,
          });
          setIsMuted(false);
          setIsCameraOff(true);
          setMediaNotice('Camera unavailable or blocked — connected with microphone only.');
          return audioOnly;
        } catch {
          setIsCameraOff(true);
          setIsMuted(true);
          setMediaNotice('Camera & microphone access was blocked. Allow browser permissions and tap Retry.');
          return null;
        }
      }
      setIsMuted(true);
      setMediaNotice('Microphone access was blocked. Allow mic permission and tap Retry to speak.');
      return null;
    }
  }, [isEmbeddedFrame]);

  const renegotiateConnection = useCallback(
    async (activeCallId: string, targetPeerId: string) => {
      const pc = pcRef.current;
      if (!pc || pc.signalingState !== 'stable') return;
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const sdp = pc.localDescription
          ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
          : offer;
        sendSignal({
          type: 'call-renegotiate',
          callId: activeCallId,
          fromUserId: currentUserIdRef.current,
          toUserId: targetPeerId,
          sdp,
          sentAt: Date.now(),
        });
      } catch {
        // Ignore transient renegotiation failure
      }
    },
    [sendSignal]
  );

  const createPeerConnection = useCallback(
    (activeCallId: string, targetPeerId: string, stream: MediaStream | null, asOfferer: boolean) => {
      if (typeof RTCPeerConnection === 'undefined') return null;
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (asOfferer) {
        // Offerer establishes one audio + one video transceiver upfront so mid-call toggles or asymmetric permissions never cause m-line mismatch
        const audioTrack = stream?.getAudioTracks()[0] || null;
        const videoTrack = stream?.getVideoTracks()[0] || null;
        if (audioTrack && stream) {
          pc.addTrack(audioTrack, stream);
        } else {
          pc.addTransceiver('audio', { direction: 'sendrecv' });
        }
        if (videoTrack && stream) {
          pc.addTrack(videoTrack, stream);
        } else {
          pc.addTransceiver('video', { direction: 'sendrecv' });
        }
      }

      const incomingStream = new MediaStream();
      const emitRemoteRefresh = () => {
        setRemoteStream(new MediaStream(incomingStream.getTracks()));
      };

      pc.ontrack = (event) => {
        if (event.track) {
          const alreadyAdded = incomingStream.getTracks().some((t) => t.id === event.track.id);
          if (!alreadyAdded) {
            incomingStream.addTrack(event.track);
          }
          event.track.onunmute = emitRemoteRefresh;
          event.track.onended = emitRemoteRefresh;
        }
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((t) => {
            if (!incomingStream.getTracks().some((x) => x.id === t.id)) {
              incomingStream.addTrack(t);
              t.onunmute = emitRemoteRefresh;
              t.onended = emitRemoteRefresh;
            }
          });
        }
        emitRemoteRefresh();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            type: 'call-ice',
            callId: activeCallId,
            fromUserId: currentUserIdRef.current,
            toUserId: targetPeerId,
            candidate: event.candidate.toJSON(),
            sentAt: Date.now(),
          });
        }
      };

      const handleStateSync = () => {
        const iceState = pc.iceConnectionState;
        const connState = pc.connectionState;
        if (
          iceState === 'connected' ||
          iceState === 'completed' ||
          connState === 'connected'
        ) {
          setIsMediaConnected(true);
          sendSignal({
            type: 'call-media-state',
            callId: activeCallId,
            fromUserId: currentUserIdRef.current,
            toUserId: targetPeerId,
            isMuted: isMutedRef.current,
            isCameraOff: isCameraOffRef.current,
            sentAt: Date.now(),
          });
        } else if (iceState === 'disconnected' || connState === 'disconnected') {
          setIsMediaConnected(false);
        } else if (iceState === 'failed' || connState === 'failed') {
          setIsMediaConnected(false);
          if (typeof pc.restartIce === 'function') {
            pc.restartIce();
          }
          if (isInitiatorRef.current) {
            void renegotiateConnection(activeCallId, targetPeerId);
          }
        }
      };

      pc.oniceconnectionstatechange = handleStateSync;
      pc.onconnectionstatechange = handleStateSync;

      pcRef.current = pc;
      return pc;
    },
    [renegotiateConnection, sendSignal]
  );

  // Periodically re-send invite + live 30s countdown + auto-end when unanswered on both caller & callee sides
  useEffect(() => {
    if (inviteRetryIntervalRef.current !== null) {
      window.clearInterval(inviteRetryIntervalRef.current);
      inviteRetryIntervalRef.current = null;
    }
    if (callTimeoutRef.current !== null) {
      window.clearTimeout(callTimeoutRef.current);
      callTimeoutRef.current = null;
    }
    if (ringCountdownIntervalRef.current !== null) {
      window.clearInterval(ringCountdownIntervalRef.current);
      ringCountdownIntervalRef.current = null;
    }

    if (callStatus === 'calling' && isInitiatorRef.current) {
      const CALL_RING_TIMEOUT_SEC = 30;
      setRingRemainingSec(CALL_RING_TIMEOUT_SEC);

      ringCountdownIntervalRef.current = window.setInterval(() => {
        setRingRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);

      inviteRetryIntervalRef.current = window.setInterval(() => {
        if (statusRef.current === 'calling' && activeInviteRef.current) {
          sendSignal({ ...activeInviteRef.current, sentAt: Date.now() });
        }
      }, 3000);

      callTimeoutRef.current = window.setTimeout(() => {
        if (statusRef.current === 'calling' && callIdRef.current && peerRef.current) {
          const targetName = peerRef.current.name;
          const activeKind = callTypeRef.current === 'video' ? 'video call' : 'audio call';
          sendTerminalSignal('call-end', callIdRef.current, peerRef.current.id);
          logCallMessage('missed');
          resetCallState();
          showCallEndedNotice(`${targetName} did not answer — ${activeKind} ended automatically.`);
        }
      }, CALL_RING_TIMEOUT_SEC * 1000);
    } else if (callStatus === 'ringing') {
      const CALLEE_RING_TIMEOUT_SEC = 33;
      setRingRemainingSec(CALLEE_RING_TIMEOUT_SEC);

      ringCountdownIntervalRef.current = window.setInterval(() => {
        setRingRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);

      callTimeoutRef.current = window.setTimeout(() => {
        if (statusRef.current === 'ringing') {
          const callerName = peerRef.current?.name || 'Caller';
          resetCallState();
          showCallEndedNotice(`Missed call from ${callerName}.`);
        }
      }, CALLEE_RING_TIMEOUT_SEC * 1000);
    }

    return () => {
      if (inviteRetryIntervalRef.current !== null) {
        window.clearInterval(inviteRetryIntervalRef.current);
        inviteRetryIntervalRef.current = null;
      }
      if (callTimeoutRef.current !== null) {
        window.clearTimeout(callTimeoutRef.current);
        callTimeoutRef.current = null;
      }
      if (ringCountdownIntervalRef.current !== null) {
        window.clearInterval(ringCountdownIntervalRef.current);
        ringCountdownIntervalRef.current = null;
      }
    };
  }, [callStatus, logCallMessage, resetCallState, sendSignal, sendTerminalSignal, showCallEndedNotice]);

  // Incoming signaling listener across WebSocket, HTTP polling, and browser tabs
  useEffect(() => {
    const handleSignal = async (raw: RTCSignalBase) => {
      const msg = raw as unknown as SignalMessage;
      if (!msg || !isAuthenticated) return;
      const myId = currentUserIdRef.current;

      if (msg.type === 'call-invite') {
        if (msg.toUserId !== myId) return;
        if (finishedCallIdsRef.current.has(msg.callId)) return;
        if (callIdRef.current === msg.callId) return;
        if (statusRef.current !== 'idle') {
          sendSignal({
            type: 'call-reject',
            callId: msg.callId,
            fromUserId: myId,
            toUserId: msg.fromUser.id,
            sentAt: Date.now(),
          });
          return;
        }

        const ensuredConvId = msg.conversationId || startConversation(msg.fromUser.id);
        hasLoggedCallRef.current = false;
        isInitiatorRef.current = false;
        pendingOfferRef.current = msg.sdp;
        pendingIceRef.current = [];
        setIsMediaConnected(false);
        setCallId(msg.callId);
        setCallType(msg.callType);
        setConversationId(ensuredConvId);
        setPeerUser(msg.fromUser);
        setIsCameraOff(msg.callType === 'audio');
        setPeerCameraOff(msg.callType === 'audio');
        setCallStatus('ringing');
      } else if (msg.type === 'call-answer') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        activeInviteRef.current = null;
        if (pcRef.current && msg.sdp && pcRef.current.signalingState !== 'closed') {
          try {
            if (pcRef.current.signalingState === 'have-local-offer') {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              for (const ice of pendingIceRef.current) {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
              }
              pendingIceRef.current = [];
            }
          } catch {
            // Ignore SDP race errors
          }
        }
        setCallStatus('connected');
      } else if (msg.type === 'call-renegotiate') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        const pc = pcRef.current;
        if (pc && msg.sdp && pc.signalingState !== 'closed') {
          try {
            if (pc.signalingState !== 'stable') {
              if (!isInitiatorRef.current) {
                await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
              } else {
                return;
              }
            }
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            for (const ice of pendingIceRef.current) {
              await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
            }
            pendingIceRef.current = [];
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            const answerSdp = pc.localDescription
              ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
              : answer;
            sendSignal({
              type: 'call-renegotiate-answer',
              callId: msg.callId,
              fromUserId: myId,
              toUserId: msg.fromUserId,
              sdp: answerSdp,
              sentAt: Date.now(),
            });
          } catch {
            // Ignore renegotiate race errors
          }
        }
      } else if (msg.type === 'call-renegotiate-answer') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        if (pcRef.current && msg.sdp && pcRef.current.signalingState === 'have-local-offer') {
          try {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          } catch {
            // Ignore renegotiate answer race errors
          }
        }
      } else if (msg.type === 'call-ice') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        if (pcRef.current && pcRef.current.remoteDescription && pcRef.current.signalingState !== 'closed') {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {
            // Ignore stale ICE
          }
        } else {
          pendingIceRef.current.push(msg.candidate);
        }
      } else if (msg.type === 'call-reject') {
        if (msg.toUserId !== myId) return;
        const alreadyFinished = finishedCallIdsRef.current.has(msg.callId);
        finishedCallIdsRef.current.add(msg.callId);
        if (msg.callId !== callIdRef.current) return;
        if (alreadyFinished && statusRef.current === 'idle') return;
        const peerName = peerRef.current?.name || 'User';
        if (isInitiatorRef.current) {
          logCallMessage('declined');
        }
        resetCallState();
        showCallEndedNotice(`${peerName} declined the call.`);
      } else if (msg.type === 'call-end') {
        if (msg.toUserId !== myId) return;
        const alreadyFinished = finishedCallIdsRef.current.has(msg.callId);
        finishedCallIdsRef.current.add(msg.callId);
        if (msg.callId !== callIdRef.current) return;
        if (alreadyFinished && statusRef.current === 'idle') return;
        const wasRinging = statusRef.current === 'ringing';
        const peerName = peerRef.current?.name || 'Caller';
        if (isInitiatorRef.current && statusRef.current === 'connected') {
          logCallMessage('ended');
        }
        resetCallState();
        if (wasRinging) {
          showCallEndedNotice(`Missed call from ${peerName}.`);
        } else {
          showCallEndedNotice(`Call ended.`);
        }
      } else if (msg.type === 'call-media-state') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        setPeerMuted(msg.isMuted);
        setPeerCameraOff(msg.isCameraOff);
      }
    };

    return rtcSignaling.subscribe((msg) => {
      void handleSignal(msg);
    });
  }, [isAuthenticated, logCallMessage, resetCallState, sendSignal, showCallEndedNotice, startConversation]);

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType, convId: string) => {
      if (statusRef.current !== 'idle') return;
      unlockAudioContext();
      startRingtonePlayback(false);

      const newCallId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      hasLoggedCallRef.current = false;
      isInitiatorRef.current = true;
      pendingIceRef.current = [];
      pendingOfferRef.current = null;
      activeInviteRef.current = null;
      setIsMediaConnected(false);

      callIdRef.current = newCallId;
      statusRef.current = 'calling';
      setCallId(newCallId);
      setCallType(type);
      setConversationId(convId);
      setPeerUser(peer);
      setIsMuted(false);
      setIsCameraOff(type === 'audio');
      setPeerMuted(false);
      setPeerCameraOff(type === 'audio');
      setCallStatus('calling');

      const stream = await acquireMedia(type);
      if (callIdRef.current !== newCallId || statusRef.current !== 'calling') {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (stream) {
        localStreamRef.current = stream;
        setLocalStream(stream);
      }

      const pc = createPeerConnection(newCallId, peer.id, stream, true);
      let sdp: RTCSessionDescriptionInit | null = null;
      if (pc) {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sdp = pc.localDescription
            ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            : offer;
        } catch {
          sdp = null;
        }
      }

      const invitePayload: Extract<SignalMessage, { type: 'call-invite' }> = {
        type: 'call-invite',
        callId: newCallId,
        conversationId: convId,
        callType: type,
        fromUser: {
          id: currentUser.id,
          name: currentUser.name,
          avatar: currentUser.avatar,
          isOnline: currentUser.isOnline,
        },
        toUserId: peer.id,
        sdp,
        sentAt: Date.now(),
      };
      activeInviteRef.current = invitePayload;
      sendSignal(invitePayload);
    },
    [acquireMedia, createPeerConnection, currentUser, sendSignal, startRingtonePlayback, unlockAudioContext]
  );

  const acceptCall = useCallback(async () => {
    if (statusRef.current !== 'ringing' || !callIdRef.current || !peerRef.current) return;
    unlockAudioContext();

    const activeCallId = callIdRef.current;
    const activePeer = peerRef.current;
    const activeType = callTypeRef.current;

    const stream = await acquireMedia(activeType);
    if (callIdRef.current !== activeCallId || statusRef.current !== 'ringing') {
      stream?.getTracks().forEach((t) => t.stop());
      return;
    }

    if (stream) {
      localStreamRef.current = stream;
      setLocalStream(stream);
    }

    const pc = createPeerConnection(activeCallId, activePeer.id, stream, false);
    let answerSdp: RTCSessionDescriptionInit | null = null;

    if (pc && pendingOfferRef.current) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));

        // Bind local audio/video tracks directly onto the negotiated Unified Plan transceivers
        const audioTrack = stream?.getAudioTracks()[0] || null;
        const videoTrack = stream?.getVideoTracks()[0] || null;
        const transceivers = pc.getTransceivers();

        let boundAudio = false;
        let boundVideo = false;

        for (const t of transceivers) {
          const kind = t.receiver.track?.kind;
          if (kind === 'audio' && !boundAudio) {
            boundAudio = true;
            if (audioTrack) {
              await t.sender.replaceTrack(audioTrack).catch(() => {});
              t.direction = 'sendrecv';
            } else {
              t.direction = 'recvonly';
            }
          } else if (kind === 'video' && !boundVideo) {
            boundVideo = true;
            if (videoTrack) {
              await t.sender.replaceTrack(videoTrack).catch(() => {});
              t.direction = 'sendrecv';
            } else {
              t.direction = 'recvonly';
            }
          }
        }

        if (stream) {
          if (audioTrack && !boundAudio) pc.addTrack(audioTrack, stream);
          if (videoTrack && !boundVideo) pc.addTrack(videoTrack, stream);
        }

        for (const ice of pendingIceRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
        }
        pendingIceRef.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        answerSdp = pc.localDescription
          ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
          : answer;
      } catch {
        answerSdp = null;
      }
    }

    setCallStatus('connected');
    sendSignal({
      type: 'call-answer',
      callId: activeCallId,
      fromUserId: currentUser.id,
      toUserId: activePeer.id,
      sdp: answerSdp,
      sentAt: Date.now(),
    });
    sendSignal({
      type: 'call-media-state',
      callId: activeCallId,
      fromUserId: currentUser.id,
      toUserId: activePeer.id,
      isMuted: !stream || stream.getAudioTracks().length === 0,
      isCameraOff: activeType === 'audio' || !stream || stream.getVideoTracks().length === 0,
      sentAt: Date.now(),
    });
  }, [acquireMedia, createPeerConnection, currentUser.id, sendSignal, unlockAudioContext]);

  const declineCall = useCallback(() => {
    if (callIdRef.current && peerRef.current) {
      sendTerminalSignal('call-reject', callIdRef.current, peerRef.current.id);
    }
    resetCallState();
  }, [resetCallState, sendTerminalSignal]);

  const endCall = useCallback(() => {
    const activeStatus = statusRef.current;
    if (callIdRef.current && peerRef.current) {
      sendTerminalSignal('call-end', callIdRef.current, peerRef.current.id);
    }

    if (activeStatus === 'connected') {
      logCallMessage('ended');
    } else if (activeStatus === 'calling' && isInitiatorRef.current) {
      logCallMessage('missed');
    }

    resetCallState();
  }, [logCallMessage, resetCallState, sendTerminalSignal]);

  const retryMedia = useCallback(async () => {
    const activeType = callTypeRef.current;
    const fresh = await acquireMedia(activeType);
    if (!fresh) return;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    localStreamRef.current = fresh;
    setLocalStream(fresh);

    const audioTrack = fresh.getAudioTracks()[0] || null;
    const videoTrack = fresh.getVideoTracks()[0] || null;
    const nextMuted = !audioTrack;
    const nextCameraOff = !videoTrack;
    setIsMuted(nextMuted);
    setIsCameraOff(nextCameraOff);

    const pc = pcRef.current;
    if (pc && pc.signalingState !== 'closed') {
      let needsRenegotiate = false;
      const transceivers = pc.getTransceivers();

      const audioTrans = transceivers.find(
        (t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio'
      );
      if (audioTrack) {
        if (audioTrans) {
          await audioTrans.sender.replaceTrack(audioTrack).catch(() => {});
          if (audioTrans.direction !== 'sendrecv') {
            audioTrans.direction = 'sendrecv';
            needsRenegotiate = true;
          }
        } else {
          pc.addTrack(audioTrack, fresh);
          needsRenegotiate = true;
        }
      }

      const videoTrans = transceivers.find(
        (t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video'
      );
      if (videoTrack) {
        if (videoTrans) {
          await videoTrans.sender.replaceTrack(videoTrack).catch(() => {});
          if (videoTrans.direction !== 'sendrecv') {
            videoTrans.direction = 'sendrecv';
            needsRenegotiate = true;
          }
        } else {
          pc.addTrack(videoTrack, fresh);
          needsRenegotiate = true;
        }
      }

      if (needsRenegotiate && callIdRef.current && peerRef.current) {
        await renegotiateConnection(callIdRef.current, peerRef.current.id);
      }
    }

    if (callIdRef.current && peerRef.current) {
      sendSignal({
        type: 'call-media-state',
        callId: callIdRef.current,
        fromUserId: currentUser.id,
        toUserId: peerRef.current.id,
        isMuted: nextMuted,
        isCameraOff: nextCameraOff,
        sentAt: Date.now(),
      });
    }
  }, [acquireMedia, currentUser.id, renegotiateConnection, sendSignal]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (isMuted && (!stream || stream.getAudioTracks().length === 0)) {
      void retryMedia();
      return;
    }
    const nextMuted = !isMuted;
    if (stream) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
    setIsMuted(nextMuted);
    if (callIdRef.current && peerRef.current) {
      sendSignal({
        type: 'call-media-state',
        callId: callIdRef.current,
        fromUserId: currentUser.id,
        toUserId: peerRef.current.id,
        isMuted: nextMuted,
        isCameraOff,
        sentAt: Date.now(),
      });
    }
  }, [currentUser.id, isCameraOff, isMuted, retryMedia, sendSignal]);

  const toggleCamera = useCallback(async () => {
    const nextCameraOff = !isCameraOff;
    const stream = localStreamRef.current;

    if (!nextCameraOff && (!stream || stream.getVideoTracks().length === 0)) {
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: cameraFacingRef.current }, width: { ideal: 1280 }, height: { ideal: 720 } },
          });
          const newTrack = camStream.getVideoTracks()[0];
          if (newTrack) {
            const updatedStream = stream
              ? new MediaStream([...stream.getTracks(), newTrack])
              : camStream;
            localStreamRef.current = updatedStream;
            setLocalStream(updatedStream);
            setCallType('video');
            if (pcRef.current) {
              const videoTrans = pcRef.current
                .getTransceivers()
                .find((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
              if (videoTrans) {
                await videoTrans.sender.replaceTrack(newTrack);
                if (videoTrans.direction !== 'sendrecv') {
                  videoTrans.direction = 'sendrecv';
                  if (callIdRef.current && peerRef.current) {
                    await renegotiateConnection(callIdRef.current, peerRef.current.id);
                  }
                }
              } else {
                pcRef.current.addTrack(newTrack, updatedStream);
                if (callIdRef.current && peerRef.current) {
                  await renegotiateConnection(callIdRef.current, peerRef.current.id);
                }
              }
            }
          }
          setIsCameraOff(false);
          setMediaNotice('');
        } catch {
          setMediaNotice('Could not turn on camera. Check browser camera permissions.');
          return;
        }
      }
    } else if (stream) {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = !nextCameraOff;
      });
      setIsCameraOff(nextCameraOff);
    } else {
      setIsCameraOff(nextCameraOff);
    }

    if (callIdRef.current && peerRef.current) {
      sendSignal({
        type: 'call-media-state',
        callId: callIdRef.current,
        fromUserId: currentUser.id,
        toUserId: peerRef.current.id,
        isMuted,
        isCameraOff: nextCameraOff,
        sentAt: Date.now(),
      });
    }
  }, [currentUser.id, isCameraOff, isMuted, renegotiateConnection, sendSignal]);

  const switchCamera = useCallback(async () => {
    if (isSwitchingCamera || isScreenSharing || isWhiteboardSharing) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaNotice('Camera switching is not supported on this device.');
      return;
    }

    const prevFacing = cameraFacingRef.current;
    const nextFacing: 'user' | 'environment' = prevFacing === 'user' ? 'environment' : 'user';
    const currentStream = localStreamRef.current;
    const audioTracks = currentStream?.getAudioTracks() || [];
    const oldVideoTracks = currentStream?.getVideoTracks() || [];
    const oldDeviceId = oldVideoTracks[0]?.getSettings?.().deviceId;

    setIsSwitchingCamera(true);
    setMediaNotice('');

    // Stop current video track first so mobile devices that only allow one active lens can open the other one
    oldVideoTracks.forEach((t) => t.stop());

    let newCamStream: MediaStream | null = null;
    try {
      try {
        newCamStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { exact: nextFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch {
        // Fallback: enumerate video devices and select the opposite lens by label or deviceId
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoDevices = devices.filter((d) => d.kind === 'videoinput');
          const matchPattern =
            nextFacing === 'environment'
              ? /back|rear|environment|world|main/i
              : /front|user|face|selfie/i;
          const byLabel = videoDevices.find(
            (d) => d.deviceId !== oldDeviceId && matchPattern.test(d.label)
          );
          const byOtherId = videoDevices.find((d) => d.deviceId && d.deviceId !== oldDeviceId);
          const chosen = byLabel || byOtherId;
          if (chosen?.deviceId) {
            newCamStream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: {
                deviceId: { exact: chosen.deviceId },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
            });
          } else {
            newCamStream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: {
                facingMode: { ideal: nextFacing },
                width: { ideal: 1280 },
                height: { ideal: 720 },
              },
            });
          }
        } catch {
          newCamStream = null;
        }
      }

      if (!newCamStream || newCamStream.getVideoTracks().length === 0) {
        // Restore previous camera so user is never stuck with a black video feed
        try {
          const restore = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: oldDeviceId
              ? { deviceId: { exact: oldDeviceId } }
              : { facingMode: { ideal: prevFacing } },
          });
          const restoredTrack = restore.getVideoTracks()[0];
          if (restoredTrack) {
            const restoredStream = new MediaStream([...audioTracks, restoredTrack]);
            localStreamRef.current = restoredStream;
            setLocalStream(restoredStream);
            const videoTrans = pcRef.current
              ?.getTransceivers()
              .find((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
            if (videoTrans) {
              await videoTrans.sender.replaceTrack(restoredTrack).catch(() => {});
            }
          }
        } catch {
          // Ignore restore failure
        }
        setMediaNotice('Could not switch camera — check if this device has both front and rear cameras.');
        return;
      }

      const newTrack = newCamStream.getVideoTracks()[0];
      const detectedFacing = newTrack.getSettings?.().facingMode;
      const resolvedFacing: 'user' | 'environment' =
        detectedFacing === 'environment' || detectedFacing === 'user' ? detectedFacing : nextFacing;

      cameraFacingRef.current = resolvedFacing;
      setCameraFacing(resolvedFacing);

      const updatedStream = new MediaStream([...audioTracks, newTrack]);
      localStreamRef.current = updatedStream;
      setLocalStream(updatedStream);
      setIsCameraOff(false);
      setCallType('video');

      if (pcRef.current && pcRef.current.signalingState !== 'closed') {
        const videoTrans = pcRef.current
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
        if (videoTrans) {
          await videoTrans.sender.replaceTrack(newTrack).catch(() => {});
          if (videoTrans.direction !== 'sendrecv') {
            videoTrans.direction = 'sendrecv';
            if (callIdRef.current && peerRef.current) {
              await renegotiateConnection(callIdRef.current, peerRef.current.id);
            }
          }
        } else {
          pcRef.current.addTrack(newTrack, updatedStream);
          if (callIdRef.current && peerRef.current) {
            await renegotiateConnection(callIdRef.current, peerRef.current.id);
          }
        }
      }

      if (callIdRef.current && peerRef.current) {
        sendSignal({
          type: 'call-media-state',
          callId: callIdRef.current,
          fromUserId: currentUser.id,
          toUserId: peerRef.current.id,
          isMuted,
          isCameraOff: false,
          sentAt: Date.now(),
        });
      }
    } finally {
      setIsSwitchingCamera(false);
    }
  }, [
    currentUser.id,
    isMuted,
    isScreenSharing,
    isSwitchingCamera,
    isWhiteboardSharing,
    renegotiateConnection,
    sendSignal,
  ]);

  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }

    const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    if (pcRef.current) {
      const videoTrans = pcRef.current
        .getTransceivers()
        .find((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
      if (videoTrans) {
        void videoTrans.sender.replaceTrack(camTrack);
      }
    }

    if (localStreamRef.current) {
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      if (!camTrack) {
        setIsCameraOff(true);
      }
    } else {
      setLocalStream(null);
      setIsCameraOff(true);
    }

    setIsScreenSharing(false);
    setIsWhiteboardSharing(false);
    setScreenShareIssue('none');
  }, []);

  const attachSharedVideoStream = useCallback(
    async (stream: MediaStream, isWhiteboard: boolean) => {
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) return;

      if (screenStreamRef.current && screenStreamRef.current !== stream) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      screenStreamRef.current = stream;

      if (pcRef.current) {
        const videoTrans = pcRef.current
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
        if (videoTrans) {
          await videoTrans.sender.replaceTrack(videoTrack);
          if (videoTrans.direction !== 'sendrecv') {
            videoTrans.direction = 'sendrecv';
            if (callIdRef.current && peerRef.current) {
              await renegotiateConnection(callIdRef.current, peerRef.current.id);
            }
          }
        } else {
          pcRef.current.addTrack(videoTrack, stream);
          if (callIdRef.current && peerRef.current) {
            await renegotiateConnection(callIdRef.current, peerRef.current.id);
          }
        }
      }

      const audioTracks = localStreamRef.current?.getAudioTracks() || [];
      setLocalStream(new MediaStream([videoTrack, ...audioTracks]));
      setIsScreenSharing(!isWhiteboard);
      setIsWhiteboardSharing(isWhiteboard);
      setScreenShareIssue('none');
      setIsCameraOff(false);
      setCallType('video');
      setMediaNotice('');

      if (callIdRef.current && peerRef.current) {
        sendSignal({
          type: 'call-media-state',
          callId: callIdRef.current,
          fromUserId: currentUser.id,
          toUserId: peerRef.current.id,
          isMuted,
          isCameraOff: false,
          sentAt: Date.now(),
        });
      }

      videoTrack.onended = () => {
        if (screenStreamRef.current === stream) {
          stopScreenShare();
        }
      };
    },
    [currentUser.id, isMuted, renegotiateConnection, sendSignal, stopScreenShare]
  );

  const startWhiteboardMode = useCallback(() => {
    setScreenShareIssue('none');
    setMediaNotice('');
    setIsScreenSharing(false);
    setIsWhiteboardSharing(true);
    setIsCameraOff(false);
    setCallType('video');
  }, []);

  const attachWhiteboardStream = useCallback(
    async (stream: MediaStream) => {
      await attachSharedVideoStream(stream, true);
    },
    [attachSharedVideoStream]
  );

  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing || isWhiteboardSharing) {
      stopScreenShare();
      return;
    }

    if (!window.isSecureContext) {
      setScreenShareIssue('unsupported');
      setMediaNotice('Screen sharing requires a secure HTTPS connection.');
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenShareIssue(isEmbeddedFrame ? 'policy' : 'unsupported');
      setMediaNotice(
        isEmbeddedFrame
          ? 'Screen sharing is unavailable inside this embedded frame. Open in a new tab or use the Shared Whiteboard.'
          : 'Screen sharing is not supported in this browser. Try using the Shared Whiteboard instead.'
      );
      return;
    }

    try {
      let screenStream: MediaStream;
      try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } catch (firstErr) {
        const err = firstErr as DOMException;
        const msg = (err?.message || '').toLowerCase();
        if (err?.name === 'TypeError' || err?.name === 'NotSupportedError' || msg.includes('audio')) {
          screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        } else {
          throw firstErr;
        }
      }

      await attachSharedVideoStream(screenStream, false);
    } catch (error) {
      const err = error as DOMException;
      const name = err?.name || '';
      const msg = (err?.message || '').toLowerCase();

      const blockedByPolicy =
        msg.includes('permissions policy') ||
        msg.includes('display-capture') ||
        msg.includes('disallowed') ||
        name === 'SecurityError' ||
        (isEmbeddedFrame && name === 'NotAllowedError');

      if (blockedByPolicy) {
        setScreenShareIssue('policy');
        setMediaNotice(
          'Screen sharing is blocked by this embedded preview frame. Open in a new tab for full screen capture, or share an interactive Whiteboard right here.'
        );
      } else if (name === 'NotAllowedError' || name === 'AbortError') {
        setScreenShareIssue('cancelled');
        setMediaNotice(
          'Screen share prompt was cancelled or denied. Click Share Screen to try again, or use the Shared Whiteboard.'
        );
      } else {
        setScreenShareIssue('unsupported');
        setMediaNotice(
          err?.message
            ? `Could not start screen share: ${err.message}`
            : 'Could not start screen share in this browser. Use the Shared Whiteboard or open in a new tab.'
        );
      }
    }
  }, [attachSharedVideoStream, isEmbeddedFrame, isScreenSharing, isWhiteboardSharing, stopScreenShare]);

  useEffect(() => {
    return () => {
      cleanupMediaAndRtc();
    };
  }, [cleanupMediaAndRtc]);

  return (
    <CallContext.Provider
      value={{
        callStatus,
        callType,
        callId,
        conversationId,
        peerUser,
        localStream,
        remoteStream,
        isMediaConnected,
        isMuted,
        isCameraOff,
        cameraFacing,
        isSwitchingCamera,
        peerMuted,
        peerCameraOff,
        isScreenSharing,
        isWhiteboardSharing,
        isEmbeddedFrame,
        screenShareIssue,
        isMinimized,
        callDuration,
        ringRemainingSec,
        isRingtoneBlocked,
        callEndedNotice,
        mediaNotice,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        toggleMute,
        toggleCamera,
        switchCamera,
        retryMedia,
        toggleScreenShare,
        startWhiteboardMode,
        attachWhiteboardStream,
        stopScreenShare,
        setIsMinimized,
        unlockRingtoneSound,
        clearCallEndedNotice: () => setCallEndedNotice(''),
        clearMediaNotice: () => {
          setMediaNotice('');
          setScreenShareIssue('none');
        },
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used within CallProvider');
  return ctx;
}
