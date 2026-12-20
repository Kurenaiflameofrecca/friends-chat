import React from 'react';
import {
  Users,
  MessageCircle,
  Globe,
  Award,
  Settings,
  Flag,
  Shield,
  Film,
  ShoppingBag,
  Calendar,
  Bookmark,
  Radio,
  Crown,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canViewLiveStream, useLiveStreams } from '../utils/liveStore';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';

export function Sidebar() {
  const {
    currentUser,
    notifications,
    unreadMessagesCount,
    activeTab,
    setActiveTab,
    refreshHomeFeed,
    setSelectedProfileUser,
    openLiveStream,
  } = useAuth();
  const unreadNotifs = notifications.filter((n) => n.userId === currentUser.id && !n.read).length;
  const activeLives = useLiveStreams().filter(
    (s) => s.status === 'live' && canViewLiveStream(s, currentUser)
  );
  const activeLiveCount = activeLives.length;

  const navBtn = (tab: string) =>
    `w-full flex items-center gap-3 px-2.5 py-2 rounded-xl font-medium text-sm transition-colors cursor-pointer ${
      activeTab === tab
        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
        : 'hover:bg-slate-200/70 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
    }`;

  return (
    <aside className="w-72 p-3 hidden lg:block sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto space-y-1 no-scrollbar">
      {/* Profile Shortcut */}
      <button
        type="button"
        onClick={() => {
          setSelectedProfileUser(currentUser);
          setActiveTab('profile');
        }}
        className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-colors text-left cursor-pointer ${
          activeTab === 'profile'
            ? 'bg-blue-50 dark:bg-blue-950/50'
            : 'hover:bg-slate-200/70 dark:hover:bg-slate-800/80'
        }`}
      >
        <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-9 h-9 rounded-full shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-slate-900 dark:text-white text-sm truncate">
              {currentUser.name}
            </span>
            {currentUser.isFounder && <FounderBadge size="xs" />}
          </div>
          {currentUser.statusNote && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {currentUser.statusNote}
            </p>
          )}
        </div>
      </button>

      <hr className="border-slate-200 dark:border-slate-800 my-2" />

      {/* Navigation Links */}
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => {
            void refreshHomeFeed();
          }}
          className={navBtn('home')}
        >
          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Globe size={17} />
          </div>
          News Feed
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('beta-ai');
            setSelectedProfileUser(null);
          }}
          className={navBtn('beta-ai')}
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <Sparkles size={16} />
          </div>
          Beta AI
          <span className="ml-auto bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">
            Beta
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('friends');
            setSelectedProfileUser(null);
          }}
          className={navBtn('friends')}
        >
          <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Users size={17} />
          </div>
          Friends
          {currentUser.friendRequests.length > 0 && (
            <span className="ml-auto bg-rose-600 text-white text-xs px-2 py-0.5 rounded-full font-bold tabular-nums">
              {currentUser.friendRequests.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('messenger');
            setSelectedProfileUser(null);
          }}
          className={navBtn('messenger')}
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <MessageCircle size={17} />
          </div>
          Messenger
          {unreadMessagesCount > 0 && (
            <span className="ml-auto bg-rose-600 text-white text-xs px-2 py-0.5 rounded-full font-bold tabular-nums">
              {unreadMessagesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('saved');
            setSelectedProfileUser(null);
          }}
          className={navBtn('saved')}
        >
          <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <Bookmark size={17} />
          </div>
          Saved Posts
        </button>

        <button
          type="button"
          onClick={() => {
            openLiveStream(activeLives[0]?.id);
          }}
          className={navBtn('live')}
        >
          <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Radio size={17} />
          </div>
          Live Video
          {activeLiveCount > 0 && (
            <span className="ml-auto bg-rose-600 text-white text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tabular-nums">
              {activeLiveCount} Live
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('reels');
            setSelectedProfileUser(null);
          }}
          className={navBtn('reels')}
        >
          <div className="w-8 h-8 rounded-lg bg-pink-100 dark:bg-pink-900/40 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
            <Film size={17} />
          </div>
          Reels Hub
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('marketplace');
            setSelectedProfileUser(null);
          }}
          className={navBtn('marketplace')}
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShoppingBag size={17} />
          </div>
          Marketplace
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('events');
            setSelectedProfileUser(null);
          }}
          className={navBtn('events')}
        >
          <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Calendar size={17} />
          </div>
          Events & Meetups
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('groups');
            setSelectedProfileUser(null);
          }}
          className={navBtn('groups')}
        >
          <div className="w-8 h-8 rounded-lg bg-cyan-100 dark:bg-cyan-900/40 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
            <Users size={17} />
          </div>
          Groups Hub
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('pages');
            setSelectedProfileUser(null);
          }}
          className={navBtn('pages')}
        >
          <div className="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Flag size={17} />
          </div>
          Pages Directory
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('notifications');
            setSelectedProfileUser(null);
          }}
          className={navBtn('notifications')}
        >
          <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Award size={17} />
          </div>
          Notifications
          {unreadNotifs > 0 && (
            <span className="ml-auto bg-rose-600 text-white text-xs px-2 py-0.5 rounded-full font-bold tabular-nums">
              {unreadNotifs}
            </span>
          )}
        </button>

        {(currentUser.isFounder || currentUser.isAdmin) && (
          <button
            type="button"
            onClick={() => {
              setActiveTab('admin');
              setSelectedProfileUser(null);
            }}
            className={navBtn('admin')}
          >
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                currentUser.isFounder
                  ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400'
                  : 'bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400'
              }`}
            >
              {currentUser.isFounder ? <Crown size={17} /> : <Shield size={17} />}
            </div>
            {currentUser.isFounder ? 'Founder Control Center' : 'Admin Dashboard'}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setActiveTab('settings');
            setSelectedProfileUser(null);
          }}
          className={navBtn('settings')}
        >
          <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
            <Settings size={17} />
          </div>
          Settings & Privacy
        </button>
      </div>
    </aside>
  );
}
