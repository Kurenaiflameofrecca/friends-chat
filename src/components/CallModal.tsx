import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  Minimize2,
  Maximize2,
  X,
  AlertCircle,
  ExternalLink,
  PenTool,
  Volume2,
  RefreshCw,
  SwitchCamera,
} from 'lucide-react';
import { useCall } from '../context/CallContext';
import { Avatar } from './Avatar';
import { CallWhiteboard } from './CallWhiteboard';

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function CallModal() {
  const {
    callStatus,
    callType,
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
    clearCallEndedNotice,
    clearMediaNotice,
  } = useCall();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const miniLocalVideoRef = useRef<HTMLVideoElement>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const isSharingMedia = isScreenSharing || isWhiteboardSharing;
  const hasLocalVideo = Boolean(
    localStream && localStream.getVideoTracks().some((t) => t.readyState === 'live') && !isCameraOff
  );
  const hasRemoteVideo = Boolean(
    remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live') && !peerCameraOff
  );

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = hasLocalVideo ? localStream : null;
      if (hasLocalVideo) void localVideoRef.current.play().catch(() => {});
    }
    if (miniLocalVideoRef.current) {
      miniLocalVideoRef.current.srcObject = hasLocalVideo ? localStream : null;
      if (hasLocalVideo) void miniLocalVideoRef.current.play().catch(() => {});
    }
  }, [localStream, hasLocalVideo, isMinimized, callStatus]);

  useEffect(() => {
    const videoEl = remoteVideoRef.current;
    if (videoEl) {
      videoEl.srcObject = hasRemoteVideo ? remoteStream : null;
      if (hasRemoteVideo) {
        videoEl.onloadedmetadata = () => {
          void videoEl.play().catch(() => {});
        };
        void videoEl.play().catch(() => {});
      } else {
        videoEl.onloadedmetadata = null;
      }
    }
    const audioEl = remoteAudioRef.current;
    if (audioEl) {
      audioEl.srcObject = remoteStream || null;
      if (remoteStream && remoteStream.getAudioTracks().length > 0) {
        audioEl.muted = false;
        audioEl.volume = 1;
        void audioEl
          .play()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
      } else {
        setAudioBlocked(false);
      }
    }
  }, [remoteStream, hasRemoteVideo, isMinimized, callStatus]);

  const handleUnlockAudio = () => {
    const audioEl = remoteAudioRef.current;
    if (audioEl) {
      audioEl.muted = false;
      audioEl.volume = 1;
      void audioEl
        .play()
        .then(() => setAudioBlocked(false))
        .catch(() => {});
    }
  };

  const handleAcceptWithAudioUnlock = () => {
    const audioEl = remoteAudioRef.current;
    if (audioEl) {
      // Prime audio element synchronously inside the user tap so iOS/Android allows speaker output after async getUserMedia
      audioEl.muted = false;
      audioEl.volume = 1;
      void audioEl.play().catch(() => {});
    }
    void acceptCall();
  };

  if (callStatus === 'idle' || !peerUser) {
    if (!callEndedNotice) return null;
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[75] max-w-sm w-[92vw] rounded-2xl bg-gray-900/95 border border-white/15 text-white px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center shrink-0">
            <PhoneOff size={15} />
          </span>
          <p className="text-xs sm:text-sm font-semibold truncate">{callEndedNotice}</p>
        </div>
        <button
          type="button"
          onClick={clearCallEndedNotice}
          className="p-1 rounded-full hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer shrink-0"
          aria-label="Close notice"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  // Incoming Call Overlay
  if (callStatus === 'ringing') {
    return (
      <>
        <audio
          ref={remoteAudioRef}
          autoPlay
          playsInline
          className="fixed -bottom-24 left-0 w-px h-px opacity-0 pointer-events-none"
        />
        <div
          onClick={unlockRingtoneSound}
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
        <div className="w-full max-w-sm rounded-3xl bg-gray-900 border border-white/15 shadow-2xl p-6 text-center text-white space-y-6">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/25 text-blue-300 text-xs font-bold border border-blue-500/30">
              {callType === 'video' ? <Video size={13} /> : <Phone size={13} />}
              {callType === 'video' ? 'Incoming Video Call' : 'Incoming Audio Call'}
            </span>
          </div>

          <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-blue-500/30 animate-ping" />
            <Avatar
              src={peerUser.avatar}
              alt={peerUser.name}
              className="w-24 h-24 rounded-full border-4 border-white/25 relative z-10 shadow-xl"
              iconSize={40}
            />
          </div>

          <div>
            <h3 className="text-xl font-bold">{peerUser.name}</h3>
            <p className="text-sm text-gray-400 mt-0.5">is calling you on FRIENDS CHAT...</p>
            {isRingtoneBlocked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  unlockRingtoneSound();
                }}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-400/30 cursor-pointer transition-colors"
              >
                <Volume2 size={13} />
                Tap for Ringtone Sound
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-8 pt-2">
            <button
              type="button"
              onClick={declineCall}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span className="w-14 h-14 rounded-full bg-red-600 group-hover:bg-red-700 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                <PhoneOff size={24} />
              </span>
              <span className="text-xs font-semibold text-gray-300">Decline</span>
            </button>

            <button
              type="button"
              onClick={handleAcceptWithAudioUnlock}
              className="flex flex-col items-center gap-1.5 group cursor-pointer"
            >
              <span className="w-14 h-14 rounded-full bg-emerald-500 group-hover:bg-emerald-600 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                {callType === 'video' ? <Video size={24} /> : <Phone size={24} />}
              </span>
              <span className="text-xs font-semibold text-gray-300">Accept</span>
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }

  // Minimized Floating PiP + Persistent Full Call Window (keeps Whiteboard canvas & audio uninterrupted)
  return (
    <>
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        className="fixed -bottom-24 left-0 w-px h-px opacity-0 pointer-events-none"
      />

      {isMinimized && (
        <div className="fixed bottom-4 right-4 z-[70] w-64 rounded-2xl bg-gray-900 border border-white/15 shadow-2xl overflow-hidden text-white">
          <div className="relative h-36 bg-gray-950 flex items-center justify-center">
            {hasLocalVideo ? (
              <video
                ref={miniLocalVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${isSharingMedia ? '' : '-scale-x-100'}`}
              />
            ) : (
              <Avatar
                src={peerUser.avatar}
                alt={peerUser.name}
                className="w-16 h-16 rounded-full border-2 border-white/25"
                iconSize={28}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 pointer-events-none" />
            <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate drop-shadow">{peerUser.name}</p>
                <p className="text-[10px] text-emerald-400 font-semibold">
                  {callStatus === 'connected' ? formatTimer(callDuration) : 'Calling...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMinimized(false)}
                className="p-1.5 rounded-full bg-black/50 hover:bg-black/75 text-white cursor-pointer"
                title="Expand call"
              >
                <Maximize2 size={13} />
              </button>
            </div>
            <div className="absolute bottom-2 inset-x-2 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                className={`p-2 rounded-full cursor-pointer transition-colors ${
                  isMuted ? 'bg-white text-gray-900' : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <MicOff size={14} /> : <Mic size={14} />}
              </button>
              <button
                type="button"
                onClick={() => void toggleCamera()}
                className={`p-2 rounded-full cursor-pointer transition-colors ${
                  isCameraOff ? 'bg-white text-gray-900' : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
                title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
              >
                {isCameraOff ? <VideoOff size={14} /> : <Video size={14} />}
              </button>
              <button
                type="button"
                onClick={endCall}
                className="p-2 rounded-full bg-red-600 hover:bg-red-700 text-white cursor-pointer transition-colors"
                title="End call"
              >
                <PhoneOff size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Active Call Window */}
      <div
        className={
          isMinimized
            ? 'hidden'
            : 'fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4'
        }
      >
        <div className="relative w-full max-w-3xl h-[86vh] max-h-[680px] rounded-3xl bg-gray-950 border border-white/15 shadow-2xl overflow-hidden flex flex-col text-white">
          {/* Header Bar */}
          <div className="absolute top-0 inset-x-0 z-20 px-5 py-4 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar src={peerUser.avatar} alt={peerUser.name} className="w-10 h-10 rounded-full border border-white/25" iconSize={18} />
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base truncate flex items-center gap-2">
                  {peerUser.name}
                  {peerMuted && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/25 text-red-300 text-[10px] font-semibold">
                      <MicOff size={10} /> Muted
                    </span>
                  )}
                </h3>
                <p className="text-xs text-gray-300 flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      callStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                    }`}
                  />
                  {callStatus === 'connected'
                    ? `${callType === 'video' ? 'Video Call' : 'Audio Call'} • ${
                        isMediaConnected || remoteStream ? formatTimer(callDuration) : 'Connecting voice...'
                      }`
                    : callType === 'video'
                    ? 'Video calling...'
                    : 'Calling...'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Minimize call"
            >
              <Minimize2 size={18} />
            </button>
          </div>

          {/* Media Permission / Screen Share Fallback Notice */}
          {mediaNotice && (
            <div className="absolute top-16 left-4 right-4 z-30 bg-amber-950/95 border border-amber-500/40 text-amber-100 px-3.5 py-2.5 rounded-xl text-xs shadow-lg space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                  <span>{mediaNotice}</span>
                </div>
                <button type="button" onClick={clearMediaNotice} className="hover:opacity-75 cursor-pointer shrink-0">
                  <X size={14} />
                </button>
              </div>

              {screenShareIssue !== 'none' ? (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  {(isEmbeddedFrame || screenShareIssue === 'policy') && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-[11px] transition-colors"
                    >
                      <ExternalLink size={12} />
                      Open in New Tab
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={startWhiteboardMode}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] cursor-pointer transition-colors"
                  >
                    <PenTool size={12} />
                    Share Whiteboard
                  </button>
                  {screenShareIssue === 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => void toggleScreenShare()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-[11px] cursor-pointer transition-colors"
                    >
                      <MonitorUp size={12} />
                      Try Again
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => void retryMedia()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold text-[11px] cursor-pointer transition-colors"
                  >
                    <RefreshCw size={12} />
                    Retry Camera & Mic
                  </button>
                  {isEmbeddedFrame && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-[11px] transition-colors"
                    >
                      <ExternalLink size={12} />
                      Open in New Tab
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Main Video / Whiteboard / Avatar Stage */}
          <div className="relative flex-1 bg-gradient-to-br from-gray-900 via-slate-900 to-gray-950 flex items-center justify-center overflow-hidden">
            {isWhiteboardSharing && (
              <CallWhiteboard
                hidden={isMinimized}
                onStreamReady={(stream) => void attachWhiteboardStream(stream)}
                onStop={stopScreenShare}
              />
            )}

            {!isWhiteboardSharing && (
              hasRemoteVideo ? (
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-6 space-y-4">
                  <div className="relative w-32 h-32 flex items-center justify-center">
                    {callStatus === 'calling' && (
                      <span className="absolute inset-0 rounded-full bg-blue-500/25 animate-ping" />
                    )}
                    <Avatar
                      src={peerUser.avatar}
                      alt={peerUser.name}
                      className="w-28 h-28 rounded-full border-4 border-white/20 shadow-2xl relative z-10"
                      iconSize={48}
                    />
                  </div>

                  <div>
                    <h4 className="text-xl font-bold">{peerUser.name}</h4>
                    <p className="text-sm text-gray-400 mt-1">
                      {callStatus === 'calling'
                        ? `Ringing... Auto-ends in ${ringRemainingSec}s if unanswered`
                        : callType === 'audio'
                        ? `Audio connected • ${formatTimer(callDuration)}`
                        : remoteStream
                        ? 'Camera is turned off'
                        : `Connected • ${formatTimer(callDuration)}`}
                    </p>
                  </div>

                  {callStatus === 'calling' && isRingtoneBlocked && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={unlockRingtoneSound}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-300 border border-amber-400/30 transition-colors cursor-pointer"
                      >
                        <Volume2 size={13} />
                        <span>Enable Ringtone Sound</span>
                      </button>
                    </div>
                  )}
                </div>
              )
            )}

            {audioBlocked && callStatus === 'connected' && (
              <button
                type="button"
                onClick={handleUnlockAudio}
                className="absolute top-16 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-xl animate-bounce cursor-pointer"
              >
                <Volume2 size={15} />
                Tap to Enable Speaker Audio
              </button>
            )}

            {/* Local Camera / Self PiP Preview */}
            {!isWhiteboardSharing && (
              <div className="absolute bottom-20 sm:bottom-24 right-3 sm:right-4 w-24 sm:w-44 aspect-[3/4] sm:aspect-video rounded-2xl overflow-hidden bg-gray-800 border-2 border-white/25 shadow-2xl flex items-center justify-center">
                {hasLocalVideo ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${isSharingMedia || cameraFacing === 'environment' ? '' : '-scale-x-100'}`}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-gray-400 p-2 text-center">
                    <VideoOff size={20} />
                    <span className="text-[10px] font-medium">Camera Off</span>
                  </div>
                )}
                <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/60 text-[10px] font-semibold">
                  {isScreenSharing
                    ? 'Screen'
                    : cameraFacing === 'environment'
                    ? 'Rear'
                    : 'Front'}{' '}
                  {isMuted ? '(M)' : ''}
                </span>
                {!isSharingMedia && (callType === 'video' || hasLocalVideo) && (
                  <button
                    type="button"
                    onClick={() => void switchCamera()}
                    disabled={isSwitchingCamera}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
                    title={cameraFacing === 'user' ? 'Switch to Rear camera' : 'Switch to Front camera'}
                    aria-label={cameraFacing === 'user' ? 'Switch to Rear camera' : 'Switch to Front camera'}
                  >
                    <SwitchCamera size={14} className={isSwitchingCamera ? 'animate-spin' : ''} />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bottom Controls */}
          <div className="absolute bottom-0 inset-x-0 z-20 px-2.5 sm:px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:py-5 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center justify-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={toggleMute}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                isMuted
                  ? 'bg-white text-gray-900'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
              title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {isMuted ? <MicOff size={19} /> : <Mic size={19} />}
            </button>

            <button
              type="button"
              onClick={() => void toggleCamera()}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                isCameraOff
                  ? 'bg-white text-gray-900'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
              title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
            >
              {isCameraOff ? <VideoOff size={19} /> : <Video size={19} />}
            </button>

            {!isSharingMedia && (callType === 'video' || hasLocalVideo) && (
              <button
                type="button"
                onClick={() => void switchCamera()}
                disabled={isSwitchingCamera}
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg disabled:opacity-60 ${
                  cameraFacing === 'environment'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
                }`}
                title={cameraFacing === 'user' ? 'Switch to Rear camera' : 'Switch to Front camera'}
                aria-label={cameraFacing === 'user' ? 'Switch to Rear camera' : 'Switch to Front camera'}
              >
                <SwitchCamera size={19} className={isSwitchingCamera ? 'animate-spin' : ''} />
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                isScreenSharing
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
              title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
            >
              <MonitorUp size={19} />
            </button>

            <button
              type="button"
              onClick={() => (isWhiteboardSharing ? stopScreenShare() : startWhiteboardMode())}
              className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                isWhiteboardSharing
                  ? 'bg-blue-600 text-white'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/15'
              }`}
              title={isWhiteboardSharing ? 'Stop whiteboard' : 'Share interactive whiteboard'}
            >
              <PenTool size={18} />
            </button>

            <button
              type="button"
              onClick={endCall}
              className="w-13 h-11 sm:w-14 sm:h-12 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-all cursor-pointer shadow-lg hover:scale-105"
              title="End call"
            >
              <PhoneOff size={22} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
