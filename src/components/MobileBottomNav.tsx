import React from 'react';
import { Home, Users, PlusSquare, MessageCircle, Film } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function MobileBottomNav({ onOpenCreatePost }: { onOpenCreatePost: () => void }) {
  const { activeTab, setActiveTab, setSelectedProfileUser, unreadMessagesCount, currentUser } = useAuth();

  const items = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      badge: 0,
      onClick: () => {
        setActiveTab('home');
        setSelectedProfileUser(null);
      },
    },
    {
      id: 'friends',
      label: 'Friends',
      icon: Users,
      badge: currentUser.friendRequests.length,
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
      onClick: onOpenCreatePost,
      isCreate: true,
    },
    {
      id: 'messenger',
      label: 'Chat',
      icon: MessageCircle,
      badge: unreadMessagesCount,
      onClick: () => {
        setActiveTab('messenger');
        setSelectedProfileUser(null);
      },
    },
    {
      id: 'reels',
      label: 'Reels',
      icon: Film,
      badge: 0,
      onClick: () => {
        setActiveTab('reels');
        setSelectedProfileUser(null);
      },
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-5 items-center px-1"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = !item.isCreate && activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              item.isCreate
                ? 'text-blue-600 dark:text-blue-400'
                : isActive
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Icon size={item.isCreate ? 22 : 20} strokeWidth={isActive || item.isCreate ? 2.4 : 2} />
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-rose-600 text-white text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </div>
            <span className={`text-[10px] tracking-tight leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
