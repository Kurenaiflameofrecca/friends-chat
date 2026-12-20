import React, { useEffect } from 'react';
import {
  X,
  Film,
  Radio,
  UsersRound,
  Flag,
  ShoppingBag,
  Calendar,
  Bookmark,
  Bell,
  Sparkles,
  Settings,
  ShieldCheck,
  Crown,
  Moon,
  Sun,
  LogOut,
  ChevronRight,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { canViewLiveStream, useLiveStreams } from '../utils/liveStore';
import { db } from '../services/db';

interface MobileHubDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileHubDrawer({ isOpen, onClose }: MobileHubDrawerProps) {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    setSelectedProfileUser,
    darkMode,
    setDarkMode,
    notifications,
    openLiveStream,
    logout,
  } = useAuth();

  const liveStreams = useLiveStreams();
  const activeLives = liveStreams.filter(
    (s) => s.status === 'live' && canViewLiveStream(s, currentUser)
  );
  const unreadNotifs = notifications.filter(
    (n) => n.userId === currentUser.id && !n.read
  ).length;
  const savedCount = (currentUser.savedPosts || []).length;
  const reportsCount = db.getReports().length;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const navigate = (tabId: string) => {
    setSelectedProfileUser(null);
    setActiveTab(tabId);
    onClose();
  };

  const hubItems = [
    {
      id: 'reels',
      label: 'Reels Hub',
      subtitle: 'Short videos',
      icon: Film,
      iconClass: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400',
      badge: 0,
    },
    {
      id: 'live',
      label: 'Live Video',
      subtitle: activeLives.length > 0 ? `${activeLives.length} live now` : 'Go live & watch',
      icon: Radio,
      iconClass: 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400',
      badge: activeLives.length,
      badgeUrgent: activeLives.length > 0,
    },
    {
      id: 'groups',
      label: 'Groups',
      subtitle: 'Communities',
      icon: UsersRound,
      iconClass: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400',
      badge: 0,
    },
    {
      id: 'pages',
      label: 'Pages',
      subtitle: 'Creators & brands',
      icon: Flag,
      iconClass: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
      badge: 0,
    },
    {
      id: 'marketplace',
      label: 'Marketplace',
      subtitle: 'Buy & sell',
      icon: ShoppingBag,
      iconClass: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
      badge: 0,
    },
    {
      id: 'events',
      label: 'Events',
      subtitle: 'Meetups & RSVP',
      icon: Calendar,
      iconClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
      badge: 0,
    },
    {
      id: 'saved',
      label: 'Saved Posts',
      subtitle: 'Bookmarks',
      icon: Bookmark,
      iconClass: 'bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400',
      badge: savedCount,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      subtitle: 'Activity & alerts',
      icon: Bell,
      iconClass: 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400',
      badge: unreadNotifs,
      badgeUrgent: unreadNotifs > 0,
    },
    {
      id: 'friends',
      label: 'Friends',
      subtitle: 'People & requests',
      icon: Users,
      iconClass: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400',
      badge: currentUser.friendRequests.length,
      badgeUrgent: currentUser.friendRequests.length > 0,
    },
    {
      id: 'beta-ai',
      label: 'Beta AI',
      subtitle: 'Smart assistant',
      icon: Sparkles,
      iconClass: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400',
      badge: 0,
    },
  ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Explore FRIENDS CHAT Menu"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden animate-modal-pop">
        {/* Handle + Header */}
        <div className="pt-2.5 px-5 pb-3 border-b border-slate-200/80 dark:border-slate-800">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white tracking-tight">
                Menu &amp; Hubs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Everything on FRIENDS CHAT
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={darkMode ? 'Light Mode' : 'Dark Mode'}
              >
                {darkMode ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close menu"
              >
                <X size={19} />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Profile Quick Card */}
          <button
            type="button"
            onClick={() => {
              setSelectedProfileUser(currentUser);
              setActiveTab('profile');
              onClose();
            }}
            className="w-full min-h-[56px] flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-11 h-11 rounded-full shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {currentUser.name}
                  </span>
                  {currentUser.isFounder && <FounderBadge size="xs" />}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  View your profile · @{currentUser.username}
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-slate-400 shrink-0" />
          </button>

          {/* Active Live Spotlight */}
          {activeLives.length > 0 && (
            <button
              type="button"
              onClick={() => {
                openLiveStream(activeLives[0].id);
                onClose();
              }}
              className="w-full min-h-[52px] flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-rose-100">
                    Live Now ({activeLives.length})
                  </p>
                  <p className="text-sm font-bold truncate">
                    {activeLives[0].title || `${activeLives[0].hostName} is Live`}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-bold shrink-0">
                Join
              </span>
            </button>
          )}

          {/* Hubs Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {hubItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`min-h-[56px] flex items-center gap-3 p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-400 dark:border-blue-700'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.iconClass}`}
                  >
                    <Icon size={19} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {item.label}
                      </span>
                      {item.badge > 0 && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ${
                            item.badgeUrgent
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Admin / Founder Control Center + Settings + Log Out */}
          <div className="space-y-2 pt-1 border-t border-slate-200/80 dark:border-slate-800">
            {(currentUser.isFounder || currentUser.isAdmin) && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 font-bold text-sm cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {currentUser.isFounder ? <Crown size={18} /> : <ShieldCheck size={18} />}
                  {currentUser.isFounder ? 'Founder Control Center' : 'Admin Console'}
                </span>
                {reportsCount > 0 && (
                  <span className="text-[11px] font-bold bg-rose-600 text-white px-2 py-0.5 rounded-full tabular-nums">
                    {reportsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('settings')}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Settings size={18} className="text-slate-500 dark:text-slate-400" />
                Settings &amp; Privacy
              </span>
              <ChevronRight size={16} className="text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                logout();
              }}
              className="w-full min-h-[48px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold text-sm transition-colors cursor-pointer"
            >
              <LogOut size={18} />
              Log Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
