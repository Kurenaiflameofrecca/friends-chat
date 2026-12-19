import React, { useState } from 'react';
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
  ShoppingBag,
  Calendar,
  Globe,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { FounderBadge } from './FounderBadge';

export function Navbar({ onOpenSearch }: { onOpenSearch: () => void }) {
  const { 
    currentUser, 
    users, 
    activeTab, 
    setActiveTab,
    canGoBack,
    goBack,
    darkMode, 
    setDarkMode, 
    notifications, 
    unreadMessagesCount,
    setActiveConversationId,
    markNotificationAsRead,
    markConversationAsRead,
    switchUser,
    logout,
    setSelectedProfileUser
  } = useAuth();

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showAccountSwitcher, setShowAccountSwitcher] = useState(false);

  const unreadNotifs = notifications.filter(n => n.userId === currentUser.id && !n.read).length;

  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 h-14 px-4 flex items-center justify-between transition-colors">
      {/* Left: Back Button, Logo & Search */}
      <div className="flex items-center gap-2 sm:gap-3">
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
            setActiveTab('home');
            setSelectedProfileUser(null);
          }}
          title="FRIENDS CHAT"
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

        {/* Search Input Bar */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex items-center justify-between gap-2 bg-slate-100 dark:bg-slate-800/90 px-3.5 py-2 rounded-full cursor-pointer hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors w-40 sm:w-64 text-slate-500 dark:text-slate-400"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search size={15} className="text-slate-400 shrink-0" />
            <span className="text-xs sm:text-sm truncate">Search FRIENDS CHAT...</span>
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
            setActiveTab('home');
            setSelectedProfileUser(null);
          }}
          className={`relative px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'home'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Home"
        >
          <Home size={21} />
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('friends');
            setSelectedProfileUser(null);
          }}
          className={`relative px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'friends'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Friends"
        >
          <Users size={21} />
          {currentUser.friendRequests.length > 0 && (
            <span className="absolute top-1.5 right-4 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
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
          className={`relative px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
            activeTab === 'messenger'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-slate-800/50 rounded-xl h-10 my-auto'
          }`}
          title="Messenger"
        >
          <MessageCircle size={21} />
          {unreadMessagesCount > 0 && (
            <span className="absolute top-1.5 right-4 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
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
          className={`relative px-6 h-full flex items-center justify-center border-b-2 transition-colors cursor-pointer ${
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
      <div className="flex items-center gap-2">
        {/* Beta AI Quick Access */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('beta-ai');
            setSelectedProfileUser(null);
          }}
          className={`h-10 px-3 rounded-full flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'beta-ai'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
          }`}
          title="Open Beta AI"
          aria-label="Open Beta AI"
        >
          <Sparkles size={15} />
          <span className="hidden sm:inline">Beta AI</span>
        </button>

        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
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
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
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
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-3 z-50 max-h-96 overflow-y-auto">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-bold text-base text-gray-900 dark:text-white">Notifications</h3>
                <button 
                  onClick={() => { setActiveTab('notifications'); setShowNotifMenu(false); }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                >
                  See all
                </button>
              </div>

              <div className="space-y-1.5">
                {notifications.filter(n => n.userId === currentUser.id).length === 0 ? (
                  <p className="text-center text-gray-400 py-6 text-xs">No notifications yet.</p>
                ) : (
                  notifications.filter(n => n.userId === currentUser.id).slice(0, 5).map(notif => (
                    <div 
                      key={notif.id}
                      onClick={() => {
                        markNotificationAsRead(notif.id);
                        if (notif.type === 'message' && notif.targetId) {
                          markConversationAsRead(notif.targetId);
                          setActiveConversationId(notif.targetId);
                          setActiveTab('messenger');
                        } else if (notif.type === 'friend_request' || notif.type === 'friend_accept') {
                          setActiveTab('friends');
                        } else {
                          setActiveTab('notifications');
                        }
                        setShowNotifMenu(false);
                      }}
                      className={`flex items-start gap-3 p-2.5 rounded-xl cursor-pointer transition-all ${
                        notif.read ? 'hover:bg-gray-100 dark:hover:bg-gray-800' : 'bg-blue-50/80 dark:bg-gray-800/90 hover:bg-blue-100'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <Avatar src={notif.actor.avatar} alt={notif.actor.name} className="w-10 h-10 rounded-full shadow-xs" />
                        {notif.type === 'message' && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center border border-white dark:border-gray-900">
                            <MessageCircle size={9} className="fill-current" />
                          </span>
                        )}
                      </div>
                      <div className="flex-1 text-xs">
                        <span className="font-bold text-gray-900 dark:text-white">{notif.actor.name} </span>
                        <span className="text-gray-700 dark:text-gray-300">{notif.content}</span>
                        <div className="text-[10px] text-gray-400 mt-1">
                          {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      {!notif.read && <div className="w-2.5 h-2.5 bg-blue-600 rounded-full self-center" />}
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
            onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifMenu(false); }}
            className="flex items-center gap-2 p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
          >
            <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-9 h-9 rounded-full ring-2 ring-blue-500/50 shadow-xs" />
            <ChevronDown size={14} className="text-gray-600 dark:text-gray-300 hidden sm:block" />
          </button>

          {/* User Menu Dropdown */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-3 z-50">
              <div 
                onClick={() => { 
                  setSelectedProfileUser(currentUser); 
                  setActiveTab('profile'); 
                  setShowUserMenu(false); 
                }}
                className="flex items-center gap-3 p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl cursor-pointer transition-all mb-2"
              >
                <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-11 h-11 rounded-full shadow-xs" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="font-bold text-gray-900 dark:text-white text-sm truncate">{currentUser.name}</h4>
                    {currentUser.isFounder && <FounderBadge size="xs" />}
                  </div>
                  <p className="text-xs text-gray-500">See your profile</p>
                </div>
              </div>

              <hr className="border-gray-200 dark:border-gray-800 my-2" />

              <div className="space-y-1">
                <button
                  onClick={() => { setActiveTab('settings'); setShowUserMenu(false); }}
                  className="w-full flex items-center gap-3 p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl text-sm text-gray-800 dark:text-gray-200 font-semibold transition-all"
                >
                  <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300">
                    <Settings size={16} />
                  </div>
                  Settings & Privacy
                </button>

                <button
                  onClick={() => setShowAccountSwitcher(!showAccountSwitcher)}
                  className="w-full flex items-center justify-between p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl text-sm text-gray-800 dark:text-gray-200 font-semibold transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Users size={16} />
                    </div>
                    Switch Account
                  </div>
                  <ChevronDown size={14} className={`transform transition-transform ${showAccountSwitcher ? 'rotate-180' : ''}`} />
                </button>

                {/* Account Switcher Sublist */}
                {showAccountSwitcher && (
                  <div className="pl-4 py-2 space-y-1 bg-gray-50 dark:bg-gray-950 rounded-xl my-1">
                    {users.map(u => (
                      <div
                        key={u.id}
                        onClick={() => {
                          switchUser(u.id);
                          setShowUserMenu(false);
                          setShowAccountSwitcher(false);
                        }}
                        className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-all ${
                          u.id === currentUser.id ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 font-bold' : 'hover:bg-gray-200 dark:hover:bg-gray-800'
                        }`}
                      >
                        <Avatar src={u.avatar} alt={u.name} className="w-7 h-7 rounded-full shrink-0" />
                        <span className="text-xs truncate flex-1">{u.name}</span>
                        {u.id === currentUser.id && u.isFounder && <FounderBadge size="xs" />}
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => { logout(); setShowUserMenu(false); }}
                  className="w-full flex items-center gap-3 p-2.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 rounded-xl text-sm font-semibold transition-all"
                >
                  <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                    <LogOut size={16} />
                  </div>
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
