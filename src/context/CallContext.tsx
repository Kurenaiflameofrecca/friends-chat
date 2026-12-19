import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import { useAuth } from './AuthContext';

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
      callId: string;
      fromUserId: string;
      toUserId: string;
      sdp: RTCSessionDescriptionInit | null;
      sentAt: number;
    }
  | {
      type: 'call-ice';
      callId: string;
      fromUserId: string;
      toUserId: string;
      candidate: RTCIceCandidateInit;
      sentAt: number;
    }
  | {
      type: 'call-reject';
      callId: string;
      fromUserId: string;
      toUserId: string;
      sentAt: number;
    }
  | {
      type: 'call-end';
      callId: string;
      fromUserId: string;
      toUserId: string;
      sentAt: number;
    }
  | {
      type: 'call-media-state';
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
  isMuted: boolean;
  isCameraOff: boolean;
  peerMuted: boolean;
  peerCameraOff: boolean;
  isScreenSharing: boolean;
  isWhiteboardSharing: boolean;
  isEmbeddedFrame: boolean;
  screenShareIssue: ScreenShareIssue;
  isMinimized: boolean;
  callDuration: number;
  mediaNotice: string;
  startCall: (peer: CallPeer, type: CallType, conversationId: string) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => void;
  endCall: () => void;
  connectDemoPreview: () => void;
  toggleMute: () => void;
  toggleCamera: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  startWhiteboardMode: () => void;
  attachWhiteboardStream: (stream: MediaStream) => Promise<void>;
  stopScreenShare: () => void;
  setIsMinimized: (minimized: boolean) => void;
  clearMediaNotice: () => void;
}

const CallContext = createContext<CallContextType | undefined>(undefined);

const CHANNEL_NAME = 'fc_webrtc_calls_v1';
const STORAGE_SIGNAL_KEY = 'fc_call_signal_v1';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [peerMuted, setPeerMuted] = useState(false);
  const [peerCameraOff, setPeerCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isWhiteboardSharing, setIsWhiteboardSharing] = useState(false);
  const [screenShareIssue, setScreenShareIssue] = useState<ScreenShareIssue>('none');
  const [isMinimized, setIsMinimized] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [mediaNotice, setMediaNotice] = useState('');

  const isEmbeddedFrame = typeof window !== 'undefined' && window.self !== window.top;

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const ringIntervalRef = useRef<number | null>(null);
  const durationIntervalRef = useRef<number | null>(null);
  const isInitiatorRef = useRef(false);
  const hasLoggedCallRef = useRef(false);

  // Refs synced to latest state for async signaling handlers
  const statusRef = useRef<CallStatus>('idle');
  const callIdRef = useRef<string | null>(null);
  const callTypeRef = useRef<CallType>('video');
  const convIdRef = useRef<string | null>(null);
  const peerRef = useRef<CallPeer | null>(null);
  const durationRef = useRef<number>(0);
  const currentUserIdRef = useRef<string>(currentUser.id);

  useEffect(() => {
    statusRef.current = callStatus;
  }, [callStatus]);
  useEffect(() => {
    callIdRef.current = callId;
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

  const stopRingTone = useCallback(() => {
    if (ringIntervalRef.current !== null) {
      window.clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
  }, []);

  const playRingPulse = useCallback((incoming: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (incoming) {
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.setValueAtTime(880, now + 0.14);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      } else {
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.04, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      }
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 650);
    } catch {
      // Ignore audio context autoplay restrictions
    }
  }, []);

  // Manage ringing sound and connected timer
  useEffect(() => {
    stopRingTone();
    if (callStatus === 'calling' || callStatus === 'ringing') {
      const isIncoming = callStatus === 'ringing';
      playRingPulse(isIncoming);
      ringIntervalRef.current = window.setInterval(() => {
        playRingPulse(isIncoming);
      }, 2200);
    }
    return stopRingTone;
  }, [callStatus, playRingPulse, stopRingTone]);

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

  const sendSignal = useCallback((msg: SignalMessage) => {
    try {
      channelRef.current?.postMessage(msg);
    } catch {
      // Ignore BroadcastChannel errors
    }
    try {
      localStorage.setItem(STORAGE_SIGNAL_KEY, JSON.stringify({ ...msg, nonce: Math.random() }));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const cleanupMediaAndRtc = useCallback(() => {
    stopRingTone();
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
    setIsMuted(false);
    setIsCameraOff(false);
    setPeerMuted(false);
    setPeerCameraOff(false);
    setIsScreenSharing(false);
    setIsWhiteboardSharing(false);
    setScreenShareIssue('none');
    setIsMinimized(false);
    setMediaNotice('');
  }, [stopRingTone]);

  const resetCallState = useCallback(() => {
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
      setMediaNotice('Browser media devices unavailable. Continuing in audio-free mode.');
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      });
      setMediaNotice('');
      return stream;
    } catch {
      // Fallback: if video was requested and camera failed/missing, try audio-only
      if (type === 'video') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          setIsCameraOff(true);
          setMediaNotice('Camera unavailable or blocked — connected with microphone only.');
          return audioOnly;
        } catch {
          setIsCameraOff(true);
          setIsMuted(true);
          setMediaNotice('Camera & microphone access was blocked. Allow permissions to stream live video/audio.');
          return null;
        }
      }
      setIsMuted(true);
      setMediaNotice('Microphone access was blocked. Allow mic permission to speak during calls.');
      return null;
    }
  }, []);

  const createPeerConnection = useCallback(
    (activeCallId: string, targetPeerId: string, stream: MediaStream | null) => {
      if (typeof RTCPeerConnection === 'undefined') return null;
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      const incomingStream = new MediaStream();
      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          setRemoteStream(event.streams[0]);
        } else {
          incomingStream.addTrack(event.track);
          setRemoteStream(new MediaStream(incomingStream.getTracks()));
        }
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

      pcRef.current = pc;
      return pc;
    },
    [sendSignal]
  );

  // Incoming signaling listener across browser tabs
  useEffect(() => {
    const handleSignal = async (msg: SignalMessage) => {
      if (!msg || !isAuthenticated) return;
      const myId = currentUserIdRef.current;

      if (msg.type === 'call-invite') {
        if (msg.toUserId !== myId) return;
        // Ignore stale invites older than 20s or if already in another call
        if (Date.now() - msg.sentAt > 20000) return;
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
        setCallId(msg.callId);
        setCallType(msg.callType);
        setConversationId(ensuredConvId);
        setPeerUser(msg.fromUser);
        setIsCameraOff(msg.callType === 'audio');
        setPeerCameraOff(msg.callType === 'audio');
        setCallStatus('ringing');
      } else if (msg.type === 'call-answer') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        if (pcRef.current && msg.sdp) {
          try {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            for (const ice of pendingIceRef.current) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(ice));
            }
            pendingIceRef.current = [];
          } catch {
            // Ignore SDP race errors
          }
        }
        setCallStatus('connected');
      } else if (msg.type === 'call-ice') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        if (pcRef.current && pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } catch {
            // Ignore stale ICE
          }
        } else {
          pendingIceRef.current.push(msg.candidate);
        }
      } else if (msg.type === 'call-reject') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        if (isInitiatorRef.current) {
          logCallMessage('declined');
        }
        resetCallState();
      } else if (msg.type === 'call-end') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        if (isInitiatorRef.current && statusRef.current === 'connected') {
          logCallMessage('ended');
        }
        resetCallState();
      } else if (msg.type === 'call-media-state') {
        if (msg.toUserId !== myId || msg.callId !== callIdRef.current) return;
        setPeerMuted(msg.isMuted);
        setPeerCameraOff(msg.isCameraOff);
      }
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (event) => {
        void handleSignal(event.data as SignalMessage);
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_SIGNAL_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as SignalMessage;
        void handleSignal(parsed);
      } catch {
        // Ignore malformed signal
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      if (bc) {
        bc.close();
        channelRef.current = null;
      }
    };
  }, [isAuthenticated, logCallMessage, resetCallState, sendSignal, startConversation]);

  const startCall = useCallback(
    async (peer: CallPeer, type: CallType, convId: string) => {
      if (statusRef.current !== 'idle') return;

      const newCallId = `call_${Date.now()}`;
      hasLoggedCallRef.current = false;
      isInitiatorRef.current = true;
      pendingIceRef.current = [];
      pendingOfferRef.current = null;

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
      // Verify call wasn't cancelled while awaiting permission prompt
      if (callIdRef.current && callIdRef.current !== newCallId) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (stream) {
        localStreamRef.current = stream;
        setLocalStream(stream);
      }

      const pc = createPeerConnection(newCallId, peer.id, stream);
      let sdp: RTCSessionDescriptionInit | null = null;
      if (pc) {
        try {
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: type === 'video',
          });
          await pc.setLocalDescription(offer);
          sdp = pc.localDescription ? { type: pc.localDescription.type, sdp: pc.localDescription.sdp } : offer;
        } catch {
          sdp = null;
        }
      }

      sendSignal({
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
      });
    },
    [acquireMedia, createPeerConnection, currentUser, sendSignal]
  );

  const acceptCall = useCallback(async () => {
    if (statusRef.current !== 'ringing' || !callIdRef.current || !peerRef.current) return;

    const activeCallId = callIdRef.current;
    const activePeer = peerRef.current;
    const activeType = callTypeRef.current;

    const stream = await acquireMedia(activeType);
    if (stream) {
      localStreamRef.current = stream;
      setLocalStream(stream);
    }

    const pc = createPeerConnection(activeCallId, activePeer.id, stream);
    let answerSdp: RTCSessionDescriptionInit | null = null;

    if (pc && pendingOfferRef.current) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
        for (const ice of pendingIceRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(ice));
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
  }, [acquireMedia, createPeerConnection, currentUser.id, sendSignal]);

  const declineCall = useCallback(() => {
    if (callIdRef.current && peerRef.current) {
      sendSignal({
        type: 'call-reject',
        callId: callIdRef.current,
        fromUserId: currentUser.id,
        toUserId: peerRef.current.id,
        sentAt: Date.now(),
      });
    }
    resetCallState();
  }, [currentUser.id, resetCallState, sendSignal]);

  const endCall = useCallback(() => {
    const activeStatus = statusRef.current;
    if (callIdRef.current && peerRef.current) {
      sendSignal({
        type: 'call-end',
        callId: callIdRef.current,
        fromUserId: currentUser.id,
        toUserId: peerRef.current.id,
        sentAt: Date.now(),
      });
    }

    if (activeStatus === 'connected') {
      logCallMessage('ended');
    } else if (activeStatus === 'calling' && isInitiatorRef.current) {
      logCallMessage('missed');
    }

    resetCallState();
  }, [currentUser.id, logCallMessage, resetCallState, sendSignal]);

  const connectDemoPreview = useCallback(() => {
    if (statusRef.current !== 'calling') return;
    setCallStatus('connected');
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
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
  }, [currentUser.id, isCameraOff, isMuted, sendSignal]);

  const toggleCamera = useCallback(async () => {
    const nextCameraOff = !isCameraOff;
    const stream = localStreamRef.current;

    if (!nextCameraOff && (!stream || stream.getVideoTracks().length === 0)) {
      // Upgrading from audio-only or camera-less state to video
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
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
              pcRef.current.addTrack(newTrack, updatedStream);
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
  }, [currentUser.id, isCameraOff, isMuted, sendSignal]);

  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }

    const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    if (pcRef.current) {
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        void sender.replaceTrack(camTrack);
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
        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(videoTrack);
        } else {
          pcRef.current.addTrack(videoTrack, stream);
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
    [currentUser.id, isMuted, sendSignal, stopScreenShare]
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

  // Clean up media tracks on unmount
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
        isMuted,
        isCameraOff,
        peerMuted,
        peerCameraOff,
        isScreenSharing,
        isWhiteboardSharing,
        isEmbeddedFrame,
        screenShareIssue,
        isMinimized,
        callDuration,
        mediaNotice,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        connectDemoPreview,
        toggleMute,
        toggleCamera,
        toggleScreenShare,
        startWhiteboardMode,
        attachWhiteboardStream,
        stopScreenShare,
        setIsMinimized,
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
