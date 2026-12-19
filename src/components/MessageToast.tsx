import React, { useEffect, useState } from 'react';
import { X, MessageCircle, Camera, Mic, Music, Reply } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';

const AUTO_DISMISS_MS = 6500;

export function MessageToast() {
  const {
    activeMessageToast,
    dismissMessageToast,
    setActiveConversationId,
    setActiveTab,
    markConversationAsRead,
  } = useAuth();

  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!activeMessageToast || isPaused) return;
    const timer = window.setTimeout(() => {
      dismissMessageToast();
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [activeMessageToast, isPaused, dismissMessageToast]);

  if (!activeMessageToast) return null;

  const handleOpenChat = () => {
    markConversationAsRead(activeMessageToast.conversationId);
    setActiveConversationId(activeMessageToast.conversationId);
    setActiveTab('messenger');
    dismissMessageToast();
  };

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="fixed bottom-4 right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-hidden transition-all"
      role="status"
      aria-live="polite"
    >
      <div
        onClick={handleOpenChat}
        className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/70 transition-colors"
      >
        <div className="relative shrink-0">
          <Avatar
            src={activeMessageToast.senderAvatar}
            alt={activeMessageToast.senderName}
            className="w-12 h-12 rounded-full ring-2 ring-blue-500/30"
          />
          {activeMessageToast.isOnline && (
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900" />
          )}
          <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
            <MessageCircle size={10} className="fill-current" />
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                {activeMessageToast.senderName}
              </p>
              <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                New message • {new Date(activeMessageToast.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissMessageToast();
              }}
              className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200/70 dark:hover:bg-gray-700 transition-colors cursor-pointer"
              title="Dismiss"
            >
              <X size={15} />
            </button>
          </div>

          <p className="text-xs text-gray-700 dark:text-gray-300 mt-1.5 line-clamp-2 flex items-center gap-1.5">
            {activeMessageToast.mediaType === 'image' || activeMessageToast.isImageOnly ? (
              <>
                <Camera size={13} className="text-blue-500 shrink-0" />
                <span>Sent you a photo</span>
              </>
            ) : activeMessageToast.mediaType === 'voice' ? (
              <>
                <Mic size={13} className="text-blue-500 shrink-0" />
                <span>Sent you a voice message</span>
              </>
            ) : activeMessageToast.mediaType === 'music' ? (
              <>
                <Music size={13} className="text-violet-500 shrink-0" />
                <span className="truncate">{activeMessageToast.preview}</span>
              </>
            ) : (
              activeMessageToast.preview
            )}
          </p>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenChat();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <Reply size={12} />
              Reply
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissMessageToast();
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:bg-gray-200/70 dark:text-gray-400 dark:hover:bg-gray-700 transition-colors cursor-pointer"
            >
              Later
            </button>
          </div>
        </div>
      </div>

      {/* Subtle accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-blue-400" />
    </div>
  );
}
