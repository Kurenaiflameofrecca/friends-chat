import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { RightSidebar } from './components/RightSidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileHubDrawer } from './components/MobileHubDrawer';
import { HomeFeed } from './pages/HomeFeed';
import { FriendsPage } from './pages/FriendsPage';
import { MessengerPage } from './pages/MessengerPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { GroupsPage } from './pages/GroupsPage';
import { PagesPage } from './pages/PagesPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { ReelsPage } from './pages/ReelsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { EventsPage } from './pages/EventsPage';
import { SavedPostsPage } from './pages/SavedPostsPage';
import { LiveVideoPage } from './pages/LiveVideoPage';
import { BetaAIPage } from './pages/BetaAIPage';
import { CreatePostModal, CreatePostMode } from './components/CreatePostModal';
import { SearchModal } from './components/SearchModal';
import { AuthModal } from './components/AuthModal';
import { MessageToast } from './components/MessageToast';
import { CallProvider } from './context/CallContext';
import { CallModal } from './components/CallModal';
import { OfflineIndicator } from './components/PWAInstallButton';

function MainApp() {
  const { activeTab } = useAuth();
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const [createPostMode, setCreatePostMode] = useState<CreatePostMode>('default');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const openCreatePost = (mode: CreatePostMode = 'default') => {
    setCreatePostMode(mode);
    setIsCreatePostOpen(true);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-dvh w-full max-w-[100vw] overflow-x-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenMenu={() => setIsMobileMenuOpen(true)}
      />

      <div className="flex justify-between w-full max-w-[1600px] mx-auto min-w-0">
        <Sidebar />

        <main
          className={`flex-1 min-w-0 w-full min-h-[calc(100dvh-3.5rem)] overflow-x-hidden ${
            activeTab === 'messenger' || activeTab === 'beta-ai'
              ? 'pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0'
              : 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-6'
          }`}
        >
          {activeTab === 'home' && <HomeFeed onOpenCreatePost={openCreatePost} />}
          {activeTab === 'friends' && <FriendsPage />}
          {activeTab === 'messenger' && <MessengerPage />}
          {activeTab === 'notifications' && <NotificationsPage />}
          {activeTab === 'profile' && <ProfilePage />}
          {activeTab === 'settings' && <SettingsPage />}
          {activeTab === 'groups' && <GroupsPage />}
          {activeTab === 'pages' && <PagesPage />}
          {activeTab === 'admin' && <AdminDashboard />}
          {activeTab === 'reels' && <ReelsPage />}
          {activeTab === 'marketplace' && <MarketplacePage />}
          {activeTab === 'events' && <EventsPage />}
          {activeTab === 'saved' && <SavedPostsPage />}
          {activeTab === 'live' && <LiveVideoPage />}
          {activeTab === 'beta-ai' && <BetaAIPage />}
        </main>

        {activeTab !== 'beta-ai' && <RightSidebar />}
      </div>

      <MobileBottomNav
        onOpenCreatePost={() => openCreatePost('default')}
        onOpenMenu={() => setIsMobileMenuOpen(true)}
        isMenuOpen={isMobileMenuOpen}
      />
      <MobileHubDrawer isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />
      <CreatePostModal
        isOpen={isCreatePostOpen}
        initialMode={createPostMode}
        onClose={() => setIsCreatePostOpen(false)}
      />
      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      <MessageToast />
      <CallModal />
    </div>
  );
}

function AppContent() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <AuthModal />;
  }

  return <MainApp />;
}

export default function App() {
  return (
    <AuthProvider>
      <CallProvider>
        <AppContent />
        <OfflineIndicator />
      </CallProvider>
    </AuthProvider>
  );
}
