import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  MessageCircle,
  Heart,
  UserPlus,
  UserCheck,
  Trash2,
  MessageSquare,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/Avatar';
import { formatRelativeTime } from '../utils/postStyles';

type NotifFilter = 'all' | 'unread' | 'messages' | 'social';

export function NotificationsPage() {
  const {
    currentUser,
    users,
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearReadNotifications,
    markConversationAsRead,
    setActiveConversationId,
    setSelectedProfileUser,
    setActiveTab,
    openLiveStream,
    openPage,
  } = useAuth();

  const [filter, setFilter] = useState<NotifFilter>('all');

  const myNotifs = useMemo(
    () => notifications.filter((n) => n.userId === currentUser.id),
    [notifications, currentUser.id]
  );

  const unreadCount = myNotifs.filter((n) => !n.read).length;
  const hasRead = myNotifs.some((n) => n.read);

  const filteredNotifs = useMemo(() => {
    switch (filter) {
      case 'unread':
        return myNotifs.filter((n) => !n.read);
      case 'messages':
        return myNotifs.filter((n) => n.type === 'message');
      case 'social':
        return myNotifs.filter((n) => n.type !== 'message');
      default:
        return myNotifs;
    }
  }, [myNotifs, filter]);

  const handleOpenNotification = (notif: typeof myNotifs[number]) => {
    markNotificationAsRead(notif.id);
    if (notif.type === 'message' && notif.targetId) {
      markConversationAsRead(notif.targetId);
      setActiveConversationId(notif.targetId);
      setActiveTab('messenger');
    } else if (notif.type === 'follow') {
      const actorUser = users.find((u) => u.id === (notif.targetId || notif.actor.id));
      if (actorUser) {
        setSelectedProfileUser(actorUser);
        setActiveTab('profile');
      } else {
        setActiveTab('friends');
      }
    } else if (notif.type === 'page_follow' && notif.targetId) {
      openPage(notif.targetId);
    } else if (notif.type === 'group_invite') {
      setActiveTab('groups');
    } else if (notif.type === 'friend_request' || notif.type === 'friend_accept') {
      setActiveTab('friends');
    } else if (notif.type === 'live') {
      openLiveStream(notif.targetId);
    } else if (notif.type === 'new_member') {
      setActiveTab('admin');
    } else if (notif.type === 'like' || notif.type === 'comment') {
      setActiveTab('home');
    }
  };

  const tabs: { id: NotifFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'All', count: myNotifs.length },
    { id: 'unread', label: 'Unread', count: unreadCount },
    { id: 'messages', label: 'Messages' },
    { id: 'social', label: 'Social' },
  ];

  const renderTypeBadge = (type: typeof myNotifs[number]['type']) => {
    if (type === 'message') {
      return (
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
          <MessageCircle size={10} className="fill-current" />
        </span>
      );
    }
    if (type === 'like') {
      return (
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
          <Heart size={10} className="fill-current" />
        </span>
      );
    }
    if (type === 'comment') {
      return (
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
          <MessageSquare size={10} className="fill-current" />
        </span>
      );
    }
    if (type === 'follow' || type === 'page_follow') {
      return (
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
          <UserCheck size={10} />
        </span>
      );
    }
    if (type === 'friend_request' || type === 'friend_accept' || type === 'new_member') {
      return (
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
          <UserPlus size={10} />
        </span>
      );
    }
    if (type === 'live') {
      return (
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
          <Radio size={10} />
        </span>
      );
    }
    return null;
  };

  return (
    <div className="max-w-2xl mx-auto py-5 sm:py-6 px-4 space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
            <Bell className="text-blue-600 dark:text-blue-400" size={20} />
            Notifications
            {unreadCount > 0 && (
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                ({unreadCount})
              </span>
            )}
          </h2>
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsAsRead}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck size={15} />
                Mark all read
              </button>
            )}
            {hasRead && (
              <button
                type="button"
                onClick={clearReadNotifications}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Trash2 size={13} />
                Clear read
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums flex items-center gap-1.5 ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className={active ? 'text-white/85' : 'text-slate-400'}>{tab.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        {filteredNotifs.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 py-14 text-center space-y-2">
            <Bell size={34} className="mx-auto text-slate-300 dark:text-slate-700" />
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {filter === 'unread'
                ? 'You are all caught up!'
                : filter === 'messages'
                ? 'No message notifications yet.'
                : filter === 'social'
                ? 'No social notifications yet.'
                : 'No notifications right now.'}
            </p>
          </div>
        ) : (
          filteredNotifs.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={() => handleOpenNotification(notif)}
              className={`w-full text-left flex items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-colors border ${
                notif.read
                  ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  : 'bg-blue-50/70 dark:bg-blue-950/25 border-blue-200/80 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40'
              }`}
            >
              <div className="relative shrink-0">
                <Avatar src={notif.actor.avatar} alt={notif.actor.name} className="w-11 h-11 rounded-full" iconSize={20} />
                {renderTypeBadge(notif.type)}
              </div>

              <div className="flex-1 text-sm min-w-0">
                <p className="leading-snug">
                  <span className="font-bold text-slate-900 dark:text-white">{notif.actor.name} </span>
                  <span className="text-slate-600 dark:text-slate-300">{notif.content}</span>
                </p>
                <p className="text-xs text-slate-400 mt-1 tabular-nums">
                  {formatRelativeTime(notif.createdAt)}
                </p>
              </div>
              {!notif.read && (
                <div className="w-2.5 h-2.5 bg-blue-600 rounded-full shrink-0" />
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
