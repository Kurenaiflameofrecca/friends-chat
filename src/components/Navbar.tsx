import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  Users,
  MessageCircle,
  Bell,
  Search,
  Moon,
  Sun,
  Settings,
  LogOut,
  ChevronDown,
  Film,
  ArrowLeft,
  Sparkles,
  Radio,
  LayoutGrid,
  QrCode,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareQRModal } from './ShareQRModal';
import { canViewLiveStream, useLiveStreams } from '../utils/liveStore';

interface NavbarProps {
  onOpenSearch: () => void;
  onOpenMenu: () => void;
}

export function Navbar({ onOpenSearch, onOpenMenu }: NavbarProps) {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    refreshHomeFeed,
    canGoBack,
    goBack,
    darkMode,
    setDarkMode,
    notifications,
    unreadMessagesCount,
    setActiveConversationId,
    markNotificationAsRead,
    markConversationAsRead,
    logout,
    setSelectedProfileUser,
    openLiveStream,
    openPage,
    users,
  } = useAuth();

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const rightActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showUserMenu && !showNotifMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (rightActionsRef.current && !rightActionsRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
        setShowNotifMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showUserMenu, showNotifMenu]);

  const unreadNotifs = notifications.filter((n) => n.userId === currentUser.id && !n.read).length;
  const liveStreams = useLiveStreams();
  const activeLives = liveStreams.filter((s) => s.status === 'live' && canViewLiveStream(s, currentUser));

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 h-14 px-2.5 sm:px-4 flex items-center justify-between gap-2 transition-colors">
      {/* Left: Back Button, Logo & Search */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 md:flex-none">
        {canGoBack && (
          <button
            type="button"
            onClick={goBack}
            title="Back"
            aria-label="Go back"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
        )}
        <div
          onClick={() => {
            void refreshHomeFeed();
          }}
          title="FRIENDS CHAT (Refresh Home)"
          aria-label="FRIENDS CHAT Home"
          className="flex items-center gap-2 cursor-pointer group shrink-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-display font-extrabold text-xl shadow-sm group-hover:scale-105 transition-transform">
            f
          </div>
          <span className="hidden md:inline font-display font-extrabold text-lg text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
            FRIENDS CHAT
          </span>
        </div>

        {/* Search Input Bar (compact icon button on narrow phones so top bar never crowds) */}
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          title="Search"
          className="flex items-center justify-center sm:justify-between gap-2 bg-slate-100 dark:bg-slate-800/90 w-9 h-9 sm:w-56 lg:w-64 sm:h-auto sm:px-3.5 sm:py-2 rounded-full cursor-pointer hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors text-slate-500 dark:text-slate-400 shrink-0"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="hidden sm:inline text-sm truncate">Search...</span>
          </span>
          <kbd className="hidden sm:inline-block text-[10px] font-semibold text-slate-400 dark:text-slate-500 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Center: Navigation Tabs */}
      <nav className="hidden md:flex items-center gap-1 h-full">
        <button
          type="button"
          onClick={() => {
            void refreshHomeFeed();
          }}
          className={`relative px-5 lg:px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'home'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Home (Refresh News Feed)"
        >
          <Home size={21} />
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('friends');
            setSelectedProfileUser(null);
          }}
          className={`relative px-5 lg:px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'friends'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Friends"
        >
          <Users size={21} />
          {currentUser.friendRequests.length > 0 && (
            <span className="absolute top-1.5 right-3.5 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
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
          className={`relative px-5 lg:px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'messenger'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Messenger"
        >
          <MessageCircle size={21} />
          {unreadMessagesCount > 0 && (
            <span className="absolute top-1.5 right-3.5 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
              {unreadMessagesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('reels');
            setSelectedProfileUser(null);
          }}
          className={`relative px-5 lg:px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'reels'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Reels"
        >
          <Film size={21} />
        </button>
      </nav>

      {/* Right: Actions, Notifications, Profile Dropdown */}
      <div ref={rightActionsRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {activeLives.length > 0 && (
          <button
            type="button"
            onClick={() => openLiveStream(activeLives[0].id)}
            title={`Watch Live: ${activeLives[0].title || activeLives[0].hostName}`}
            aria-label={`Watch ${activeLives.length} active live stream`}
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold tracking-wide flex items-center gap-1.5 shadow-sm animate-pulse cursor-pointer shrink-0"
          >
            <Radio size={14} />
            <span>LIVE</span>
            {activeLives.length > 1 && (
              <span className="bg-white/25 px-1.5 py-0.2 rounded-full text-[10px] tabular-nums">
                {activeLives.length}
              </span>
            )}
          </button>
        )}

        <PWAInstallButton />

        {/* Tablet Menu Trigger (md only — mobile uses bottom nav, desktop uses Sidebar) */}
        <button
          type="button"
          onClick={onOpenMenu}
          className="hidden md:flex lg:hidden w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          title="All Hubs & Menu"
          aria-label="Open All Hubs Menu"
        >
          <LayoutGrid size={18} />
        </button>

        {/* Beta AI Quick Access */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('beta-ai');
            setSelectedProfileUser(null);
          }}
          className={`h-9 w-9 sm:w-auto sm:h-10 sm:px-3 rounded-full flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
            activeTab === 'beta-ai'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
          }`}
          title="Open Beta AI"
          aria-label="Open Beta AI"
        >
          <Sparkles size={16} />
          <span className="hidden sm:inline">Beta AI</span>
        </button>

        {/* Dark Mode Toggle (hidden on narrow mobile; also inside Menu drawer & User dropdown) */}
        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className="hidden sm:flex w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifMenu(!showNotifMenu);
              setShowUserMenu(false);
            }}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              showNotifMenu
                ? 'bg-blue-100 text-blue-600 dark:bg-slate-800 dark:text-blue-400'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadNotifs > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold shadow tabular-nums">
                {unreadNotifs}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifMenu && (
            <div className="fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-[3.75rem] sm:top-auto sm:mt-2 sm:w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3 z-50 max-h-[70dvh] sm:max-h-96 overflow-y-auto">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Notifications
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('notifications');
                    setShowNotifMenu(false);
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                >
                  See all
                </button>
              </div>

              <div className="space-y-1.5">
                {notifications.filter((n) => n.userId === currentUser.id).length === 0 ? (
                  <p className="text-center text-slate-400 py-6 text-xs">No notifications yet.</p>
                ) : (
                  notifications
                    .filter((n) => n.userId === currentUser.id)
                    .slice(0, 6)
                    .map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => {
                          markNotificationAsRead(notif.id);
                          if (notif.type === 'message' && notif.targetId) {
                            markConversationAsRead(notif.targetId);
                            setActiveConversationId(notif.targetId);
                            setActiveTab('messenger');
                          } else if (notif.type === 'live') {
                            openLiveStream(notif.targetId);
                          } else if (notif.type === 'new_member') {
                            setActiveTab('admin');
                          } else if (notif.type === 'page_follow' && notif.targetId) {
                            openPage(notif.targetId);
                          } else if (notif.type === 'follow') {
                            const actorUser = users.find((u) => u.id === (notif.targetId || notif.actor.id));
                            if (actorUser) {
                              setSelectedProfileUser(actorUser);
                              setActiveTab('profile');
                            } else {
                              setActiveTab('friends');
                            }
                          } else if (notif.type === 'group_invite') {
                            setActiveTab('groups');
                          } else if (notif.type === 'friend_request' || notif.type === 'friend_accept') {
                            setActiveTab('friends');
                          } else {
                            setActiveTab('notifications');
                          }
                          setShowNotifMenu(false);
                        }}
                        className={`flex items-start gap-3 p-2.5 rounded-xl cursor-pointer transition-colors ${
                          notif.read
                            ? 'hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'bg-blue-50/80 dark:bg-slate-800/90 hover:bg-blue-100/80'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <Avatar src={notif.actor.avatar} alt={notif.actor.name} className="w-10 h-10 rounded-full shadow-xs" />
                          {notif.type === 'message' && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center border border-white dark:border-slate-900">
                              <MessageCircle size={9} className="fill-current" />
                            </span>
                          )}
                          {notif.type === 'live' && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center border border-white dark:border-slate-900">
                              <Radio size={9} />
                            </span>
                          )}
                          {notif.type === 'new_member' && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center border border-white dark:border-slate-900">
                              <UserPlus size={9} />
                            </span>
                          )}
                        </div>
                        <div className="flex-1 text-xs min-w-0">
                          <span className="font-bold text-slate-900 dark:text-white">{notif.actor.name} </span>
                          <span className="text-slate-700 dark:text-slate-300">{notif.content}</span>
                          <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                            {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                        {!notif.read && <div className="w-2 h-2 bg-blue-600 rounded-full self-center shrink-0" />}
                      </div>
                    ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifMenu(false);
            }}
            className="flex items-center gap-1.5 p-0.5 sm:p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Account menu"
          >
            <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-8 h-8 sm:w-9 sm:h-9 rounded-full ring-2 ring-blue-500/40 shadow-xs" />
            <ChevronDown size={14} className="text-slate-600 dark:text-slate-300 hidden sm:block" />
          </button>

          {/* User Menu Dropdown */}
          {showUserMenu && (
            <div className="fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-[3.75rem] sm:top-auto sm:mt-2 sm:w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3 z-50 max-h-[80dvh] overflow-y-auto">
              <div
                onClick={() => {
                  setSelectedProfileUser(currentUser);
                  setActiveTab('profile');
                  setShowUserMenu(false);
                }}
                className="flex items-center gap-3 p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer transition-colors mb-2"
              >
                <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-11 h-11 rounded-full shadow-xs" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">{currentUser.name}</h4>
                    {currentUser.isFounder && <FounderBadge size="xs" />}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">See your profile</p>
                </div>
              </div>

              <hr className="border-slate-200 dark:border-slate-800 my-2" />

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setDarkMode(!darkMode);
                  }}
                  className="sm:hidden w-full flex items-center gap-3 p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-sm text-slate-800 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                    {darkMode ? <Sun size={16} /> : <Moon size={16} />}
                  </div>
                  {darkMode ? 'Light Mode' : 'Dark Mode'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowQrModal(true);
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-sm text-slate-800 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
                    <QrCode size={16} />
                  </div>
                  Share App QR Code
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('settings');
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-sm text-slate-800 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                    <Settings size={16} />
                  </div>
                  Settings &amp; Privacy
                </button>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setShowUserMenu(false);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center">
                    <LogOut size={16} />
                  </div>
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <ShareQRModal isOpen={showQrModal} onClose={() => setShowQrModal(false)} />
    </header>
  );
}
