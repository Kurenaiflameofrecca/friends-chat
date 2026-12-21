import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  Camera,
  Mic,
  Music,
  Reply,
  Bell,
  Heart,
  MessageSquare,
  UserPlus,
  UserCheck,
  Radio,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';

const AUTO_DISMISS_MS = 6500;

export function MessageToast() {
  const {
    activeMessageToast,
    dismissMessageToast,
    activeSocialNotifToast,
    dismissSocialNotifToast,
    setActiveConversationId,
    setActiveTab,
    markConversationAsRead,
    markNotificationAsRead,
    openPage,
    openLiveStream,
    setSelectedProfileUser,
    users,
  } = useAuth();

  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!activeMessageToast || isPaused) return;
    const timer = window.setTimeout(() => {
      dismissMessageToast();
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [activeMessageToast, isPaused, dismissMessageToast]);

  useEffect(() => {
    if (!activeSocialNotifToast || isPaused) return;
    const timer = window.setTimeout(() => {
      dismissSocialNotifToast();
    }, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [activeSocialNotifToast, isPaused, dismissSocialNotifToast]);

  const handleOpenChat = () => {
    if (!activeMessageToast) return;
    markConversationAsRead(activeMessageToast.conversationId);
    setActiveConversationId(activeMessageToast.conversationId);
    setActiveTab('messenger');
    dismissMessageToast();
  };

  const handleOpenSocialNotif = () => {
    if (!activeSocialNotifToast) return;
    const notif = activeSocialNotifToast;
    markNotificationAsRead(notif.id);
    if (notif.type === 'page_follow' && notif.targetId) {
      openPage(notif.targetId);
    } else if (notif.type === 'follow') {
      const actorUser = users.find((u) => u.id === (notif.targetId || notif.actor.id));
      if (actorUser) {
        setSelectedProfileUser(actorUser);
        setActiveTab('profile');
      } else {
        setActiveTab('friends');
      }
    } else if (notif.type === 'friend_request' || notif.type === 'friend_accept') {
      setActiveTab('friends');
    } else if (notif.type === 'group_invite') {
      setActiveTab('groups');
    } else if (notif.type === 'live') {
      openLiveStream(notif.targetId);
    } else if (notif.type === 'new_member') {
      setActiveTab('admin');
    } else {
      setActiveTab('notifications');
    }
    dismissSocialNotifToast();
  };

  const renderSocialBadge = (type: string) => {
    if (type === 'page_follow' || type === 'follow') {
      return (
        <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
          <UserCheck size={10} />
        </span>
      );
    }
    if (type === 'friend_request' || type === 'friend_accept' || type === 'new_member') {
      return (
        <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
          <UserPlus size={10} />
        </span>
      );
    }
    if (type === 'like') {
      return (
        <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
          <Heart size={10} className="fill-current" />
        </span>
      );
    }
    if (type === 'comment') {
      return (
        <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
          <MessageSquare size={10} className="fill-current" />
        </span>
      );
    }
    if (type === 'live') {
      return (
        <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
          <Radio size={10} />
        </span>
      );
    }
    return (
      <span className="absolute -bottom-0.5 -left-0.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white dark:border-gray-900 shadow-xs">
        <Bell size={10} />
      </span>
    );
  };

  if (!activeMessageToast && !activeSocialNotifToast) return null;

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-2rem)]"
      role="status"
      aria-live="polite"
    >
      {activeSocialNotifToast && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-hidden transition-all">
          <div
            onClick={handleOpenSocialNotif}
            className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/70 transition-colors"
          >
            <div className="relative shrink-0">
              <Avatar
                src={activeSocialNotifToast.actor.avatar}
                alt={activeSocialNotifToast.actor.name}
                className="w-11 h-11 rounded-full ring-2 ring-indigo-500/30"
              />
              {renderSocialBadge(activeSocialNotifToast.type)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                    {activeSocialNotifToast.actor.name}
                  </p>
                  <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    Notification •{' '}
                    {new Date(activeSocialNotifToast.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissSocialNotifToast();
                  }}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200/70 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                  title="Dismiss"
                >
                  <X size={15} />
                </button>
              </div>
              <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 line-clamp-2">
                {activeSocialNotifToast.content}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeMessageToast && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-hidden transition-all">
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
                    New message •{' '}
                    {new Date(activeMessageToast.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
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
                ) : activeMessageToast.mediaType === 'video' ? (
                  <>
                    <Video size={13} className="text-indigo-500 shrink-0" />
                    <span>Sent you a video</span>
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
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
