import React from 'react';
import { Home, Users, PlusSquare, MessageCircle, LayoutGrid } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canViewLiveStream, useLiveStreams } from '../utils/liveStore';

interface MobileBottomNavProps {
  onOpenCreatePost: () => void;
  onOpenMenu: () => void;
  isMenuOpen?: boolean;
}

const HUB_TABS = new Set([
  'reels',
  'live',
  'groups',
  'pages',
  'marketplace',
  'events',
  'saved',
  'notifications',
  'beta-ai',
  'settings',
  'admin',
]);

export function MobileBottomNav({
  onOpenCreatePost,
  onOpenMenu,
  isMenuOpen = false,
}: MobileBottomNavProps) {
  const {
    activeTab,
    setActiveTab,
    setSelectedProfileUser,
    refreshHomeFeed,
    unreadMessagesCount,
    notifications,
    currentUser,
  } = useAuth();

  const liveStreams = useLiveStreams();
  const activeLivesCount = liveStreams.filter(
    (s) => s.status === 'live' && canViewLiveStream(s, currentUser)
  ).length;
  const unreadNotifs = notifications.filter(
    (n) => n.userId === currentUser.id && !n.read
  ).length;
  const menuBadge = unreadNotifs + activeLivesCount;

  const items = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      badge: 0,
      isActive: !isMenuOpen && activeTab === 'home',
      onClick: () => {
        void refreshHomeFeed();
      },
    },
    {
      id: 'friends',
      label: 'Friends',
      icon: Users,
      badge: currentUser.friendRequests.length,
      isActive: !isMenuOpen && activeTab === 'friends',
      onClick: () => {
        setActiveTab('friends');
        setSelectedProfileUser(null);
      },
    },
    {
      id: 'create',
      label: 'Post',
      icon: PlusSquare,
      badge: 0,
      isCreate: true,
      isActive: false,
      onClick: onOpenCreatePost,
    },
    {
      id: 'messenger',
      label: 'Chat',
      icon: MessageCircle,
      badge: unreadMessagesCount,
      isActive: !isMenuOpen && activeTab === 'messenger',
      onClick: () => {
        setActiveTab('messenger');
        setSelectedProfileUser(null);
      },
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: LayoutGrid,
      badge: menuBadge,
      isActive: isMenuOpen || HUB_TABS.has(activeTab),
      onClick: onOpenMenu,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[3.5rem] h-[calc(3.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-5 items-center px-1"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              item.isCreate
                ? 'text-blue-600 dark:text-blue-400'
                : item.isActive
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Icon size={item.isCreate ? 22 : 20} strokeWidth={item.isActive || item.isCreate ? 2.4 : 2} />
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </div>
            <span className={`text-[10px] tracking-tight leading-none ${item.isActive ? 'font-bold' : 'font-medium'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
