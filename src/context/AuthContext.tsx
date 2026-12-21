import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User, Post, Comment, Notification, Conversation, Message, MessageAudio, MessageVideo, ReactionType } from '../types';
import { db, FOUNDER_EMAIL } from '../services/db';
import { getReactionOption } from '../components/ReactionPicker';
import {
  getUserSettings,
  applyVisualPreferences,
  NotificationSoundStyle,
  getUserPassword,
  setUserPassword,
  unhideDeviceAccount,
  rememberDeviceAccount,
} from '../utils/settingsStore';
import { getLiveStreams, applyCloudLiveStreams, deleteLiveStream } from '../utils/liveStore';

export interface RegisterPayload {
  name?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  contact: string; // mobile number or email
  password: string;
  birthday?: string;
  age?: number;
  phoneVerified?: boolean;
  gender?: string;
  location?: string;
  bio?: string;
}

const isEmailLike = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
export const normalizePhone = (val: string) => val.replace(/[\s\-().]/g, '');
export const isPhoneLike = (val: string) => /^\+?\d{7,15}$/.test(normalizePhone(val));

export function isPhoneMatch(p1?: string, p2?: string): boolean {
  if (!p1 || !p2) return false;
  const c1 = p1.trim();
  const c2 = p2.trim();
  if (!c1 || !c2) return false;
  if (c1.toLowerCase() === c2.toLowerCase()) return true;

  const d1 = c1.replace(/\D/g, '');
  const d2 = c2.replace(/\D/g, '');
  if (!d1 || !d2) return false;
  if (d1 === d2) return true;

  // Handles comparison between local (e.g. 0917..., 11 digits), international (e.g. 63917..., 12 digits), and plain (917..., 10 digits)
  if (d1.length >= 9 && d2.length >= 9) {
    if (d1.slice(-10) === d2.slice(-10)) return true;
    if (d1.slice(-9) === d2.slice(-9)) return true;
  }
  return false;
}

export function findUserByIdentifier(usersList: User[], identifier: string): User | undefined {
  const trimmed = identifier.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  const lowerWithoutAt = lower.replace(/^@/, '');

  return usersList.find((u) => {
    // 1. Email match
    if (u.email && u.email.toLowerCase() === lower) return true;
    // 2. Phone match (handles +63, 09, spaces, dashes)
    if (u.phone && isPhoneMatch(u.phone, trimmed)) return true;
    // 3. Username match (e.g. sarahj or @sarahj)
    if (u.username) {
      const uLower = u.username.toLowerCase();
      if (uLower === lower || uLower === lowerWithoutAt) return true;
    }
    // 4. Exact full name match
    if (u.name && u.name.toLowerCase() === lower) return true;
    return false;
  });
}

export interface MessageToastData {
  id: string;
  conversationId: string;
  senderName: string;
  senderAvatar: string;
  preview: string;
  isImageOnly: boolean;
  mediaType?: 'image' | 'voice' | 'music' | 'video';
  isOnline: boolean;
  createdAt: string;
}

interface AuthContextType {
  currentUser: User;
  isAuthenticated: boolean;
  users: User[];
  posts: Post[];
  comments: Comment[];
  notifications: Notification[];
  conversations: Conversation[];
  messages: Message[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isRefreshingFeed: boolean;
  feedRefreshNonce: number;
  refreshHomeFeed: () => Promise<void>;
  syncNow: () => Promise<void>;
  canGoBack: boolean;
  goBack: () => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  selectedProfileUser: User | null;
  setSelectedProfileUser: (user: User | null) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  selectedPageId: string | null;
  setSelectedPageId: (id: string | null) => void;
  openPage: (pageId: string) => void;
  watchLiveStreamId: string | null;
  setWatchLiveStreamId: (id: string | null) => void;
  openLiveStream: (streamId?: string) => void;
  notifyUsersWentLive: (streamId: string, title: string, audience: 'public' | 'friends' | 'only_me') => void;
  refreshNotifications: () => void;
  unreadMessagesCount: number;
  activeMessageToast: MessageToastData | null;
  dismissMessageToast: () => void;
  activeSocialNotifToast: Notification | null;
  dismissSocialNotifToast: () => void;

  login: (identifier: string, pass: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  resetPassword: (identifier: string, newPass: string) => Promise<{ ok: boolean; error?: string }>;
  register: (payload: RegisterPayload) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  switchUser: (userId: string) => void;
  updateUserProfile: (updated: Partial<User>) => { ok: boolean; error?: string };

  createPost: (
    content: string,
    image?: string,
    privacy?: 'public' | 'friends' | 'only_me',
    extra?: Partial<Pick<Post, 'liveStreamId' | 'videoUrl' | 'media' | 'bgStyle' | 'feeling' | 'poll' | 'groupId' | 'pageId' | 'isPinned' | 'isFounderUpdate'>>
  ) => void;
  upsertLivePost: (
    liveStreamId: string,
    content: string,
    image?: string,
    privacy?: 'public' | 'friends' | 'only_me',
    videoUrl?: string
  ) => void;
  removeLiveBroadcast: (streamId: string) => void;
  likePost: (postId: string) => void;
  reactToPost: (postId: string, reaction: ReactionType) => void;
  voteOnPoll: (postId: string, optionIndex: number) => void;
  addComment: (postId: string, content: string) => void;
  likeComment: (commentId: string) => void;
  deleteComment: (commentId: string) => void;
  deletePost: (postId: string) => void;
  updatePost: (
    postId: string,
    updates: Partial<Pick<Post, 'content' | 'privacy' | 'media' | 'image' | 'videoUrl' | 'isPinned' | 'isFounderUpdate'>>
  ) => void;
  togglePinPost: (postId: string) => void;
  sharePost: (
    postId: string,
    caption?: string,
    privacy?: 'public' | 'friends' | 'only_me',
    shareToFeed?: boolean
  ) => void;
  updateStatusNote: (note: string) => void;

  sendFriendRequest: (userId: string) => void;
  acceptFriendRequest: (userId: string) => void;
  rejectFriendRequest: (userId: string) => void;
  removeFriend: (userId: string) => void;
  followUser: (userId: string) => void;

  sendMessage: (
    conversationId: string,
    text: string,
    image?: string,
    audio?: MessageAudio,
    marketplaceItem?: Message['marketplaceItem'],
    sharedPost?: Message['sharedPost'],
    video?: MessageVideo
  ) => void;
  unsendMessage: (messageId: string) => void;
  reactToMessage: (messageId: string, reaction: ReactionType) => void;
  startConversation: (recipientId: string) => string;
  markConversationAsRead: (conversationId: string) => void;
  markNotificationAsRead: (notifId: string) => void;
  markAllNotificationsAsRead: () => void;
  clearReadNotifications: () => void;
  deleteCurrentAccount: () => { ok: boolean; error?: string };
  claimFounderStatus: () => void;
  toggleUserAdmin: (userId: string) => void;
  toggleBanUser: (userId: string) => void;
  founderDeleteUser: (userId: string) => { ok: boolean; error?: string };
  resolveReport: (reportId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function playMessageChime(style: NotificationSoundStyle = 'chime', volume = 75) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gainLevel = Math.max(0.01, Math.min(0.2, (volume / 100) * 0.12));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (style === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (style === 'bell') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1046.5, now);
      osc.frequency.exponentialRampToValueAtTime(784, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    } else if (style === 'soft') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(523.25, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel * 0.7, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<User[]>(db.getUsers());
  const [currentUser, setCurrentUser] = useState<User>(db.getCurrentUser());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('join') === '1' || params.get('signup') === '1' || params.get('mode') === 'signup') {
        localStorage.removeItem('fc_is_authenticated');
        return false;
      }
    }
    return localStorage.getItem('fc_is_authenticated') === 'true';
  });

  const [posts, setPosts] = useState<Post[]>(db.getPosts());
  const [comments, setComments] = useState<Comment[]>(db.getComments());
  const [notifications, setNotifications] = useState<Notification[]>(db.getNotifications());
  const [conversations, setConversations] = useState<Conversation[]>(db.getConversations());
  const [messages, setMessages] = useState<Message[]>(db.getMessages());

  const [activeTab, setActiveTabState] = useState<string>('home');
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);
  const [feedRefreshNonce, setFeedRefreshNonce] = useState(0);
  const [tabHistory, setTabHistory] = useState<string[]>([]);
  const tabHistoryRef = useRef<string[]>([]);

  const setActiveTab = useCallback((nextTab: string) => {
    const prevTab = activeTabRef.current;
    if (nextTab === prevTab) return;
    const nextHist = [...tabHistoryRef.current.slice(-29), prevTab];
    tabHistoryRef.current = nextHist;
    setTabHistory(nextHist);
    activeTabRef.current = nextTab;
    setActiveTabState(nextTab);
  }, []);

  const canGoBack = tabHistory.length > 0 || activeTab !== 'home';

  const goBack = useCallback(() => {
    const currentHist = tabHistoryRef.current;
    if (currentHist.length === 0) {
      activeTabRef.current = 'home';
      setActiveTabState('home');
      return;
    }
    const previousTab = currentHist[currentHist.length - 1] || 'home';
    const nextHist = currentHist.slice(0, -1);
    tabHistoryRef.current = nextHist;
    setTabHistory(nextHist);
    activeTabRef.current = previousTab;
    setActiveTabState(previousTab);
  }, []);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('fc_dark_mode') === 'true';
  });
  const [selectedProfileUser, setSelectedProfileUser] = useState<User | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [watchLiveStreamId, setWatchLiveStreamId] = useState<string | null>(null);
  const [activeMessageToast, setActiveMessageToast] = useState<MessageToastData | null>(null);
  const [activeSocialNotifToast, setActiveSocialNotifToast] = useState<Notification | null>(null);

  const seenMessageIdsRef = useRef<Set<string>>(new Set(db.getMessages().map(m => m.id)));
  const seenNotificationIdsRef = useRef<Set<string>>(new Set(db.getNotifications().map(n => n.id)));
  const hasInitializedNotifsRef = useRef(false);
  const hasSeededCloudRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  const activeConvRef = useRef(activeConversationId);
  const currentUserIdRef = useRef(currentUser.id);
  const isAuthenticatedRef = useRef(isAuthenticated);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    activeConvRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    currentUserIdRef.current = currentUser.id;
  }, [currentUser.id]);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    localStorage.setItem('fc_dark_mode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    applyVisualPreferences(getUserSettings(currentUser.id));
  }, [currentUser.id]);

  useEffect(() => {
    localStorage.setItem('fc_is_authenticated', String(isAuthenticated));
  }, [isAuthenticated]);

  // Clean up legacy auto-friend user_1 on newly registered accounts so new accounts start with 0 friends
  useEffect(() => {
    if (
      currentUser.id.startsWith('user_') &&
      !['user_1', 'user_2', 'user_3', 'user_4', 'user_5', 'user_6'].includes(currentUser.id) &&
      currentUser.friends.length === 1 &&
      currentUser.friends[0] === 'user_1' &&
      !localStorage.getItem(`fc_cleaned_auto_friend_${currentUser.id}`)
    ) {
      localStorage.setItem(`fc_cleaned_auto_friend_${currentUser.id}`, 'true');
      const updatedMe = { ...currentUser, friends: [] };
      db.updateUser(updatedMe);
      setCurrentUser(updatedMe);
      const sarah = db.getUsers().find((u) => u.id === 'user_1');
      if (sarah) {
        sarah.friends = sarah.friends.filter((id) => id !== currentUser.id);
        db.updateUser(sarah);
      }
      setUsers(db.getUsers());
    }
  }, [currentUser]);

  const dismissMessageToast = useCallback(() => {
    setActiveMessageToast(null);
  }, []);

  const dismissSocialNotifToast = useCallback(() => {
    setActiveSocialNotifToast(null);
  }, []);

  const openPage = useCallback((pageId: string) => {
    setSelectedPageId(pageId);
    setActiveTab('pages');
  }, [setActiveTab]);

  const refreshNotifications = useCallback(() => {
    setNotifications(db.getNotifications());
  }, []);

  const showToastForUnreadMessage = useCallback((userId: string) => {
    const prefs = getUserSettings(userId);
    if (!prefs.messagePopups || prefs.doNotDisturb) return;

    const allConvs = db.getConversations();
    const allMsgs = db.getMessages();

    const unreadConvs = allConvs
      .filter(c => c.participantIds.includes(userId) && (c.unreadCount?.[userId] || 0) > 0)
      .sort((a, b) => new Date(b.lastMessageTime || 0).getTime() - new Date(a.lastMessageTime || 0).getTime());

    if (unreadConvs.length === 0) return;

    const latestConv = unreadConvs[0];
    const latestIncoming = [...allMsgs]
      .reverse()
      .find(m => m.conversationId === latestConv.id && m.senderId !== userId && !m.isUnsent);

    if (!latestIncoming) return;

    const senderInfo = latestConv.participants[latestIncoming.senderId];
    const hasText = Boolean(latestIncoming.text?.trim());
    const mediaType: MessageToastData['mediaType'] = hasText
      ? undefined
      : latestIncoming.video
      ? 'video'
      : latestIncoming.audio
      ? latestIncoming.audio.type
      : latestIncoming.image
      ? 'image'
      : undefined;
    const preview = latestIncoming.marketplaceItem
      ? `🛍️ ${latestIncoming.marketplaceItem.title}: ${latestIncoming.text || 'Inquiry'}`
      : latestIncoming.sharedPost
      ? `Shared a post from ${latestIncoming.sharedPost.author.name}`
      : hasText
      ? latestIncoming.text
      : latestIncoming.video
      ? 'Sent you a video'
      : latestIncoming.audio
      ? latestIncoming.audio.type === 'music'
        ? latestIncoming.audio.name.replace(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus)$/i, '')
        : 'Sent a voice message'
      : 'Sent you a photo';

    setActiveMessageToast({
      id: latestIncoming.id,
      conversationId: latestConv.id,
      senderName: senderInfo?.name || 'Someone',
      senderAvatar: senderInfo?.avatar || '',
      preview,
      isImageOnly: mediaType === 'image',
      mediaType,
      isOnline: Boolean(senderInfo?.isOnline),
      createdAt: latestIncoming.createdAt,
    });
  }, []);

  const refreshData = useCallback((targetUserId?: string) => {
    const uid = targetUserId || currentUserIdRef.current;
    const latestUsers = db.getUsers();
    setUsers(latestUsers);
    setPosts(db.getPosts());
    setComments(db.getComments());
    setNotifications(db.getNotifications());
    setConversations(db.getConversations());
    setMessages(db.getMessages());
    const updatedCurrent = latestUsers.find(u => u.id === uid);
    if (updatedCurrent) {
      setCurrentUser(updatedCurrent);
    } else {
      // Current user was deleted (by Founder or in another window) — force sign out cleanly
      setActiveConversationId(null);
      setActiveMessageToast(null);
      setIsAuthenticated(false);
      localStorage.removeItem('fc_is_authenticated');
      if (latestUsers.length > 0) {
        db.setCurrentUser(latestUsers[0].id);
        setCurrentUser(latestUsers[0]);
      }
    }
  }, []);

  const pushServerMerge = useCallback((usersToSend: User[], deletedIdsToSend: string[]) => {
    void fetch('/api/sync/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ users: usersToSend, deletedUserIds: deletedIdsToSend }),
    }).catch(() => {});
  }, []);

  const lastServerVersionRef = useRef<number>(0);
  const upsertLockRef = useRef<{ user: User; until: number } | null>(null);

  const pushServerUpsertUser = useCallback(async (user: User) => {
    try {
      const res = await fetch('/api/sync/upsert-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user }),
      });
      if (res.ok) {
        const data = (await res.json()) as { version?: number };
        if (typeof data.version === 'number' && data.version > lastServerVersionRef.current) {
          lastServerVersionRef.current = data.version;
        }
      }
    } catch {
      // Ignore network error; next merge/upsert will sync
    }
  }, []);

  const applyServerSyncPayload = useCallback(
    (payload: { initialized?: boolean; version?: number; users?: User[]; deletedUserIds?: string[] }) => {
      if (!payload) return;
      const incomingVersion = typeof payload.version === 'number' ? payload.version : 0;
      const localDeleted = db.getDeletedUserIds();
      const serverDeleted = Array.isArray(payload.deletedUserIds) ? payload.deletedUserIds : [];
      const allDeleted = Array.from(new Set([...localDeleted, ...serverDeleted]));
      const allDeletedSet = new Set(allDeleted);

      if (allDeleted.length > localDeleted.length) {
        db.saveDeletedUserIds(allDeleted);
      }

      const localUsersBefore = db.getUsers();
      const idsToPurge = localUsersBefore
        .filter((u) => allDeletedSet.has(u.id))
        .map((u) => u.id);
      if (idsToPurge.length > 0 || serverDeleted.some((id) => !localDeleted.includes(id))) {
        db.purgeUsersLocally(allDeleted);
      }

      const localUsersAfterPurge = db.getUsers();

      if (!payload.initialized) {
        pushServerMerge(localUsersAfterPurge, allDeleted);
        refreshData();
        return;
      }

      const serverUsers = (Array.isArray(payload.users) ? payload.users : []).filter(
        (u) => u && u.id && !allDeletedSet.has(u.id)
      );
      const serverById = new Map(serverUsers.map((u) => [u.id, u]));
      const localOnlyUsers = localUsersAfterPurge.filter(
        (u) => !serverById.has(u.id) && !allDeletedSet.has(u.id)
      );

      // Reset version counter if server restarted with a lower version number
      if (incomingVersion > 0 && incomingVersion < lastServerVersionRef.current) {
        lastServerVersionRef.current = 0;
      }

      // Only overwrite existing local user fields when the server has a newer version than last applied
      const isNewerServerSnapshot =
        incomingVersion > lastServerVersionRef.current || lastServerVersionRef.current === 0;
      if (incomingVersion > lastServerVersionRef.current) {
        lastServerVersionRef.current = incomingVersion;
      }

      const baseUsers = isNewerServerSnapshot
        ? [...serverUsers, ...localOnlyUsers]
        : [
            ...localUsersAfterPurge.filter((u) => !allDeletedSet.has(u.id)),
            ...serverUsers.filter((su) => !localUsersAfterPurge.some((lu) => lu.id === su.id)),
          ];

      const lock = upsertLockRef.current;
      const activeLockUser = lock && Date.now() < lock.until ? lock.user : null;
      if (lock && Date.now() >= lock.until) {
        upsertLockRef.current = null;
      }

      const nextUsers =
        activeLockUser && !allDeletedSet.has(activeLockUser.id)
          ? baseUsers.some((u) => u.id === activeLockUser.id)
            ? baseUsers.map((u) => (u.id === activeLockUser.id ? activeLockUser : u))
            : [...baseUsers, activeLockUser]
          : baseUsers;

      if (JSON.stringify(localUsersAfterPurge) !== JSON.stringify(nextUsers)) {
        db.saveUsers(nextUsers);
      }

      if (localOnlyUsers.length > 0 || localDeleted.some((id) => !serverDeleted.includes(id))) {
        pushServerMerge(localOnlyUsers, allDeleted);
      }

      refreshData();
    },
    [pushServerMerge, refreshData]
  );

  // Show pop-up toast for any unread messages once when authenticated user enters
  const shownInitialToastForUserRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isAuthenticated) {
      shownInitialToastForUserRef.current = null;
      return;
    }
    if (shownInitialToastForUserRef.current === currentUser.id) return;
    shownInitialToastForUserRef.current = currentUser.id;
    showToastForUnreadMessage(currentUser.id);
  }, [isAuthenticated, currentUser.id, showToastForUnreadMessage]);

  const hasInitializedCloudRef = useRef(false);

  const fetchServerSync = useCallback(async () => {
    await Promise.all([
      fetch('/api/sync/state?_=' + Date.now())
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) applyServerSyncPayload(data);
        })
        .catch(() => {}),
      fetch('/api/cloud/data?_=' + Date.now())
        .then((res) => (res.ok ? res.json() : null))
        .then((cloudData) => {
          if (!cloudData) return;
          let changed = false;
          const uid = currentUserIdRef.current;

          if (Array.isArray(cloudData.conversations)) {
            const localConvs = db.getConversations();
            if (JSON.stringify(localConvs) !== JSON.stringify(cloudData.conversations)) {
              db.saveConversations(cloudData.conversations as never, false);
              changed = true;
            }
          }

          if (Array.isArray(cloudData.messages)) {
            const localMsgs = db.getMessages();
            const incomingMsgs = cloudData.messages as Message[];
            if (JSON.stringify(localMsgs) !== JSON.stringify(incomingMsgs)) {
              db.saveMessages(incomingMsgs, false);
              changed = true;
            }

            if (!hasInitializedCloudRef.current) {
              incomingMsgs.forEach((m) => seenMessageIdsRef.current.add(m.id));
              hasInitializedCloudRef.current = true;
            } else if (isAuthenticatedRef.current) {
              const newIncoming = incomingMsgs.filter(
                (m) => !seenMessageIdsRef.current.has(m.id) && m.senderId !== uid && !m.isUnsent
              );
              incomingMsgs.forEach((m) => seenMessageIdsRef.current.add(m.id));

              const latestConvs = db.getConversations();
              const myNewMsg = newIncoming.find((m) => {
                const conv = latestConvs.find((c) => c.id === m.conversationId);
                return conv?.participantIds.includes(uid);
              });

              if (myNewMsg) {
                const isViewingSameChat =
                  activeTabRef.current === 'messenger' &&
                  activeConvRef.current === myNewMsg.conversationId;
                if (!isViewingSameChat) {
                  const prefs = getUserSettings(uid);
                  const conv = latestConvs.find((c) => c.id === myNewMsg.conversationId);
                  const sender = conv?.participants[myNewMsg.senderId];
                  const hasText = Boolean(myNewMsg.text?.trim());
                  const mediaType: MessageToastData['mediaType'] = hasText
                    ? undefined
                    : myNewMsg.video
                    ? 'video'
                    : myNewMsg.audio
                    ? myNewMsg.audio.type
                    : myNewMsg.image
                    ? 'image'
                    : undefined;
                  const preview = myNewMsg.marketplaceItem
                    ? `🛍️ ${myNewMsg.marketplaceItem.title}: ${myNewMsg.text || 'Inquiry'}`
                    : myNewMsg.sharedPost
                    ? `Shared a post from ${myNewMsg.sharedPost.author.name}`
                    : hasText
                    ? myNewMsg.text
                    : myNewMsg.video
                    ? 'Sent you a video'
                    : myNewMsg.audio
                    ? myNewMsg.audio.type === 'music'
                      ? myNewMsg.audio.name.replace(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus)$/i, '')
                      : 'Sent a voice message'
                    : 'Sent you a photo';

                  if (prefs.messagePopups && !prefs.doNotDisturb) {
                    setActiveMessageToast({
                      id: myNewMsg.id,
                      conversationId: myNewMsg.conversationId,
                      senderName: sender?.name || 'Someone',
                      senderAvatar: sender?.avatar || '',
                      preview,
                      isImageOnly: mediaType === 'image',
                      mediaType,
                      isOnline: Boolean(sender?.isOnline),
                      createdAt: myNewMsg.createdAt,
                    });
                  }
                  if (prefs.messageSound && !prefs.doNotDisturb) {
                    playMessageChime(prefs.soundStyle, prefs.soundVolume);
                  }
                }
              }
            }
          }

          const serverDeletedItems = Array.isArray(cloudData.deletedItemIds)
            ? (cloudData.deletedItemIds as string[])
            : [];
          const localDeletedItems = db.getDeletedItemIds();
          const allDeletedItems = Array.from(new Set([...localDeletedItems, ...serverDeletedItems]));
          const deletedItemSet = new Set(allDeletedItems);
          if (allDeletedItems.length > localDeletedItems.length) {
            db.saveDeletedItemIds(allDeletedItems, false);
          }

          let collectionsChanged = false;

          if (Array.isArray(cloudData.posts) && cloudData.posts.length > 0) {
            const incomingPosts = (cloudData.posts as Post[]).filter((p) => !deletedItemSet.has(p.id));
            const localPosts = db.getPosts();
            if (JSON.stringify(localPosts) !== JSON.stringify(incomingPosts)) {
              db.savePosts(incomingPosts, false);
              changed = true;
            }
          } else if (deletedItemSet.size > 0) {
            const localPosts = db.getPosts();
            const filtered = localPosts.filter((p) => !deletedItemSet.has(p.id));
            if (filtered.length !== localPosts.length) {
              db.savePosts(filtered, false);
              changed = true;
            }
          }

          if (Array.isArray(cloudData.comments) && cloudData.comments.length > 0) {
            const incomingComments = (cloudData.comments as Comment[]).filter((c) => !deletedItemSet.has(c.id));
            const localComments = db.getComments();
            if (JSON.stringify(localComments) !== JSON.stringify(incomingComments)) {
              db.saveComments(incomingComments, false);
              changed = true;
            }
          } else if (deletedItemSet.size > 0) {
            const localComments = db.getComments();
            const filtered = localComments.filter((c) => !deletedItemSet.has(c.id));
            if (filtered.length !== localComments.length) {
              db.saveComments(filtered, false);
              changed = true;
            }
          }

          if (Array.isArray(cloudData.notifications)) {
            const incomingNotifs = (cloudData.notifications as Notification[]).filter(
              (n) => n && n.id && !deletedItemSet.has(n.id)
            );
            const localNotifs = db.getNotifications();
            if (cloudData.initialized || incomingNotifs.length > 0) {
              if (JSON.stringify(localNotifs) !== JSON.stringify(incomingNotifs)) {
                db.saveNotifications(incomingNotifs, false);
                changed = true;
              }
            }

            if (!hasInitializedNotifsRef.current) {
              incomingNotifs.forEach((n) => seenNotificationIdsRef.current.add(n.id));
              hasInitializedNotifsRef.current = true;
            } else if (isAuthenticatedRef.current) {
              const newSocialNotifs = incomingNotifs.filter(
                (n) =>
                  !seenNotificationIdsRef.current.has(n.id) &&
                  n.userId === uid &&
                  n.actor?.id !== uid &&
                  !n.read &&
                  n.type !== 'message'
              );
              incomingNotifs.forEach((n) => seenNotificationIdsRef.current.add(n.id));

              if (newSocialNotifs.length > 0) {
                const newest = newSocialNotifs[0];
                const prefs = getUserSettings(uid);
                if (!prefs.doNotDisturb) {
                  setActiveSocialNotifToast(newest);
                  if (prefs.messageSound) {
                    playMessageChime(prefs.soundStyle, prefs.soundVolume);
                  }
                }
              }
            }
          }

          if (Array.isArray(cloudData.stories) && (cloudData.initialized || cloudData.stories.length > 0)) {
            const incoming = (cloudData.stories as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getStories();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.saveStories(incoming as never, false);
              collectionsChanged = true;
            }
          }

          if (Array.isArray(cloudData.reels) && (cloudData.initialized || cloudData.reels.length > 0)) {
            const incoming = (cloudData.reels as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getReels();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.saveReels(incoming as never, false);
              collectionsChanged = true;
            }
          }

          if (Array.isArray(cloudData.groups) && (cloudData.initialized || cloudData.groups.length > 0)) {
            const incoming = (cloudData.groups as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getGroups();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.saveGroups(incoming as never, false);
              collectionsChanged = true;
            }
          }

          if (Array.isArray(cloudData.pages) && (cloudData.initialized || cloudData.pages.length > 0)) {
            const incoming = (cloudData.pages as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getPages();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.savePages(incoming as never, false);
              collectionsChanged = true;
            }
          }

          if (Array.isArray(cloudData.events) && (cloudData.initialized || cloudData.events.length > 0)) {
            const incoming = (cloudData.events as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getEvents();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.saveEvents(incoming as never, false);
              collectionsChanged = true;
            }
          }

          if (Array.isArray(cloudData.marketplace) && (cloudData.initialized || cloudData.marketplace.length > 0)) {
            const incoming = (cloudData.marketplace as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getMarketplace();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.saveMarketplace(incoming as never, false);
              collectionsChanged = true;
            }
          }

          if (Array.isArray(cloudData.reports) && (cloudData.initialized || cloudData.reports.length > 0)) {
            const incoming = (cloudData.reports as Array<{ id: string }>).filter((x) => !deletedItemSet.has(x.id));
            const local = db.getReports();
            if (JSON.stringify(local) !== JSON.stringify(incoming)) {
              db.saveReports(incoming as never, false);
              collectionsChanged = true;
            }
          }

          // Only seed the server ONCE if it has never been initialized before (prevents stale overwrites)
          if (cloudData.initialized === false && !hasSeededCloudRef.current) {
            hasSeededCloudRef.current = true;
            db.pushCloudStore();
          }

          if (Array.isArray(cloudData.liveStreams)) {
            const localLive = getLiveStreams();
            const hasDeletedMatch = localLive.some((s) => deletedItemSet.has(s.id));
            if (hasDeletedMatch || JSON.stringify(localLive) !== JSON.stringify(cloudData.liveStreams)) {
              applyCloudLiveStreams(cloudData.liveStreams as never, allDeletedItems);
            }
          }
          if (changed) {
            refreshData(currentUserIdRef.current);
          }
          if (collectionsChanged) {
            window.dispatchEvent(new CustomEvent('fc-cloud-updated'));
          }
        })
        .catch(() => {}),
    ]);
  }, [applyServerSyncPayload, refreshData]);

  const syncNow = useCallback(async () => {
    await fetchServerSync();
    refreshData(currentUserIdRef.current);
  }, [fetchServerSync, refreshData]);

  const refreshHomeFeed = useCallback(async () => {
    setActiveTab('home');
    setSelectedProfileUser(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });

    setIsRefreshingFeed(true);
    try {
      await Promise.all([
        fetchServerSync(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 420)),
      ]);
      refreshData(currentUserIdRef.current);
      setFeedRefreshNonce((n) => n + 1);
    } finally {
      setIsRefreshingFeed(false);
    }
  }, [fetchServerSync, refreshData, setActiveTab]);

  // Listen for cross-tab localStorage, BroadcastChannel, focus, and server SSE sync in real time
  useEffect(() => {
    void fetchServerSync();
    const intervalId = setInterval(() => {
      void fetchServerSync();
    }, 600);

    let es: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/sync/stream');
      es.addEventListener('sync', (event) => {
        try {
          const parsed = JSON.parse((event as MessageEvent).data);
          applyServerSyncPayload(parsed);
        } catch {
          // Ignore malformed SSE payload
        }
      });
      es.addEventListener('cloud', () => {
        void fetchServerSync();
      });
    }

    let dbBc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      dbBc = new BroadcastChannel('fc_db_sync_v1');
      dbBc.onmessage = () => {
        refreshData(currentUserIdRef.current);
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || !e.key.startsWith('fc_')) return;

      const latestMsgs = db.getMessages();
      const latestConvs = db.getConversations();
      const uid = currentUserIdRef.current;

      refreshData(uid);

      if (e.key === 'fc_messages' && isAuthenticatedRef.current) {
        const newIncoming = latestMsgs.filter(
          m => !seenMessageIdsRef.current.has(m.id) && m.senderId !== uid && !m.isUnsent
        );
        latestMsgs.forEach(m => seenMessageIdsRef.current.add(m.id));

        const myNewMsg = newIncoming.find(m => {
          const conv = latestConvs.find(c => c.id === m.conversationId);
          return conv?.participantIds.includes(uid);
        });

        if (myNewMsg) {
          const isViewingSameChat =
            activeTabRef.current === 'messenger' &&
            activeConvRef.current === myNewMsg.conversationId;

          if (!isViewingSameChat) {
            const prefs = getUserSettings(uid);
            const conv = latestConvs.find(c => c.id === myNewMsg.conversationId);
            const sender = conv?.participants[myNewMsg.senderId];
            const hasText = Boolean(myNewMsg.text?.trim());
            const mediaType: MessageToastData['mediaType'] = hasText
              ? undefined
              : myNewMsg.video
              ? 'video'
              : myNewMsg.audio
              ? myNewMsg.audio.type
              : myNewMsg.image
              ? 'image'
              : undefined;
            const preview = myNewMsg.marketplaceItem
              ? `🛍️ ${myNewMsg.marketplaceItem.title}: ${myNewMsg.text || 'Inquiry'}`
              : myNewMsg.sharedPost
              ? `Shared a post from ${myNewMsg.sharedPost.author.name}`
              : hasText
              ? myNewMsg.text
              : myNewMsg.video
              ? 'Sent you a video'
              : myNewMsg.audio
              ? myNewMsg.audio.type === 'music'
                ? myNewMsg.audio.name.replace(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus)$/i, '')
                : 'Sent a voice message'
              : 'Sent you a photo';

            if (prefs.messagePopups && !prefs.doNotDisturb) {
              setActiveMessageToast({
                id: myNewMsg.id,
                conversationId: myNewMsg.conversationId,
                senderName: sender?.name || 'Someone',
                senderAvatar: sender?.avatar || '',
                preview,
                isImageOnly: mediaType === 'image',
                mediaType,
                isOnline: Boolean(sender?.isOnline),
                createdAt: myNewMsg.createdAt,
              });
            }
            if (prefs.messageSound && !prefs.doNotDisturb) {
              playMessageChime(prefs.soundStyle, prefs.soundVolume);
            }
          }
        }
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshData(currentUserIdRef.current);
        void fetchServerSync();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      es?.close();
      dbBc?.close();
    };
  }, [applyServerSyncPayload, fetchServerSync, refreshData]);

  const unreadMessagesCount = conversations
    .filter(c => c.participantIds.includes(currentUser.id))
    .reduce((total, c) => total + (c.unreadCount?.[currentUser.id] || 0), 0);

  const syncServerPassword = async (userId: string, pass: string) => {
    try {
      await fetch('/api/auth/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password: pass }),
      });
    } catch {
      // Ignore transient network error
    }
  };

  const verifyServerPassword = async (
    userId: string,
    pass: string
  ): Promise<{ reachable: boolean; hasPassword: boolean; valid: boolean }> => {
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, password: pass }),
      });
      if (!res.ok) return { reachable: false, hasPassword: false, valid: false };
      const data = (await res.json()) as { hasPassword?: boolean; valid?: boolean };
      return {
        reachable: true,
        hasPassword: Boolean(data.hasPassword),
        valid: Boolean(data.valid),
      };
    } catch {
      return { reachable: false, hasPassword: false, valid: false };
    }
  };

  const login = async (
    identifier: string,
    pass: string
  ): Promise<{ success: boolean; error?: string; user?: User }> => {
    const trimmed = identifier.trim();
    if (!trimmed) {
      return { success: false, error: 'Please enter your mobile number, email, username, or name.' };
    }

    let allUsers = db.getUsers();
    let found = findUserByIdentifier(allUsers, trimmed);

    if (!found) {
      await fetchServerSync();
      allUsers = db.getUsers();
      found = findUserByIdentifier(allUsers, trimmed);
    }

    if (!found) {
      return {
        success: false,
        error: 'Incorrect email, phone, or password. Please try again.',
      };
    }

    if (found.isBanned) {
      return {
        success: false,
        error: 'This account has been suspended.',
      };
    }

    const serverCheck = await verifyServerPassword(found.id, pass);
    const savedPass = getUserPassword(found.id);

    if (serverCheck.reachable && serverCheck.hasPassword) {
      if (!serverCheck.valid) {
        return {
          success: false,
          error: 'Incorrect email, phone, or password. Please try again.',
        };
      }
      setUserPassword(found.id, pass);
    } else if (savedPass) {
      const isCorrect = pass === savedPass || pass.trim() === savedPass.trim();
      if (!isCorrect) {
        return {
          success: false,
          error: 'Incorrect email, phone, or password. Please try again.',
        };
      }
      if (serverCheck.reachable && !serverCheck.hasPassword) {
        void syncServerPassword(found.id, pass);
      }
    } else {
      // First-time password setup for an account without any stored password yet
      if (!pass || pass.trim().length < 6) {
        return {
          success: false,
          error: 'Please enter a password (at least 6 characters).',
        };
      }
      setUserPassword(found.id, pass);
      void syncServerPassword(found.id, pass);
    }

    db.setCurrentUser(found.id);
    rememberDeviceAccount(found.id);
    unhideDeviceAccount(found.id);
    setCurrentUser(found);
    setActiveConversationId(null);
    setIsAuthenticated(true);
    refreshData(found.id);
    return { success: true, user: found };
  };

  const resetPassword = async (
    identifier: string,
    newPass: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const trimmed = identifier.trim();
    if (!trimmed) {
      return { ok: false, error: 'Please enter your mobile number, email, or name.' };
    }
    if (!newPass || newPass.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    let allUsers = db.getUsers();
    let found = findUserByIdentifier(allUsers, trimmed);
    if (!found) {
      await fetchServerSync();
      allUsers = db.getUsers();
      found = findUserByIdentifier(allUsers, trimmed);
    }
    if (!found) {
      return { ok: false, error: `No account found matching "${trimmed}".` };
    }

    setUserPassword(found.id, newPass);
    await syncServerPassword(found.id, newPass);
    db.setCurrentUser(found.id);
    rememberDeviceAccount(found.id);
    unhideDeviceAccount(found.id);
    setCurrentUser(found);
    setActiveConversationId(null);
    setIsAuthenticated(true);
    refreshData(found.id);
    return { ok: true };
  };

  const register = async (payload: RegisterPayload): Promise<{ ok: boolean; error?: string }> => {
    const cleanFirst = (payload.firstName || '').trim();
    const cleanMiddle = (payload.middleName || '').trim();
    const cleanLast = (payload.lastName || '').trim();
    const cleanName = (
      [cleanFirst, cleanMiddle, cleanLast].filter(Boolean).join(' ') ||
      payload.name ||
      ''
    ).trim();
    const cleanContact = payload.contact.trim();
    const cleanPass = payload.password;

    if ((payload.firstName !== undefined || payload.lastName !== undefined) && (!cleanFirst || !cleanLast)) {
      return { ok: false, error: 'Please enter both your first name and last name.' };
    }

    if (!cleanName) {
      return { ok: false, error: 'Please enter your name.' };
    }

    const emailContact = isEmailLike(cleanContact);
    const phoneContact = !emailContact && isPhoneLike(cleanContact);

    if (!emailContact && !phoneContact) {
      return { ok: false, error: 'Please enter a valid mobile number or email address.' };
    }

    if (cleanPass.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    await fetchServerSync();
    const allUsers = db.getUsers();
    const existing = allUsers.find((u) => {
      if (emailContact && u.email && u.email.toLowerCase() === cleanContact.toLowerCase()) return true;
      if (phoneContact && u.phone && isPhoneMatch(u.phone, cleanContact)) return true;
      return false;
    });

    if (existing) {
      return {
        ok: false,
        error: emailContact
          ? 'This email address is already registered.'
          : 'This mobile number is already registered.',
      };
    }

    // Auto-generate a unique internal handle silently so users don't need to pick a username
    const baseHandle = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14) || 'member';
    let generatedUsername = baseHandle;
    let suffix = 1;
    while (allUsers.some((u) => u.username.toLowerCase() === generatedUsername.toLowerCase())) {
      generatedUsername = `${baseHandle}${suffix++}`;
    }

    const isFounderEmail = emailContact && cleanContact.toLowerCase() === FOUNDER_EMAIL;

    const newUser: User = {
      id: `user_${Date.now()}`,
      name: cleanName,
      firstName: cleanFirst || undefined,
      middleName: cleanMiddle || undefined,
      lastName: cleanLast || undefined,
      username: generatedUsername,
      email: emailContact ? cleanContact : '',
      phone: phoneContact ? cleanContact : '',
      avatar: '',
      coverPhoto: '',
      bio: payload.bio?.trim() || 'New member on FRIENDS CHAT! ✨',
      location: payload.location?.trim() || 'Philippines',
      work: 'Member',
      education: '',
      relationship: '',
      birthday: payload.birthday?.trim() || undefined,
      age:
        typeof payload.age === 'number' && Number.isFinite(payload.age) && payload.age > 0
          ? Math.floor(payload.age)
          : undefined,
      phoneVerified: Boolean(phoneContact && payload.phoneVerified),
      gender: payload.gender?.trim() || undefined,
      friends: [],
      friendRequests: [],
      sentRequests: [],
      savedPosts: [],
      isOnline: true,
      isFounder: isFounderEmail,
      isAdmin: isFounderEmail,
      createdAt: new Date().toISOString()
    };

    upsertLockRef.current = { user: newUser, until: Date.now() + 6000 };
    db.addUser(newUser);
    setUserPassword(newUser.id, cleanPass);
    rememberDeviceAccount(newUser.id);
    unhideDeviceAccount(newUser.id);
    await syncServerPassword(newUser.id, cleanPass);
    await pushServerUpsertUser(newUser);
    // Double-check server sync shortly after in case of transient hiccup during registration
    window.setTimeout(() => {
      void pushServerUpsertUser(newUser);
    }, 800);

    db.setCurrentUser(newUser.id);
    setUsers(db.getUsers());
    setCurrentUser(newUser);
    setActiveConversationId(null);
    setIsAuthenticated(true);
    refreshData(newUser.id);
    return { ok: true };
  };

  const logout = () => {
    setActiveMessageToast(null);
    setActiveConversationId(null);
    tabHistoryRef.current = [];
    setTabHistory([]);
    activeTabRef.current = 'home';
    setActiveTabState('home');
    setIsAuthenticated(false);
    localStorage.removeItem('fc_is_authenticated');
  };

  const switchUser = (userId: string) => {
    if (userId !== currentUserIdRef.current) return;
    const u = db.getUsers().find(user => user.id === userId);
    if (u) {
      db.setCurrentUser(u.id);
      setCurrentUser(u);
      setActiveConversationId(null);
      setActiveMessageToast(null);
      shownInitialToastForUserRef.current = null;
      refreshData(u.id);
    }
  };

  const updateUserProfile = (updated: Partial<User>): { ok: boolean; error?: string } => {
    const uid = currentUserIdRef.current;
    const baseUser = db.getUsers().find((u) => u.id === uid) || currentUser;
    const nextEmail = (updated.email !== undefined ? updated.email : baseUser.email || '').trim();
    const preserveFounder = Boolean(
      baseUser.isFounder || nextEmail.toLowerCase() === FOUNDER_EMAIL
    );
    const updatedUser: User = {
      ...baseUser,
      ...updated,
      id: baseUser.id,
      email: nextEmail,
      isFounder: preserveFounder ? true : Boolean(updated.isFounder ?? baseUser.isFounder),
      isAdmin: preserveFounder ? true : Boolean(updated.isAdmin ?? baseUser.isAdmin),
    };

    upsertLockRef.current = { user: updatedUser, until: Date.now() + 4000 };
    const result = db.updateUser(updatedUser);
    if (!result.ok) {
      upsertLockRef.current = null;
      return result;
    }

    void pushServerUpsertUser(updatedUser);
    setCurrentUser(updatedUser);
    setSelectedProfileUser((prev) => (prev?.id === updatedUser.id ? updatedUser : prev));
    refreshData(updatedUser.id);
    return { ok: true };
  };

  const createPost = (
    content: string,
    image?: string,
    privacy: 'public' | 'friends' | 'only_me' = 'public',
    extra?: Partial<Pick<Post, 'liveStreamId' | 'videoUrl' | 'media' | 'bgStyle' | 'feeling' | 'poll' | 'groupId' | 'pageId' | 'isPinned' | 'isFounderUpdate'>>
  ) => {
    const mediaList = extra?.media && extra.media.length > 0 ? extra.media : undefined;
    const firstImg = image || mediaList?.find((m) => m.type === 'image')?.url;
    const firstVid = extra?.videoUrl || mediaList?.find((m) => m.type === 'video')?.url;
    const newPost: Post = {
      id: `post_${Date.now()}`,
      userId: currentUser.id,
      author: {
        id: currentUser.id,
        name: currentUser.name,
        username: currentUser.username,
        avatar: currentUser.avatar
      },
      content,
      image: mediaList ? undefined : firstImg,
      videoUrl: mediaList ? undefined : firstVid,
      media: mediaList,
      liveStreamId: extra?.liveStreamId,
      bgStyle: extra?.bgStyle,
      feeling: extra?.feeling,
      poll: extra?.poll,
      groupId: extra?.groupId,
      pageId: extra?.pageId,
      isPinned: extra?.isPinned,
      isFounderUpdate: extra?.isFounderUpdate,
      createdAt: new Date().toISOString(),
      likes: [],
      commentsCount: 0,
      sharesCount: 0,
      privacy
    };
    db.addPost(newPost);
    refreshData();
  };

  const upsertLivePost = (
    liveStreamId: string,
    content: string,
    image?: string,
    privacy: 'public' | 'friends' | 'only_me' = 'public',
    videoUrl?: string
  ) => {
    const allPosts = db.getPosts();
    const existingIdx = allPosts.findIndex((p) => p.liveStreamId === liveStreamId);
    const nowIso = new Date().toISOString();
    if (existingIdx !== -1) {
      const existing = allPosts[existingIdx];
      allPosts[existingIdx] = {
        ...existing,
        content,
        image: image || existing.image,
        videoUrl: videoUrl || existing.videoUrl,
        privacy,
        updatedAt: nowIso,
      } as Post;
      db.savePosts(allPosts);
      refreshData();
      return;
    }

    const newPost: Post = {
      id: `post_live_${liveStreamId}`,
      userId: currentUser.id,
      author: {
        id: currentUser.id,
        name: currentUser.name,
        username: currentUser.username,
        avatar: currentUser.avatar,
      },
      content,
      image,
      videoUrl,
      liveStreamId,
      createdAt: nowIso,
      likes: [],
      commentsCount: 0,
      sharesCount: 0,
      privacy,
    };
    db.addPost(newPost);
    refreshData();
  };

  const voteOnPoll = (postId: string, optionIndex: number) => {
    const allPosts = db.getPosts();
    const post = allPosts.find((p) => p.id === postId);
    if (!post?.poll || !post.poll.options[optionIndex]) return;

    const alreadyVotedThis = post.poll.options[optionIndex].votes.includes(currentUser.id);
    const updatedOptions = post.poll.options.map((opt, idx) => {
      const withoutUser = opt.votes.filter((uid) => uid !== currentUser.id);
      if (idx === optionIndex && !alreadyVotedThis) {
        return { ...opt, votes: [...withoutUser, currentUser.id] };
      }
      return { ...opt, votes: withoutUser };
    });

    post.poll = { ...post.poll, options: updatedOptions };
    db.savePosts(allPosts);
    refreshData();
  };

  const reactToPost = (postId: string, reaction: ReactionType) => {
    const allPosts = db.getPosts();
    const post = allPosts.find(p => p.id === postId);
    if (!post) return;

    const reactionsMap: Record<string, ReactionType> = { ...(post.reactions || {}) };
    // Preserve any legacy likes that predate the reactions map
    for (const uid of post.likes || []) {
      if (!reactionsMap[uid]) reactionsMap[uid] = 'like';
    }

    const previousReaction = reactionsMap[currentUser.id];
    const isRemoving = previousReaction === reaction;

    if (isRemoving) {
      delete reactionsMap[currentUser.id];
    } else {
      reactionsMap[currentUser.id] = reaction;
      if (post.userId !== currentUser.id) {
        const option = getReactionOption(reaction);
        db.addNotification({
          id: `notif_${Date.now()}`,
          userId: post.userId,
          actor: {
            id: currentUser.id,
            name: currentUser.name,
            avatar: currentUser.avatar
          },
          type: 'like',
          content: reaction === 'like'
            ? 'liked your post.'
            : `reacted ${option.emoji} ${option.label} to your post.`,
          targetId: post.id,
          read: false,
          createdAt: new Date().toISOString()
        });
      }
    }

    post.reactions = reactionsMap;
    post.likes = Object.keys(reactionsMap);
    db.savePosts(allPosts);
    refreshData();
  };

  const likePost = (postId: string) => {
    reactToPost(postId, 'like');
  };

  const addComment = (postId: string, content: string) => {
    if (!content.trim()) return;
    const newComment: Comment = {
      id: `comm_${Date.now()}`,
      postId,
      userId: currentUser.id,
      author: {
        id: currentUser.id,
        name: currentUser.name,
        username: currentUser.username,
        avatar: currentUser.avatar
      },
      content,
      createdAt: new Date().toISOString(),
      likes: []
    };
    db.addComment(newComment);

    const post = posts.find(p => p.id === postId);
    if (post && post.userId !== currentUser.id) {
      db.addNotification({
        id: `notif_${Date.now()}`,
        userId: post.userId,
        actor: {
          id: currentUser.id,
          name: currentUser.name,
          avatar: currentUser.avatar
        },
        type: 'comment',
        content: `commented on your post: "${content.substring(0, 30)}..."`,
        targetId: postId,
        read: false,
        createdAt: new Date().toISOString()
      });
    }
    refreshData();
  };

  const likeComment = (commentId: string) => {
    db.likeComment(commentId, currentUser.id);
    refreshData();
  };

  const deleteComment = (commentId: string) => {
    const deleted = db.deleteComment(
      commentId,
      currentUser.id,
      Boolean(currentUser.isFounder || currentUser.isAdmin)
    );
    if (deleted) refreshData();
  };

  const updateStatusNote = (note: string) => {
    const trimmed = note.trim().slice(0, 90);
    updateUserProfile({
      statusNote: trimmed || undefined,
      statusNoteUpdatedAt: trimmed ? new Date().toISOString() : undefined,
    });
  };

  const deletePost = (postId: string) => {
    db.deletePost(postId);
    refreshData();
  };

  const removeLiveBroadcast = (streamId: string) => {
    deleteLiveStream(streamId);
    const matchingPostIds = db
      .getPosts()
      .filter((p) => p.liveStreamId === streamId)
      .map((p) => p.id);
    for (const pid of matchingPostIds) {
      db.deletePost(pid);
    }
    refreshData();
    window.dispatchEvent(new CustomEvent('fc-cloud-updated'));
  };

  const updatePost = (
    postId: string,
    updates: Partial<Pick<Post, 'content' | 'privacy' | 'media' | 'image' | 'videoUrl' | 'isPinned' | 'isFounderUpdate'>>
  ) => {
    const allPosts = db.getPosts().map((p) =>
      p.id === postId ? { ...p, ...updates } : p
    );
    db.savePosts(allPosts);
    refreshData();
  };

  const togglePinPost = (postId: string) => {
    const allPosts = db.getPosts();
    const target = allPosts.find((p) => p.id === postId);
    if (!target) return;
    if (target.userId !== currentUser.id && !currentUser.isFounder) return;
    const updated = allPosts.map((p) =>
      p.id === postId ? { ...p, isPinned: !p.isPinned } : p
    );
    db.savePosts(updated);
    refreshData();
  };

  const sharePost = (
    postId: string,
    caption: string = '',
    privacy: 'public' | 'friends' | 'only_me' = 'public',
    shareToFeed: boolean = true
  ) => {
    const existingPosts = db.getPosts();
    const targetPost = existingPosts.find((p) => p.id === postId);
    if (!targetPost) return;

    const updatedPosts = existingPosts.map((p) =>
      p.id === postId ? { ...p, sharesCount: (p.sharesCount || 0) + 1 } : p
    );

    if (shareToFeed) {
      const rootPost = targetPost.sharedPost || {
        id: targetPost.id,
        userId: targetPost.userId,
        author: targetPost.author,
        content: targetPost.content,
        image: targetPost.image,
        videoUrl: targetPost.videoUrl,
        media: targetPost.media,
        liveStreamId: targetPost.liveStreamId,
        bgStyle: targetPost.bgStyle,
        feeling: targetPost.feeling,
        isFounderUpdate: targetPost.isFounderUpdate,
        createdAt: targetPost.createdAt,
      };

      const sharedNewPost: Post = {
        id: `post_share_${Date.now()}`,
        userId: currentUser.id,
        author: {
          id: currentUser.id,
          name: currentUser.name,
          username: currentUser.username,
          avatar: currentUser.avatar,
        },
        content: caption.trim(),
        sharedPost: rootPost,
        createdAt: new Date().toISOString(),
        likes: [],
        commentsCount: 0,
        sharesCount: 0,
        privacy,
      };

      updatedPosts.unshift(sharedNewPost);

      if (rootPost.userId !== currentUser.id) {
        db.addNotification({
          id: `notif_share_${Date.now()}`,
          userId: rootPost.userId,
          actor: {
            id: currentUser.id,
            name: currentUser.name,
            avatar: currentUser.avatar,
          },
          type: 'like',
          content: 'shared your post to their feed.',
          targetId: rootPost.id,
          read: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    db.savePosts(updatedPosts);
    refreshData();
  };

  const followUser = (targetUserId: string) => {
    if (targetUserId === currentUser.id) return;
    const allUsers = db.getUsers();
    const target = allUsers.find((u) => u.id === targetUserId);
    const me = allUsers.find((u) => u.id === currentUser.id);
    if (!target || !me) return;

    const targetFollowers = Array.isArray(target.followers) ? target.followers : [];
    const myFollowing = Array.isArray(me.following) ? me.following : [];
    const isCurrentlyFollowing = targetFollowers.includes(me.id) || myFollowing.includes(target.id);

    if (isCurrentlyFollowing) {
      target.followers = targetFollowers.filter((id) => id !== me.id);
      me.following = myFollowing.filter((id) => id !== target.id);
    } else {
      target.followers = Array.from(new Set([...targetFollowers, me.id]));
      me.following = Array.from(new Set([...myFollowing, target.id]));
      db.addNotification({
        id: `notif_follow_${Date.now()}`,
        userId: target.id,
        actor: {
          id: me.id,
          name: me.name,
          avatar: me.avatar,
        },
        type: 'follow',
        content: 'started following you.',
        targetId: me.id,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    db.updateUser(target);
    db.updateUser(me);
    pushServerUpsertUser(target);
    pushServerUpsertUser(me);
    refreshData();
  };

  const sendFriendRequest = (targetUserId: string) => {
    const allUsers = db.getUsers();
    const target = allUsers.find(u => u.id === targetUserId);
    const me = allUsers.find(u => u.id === currentUser.id);
    if (!target || !me) return;

    // Founder account uses Followers instead of Add Friend
    if (target.isFounder) {
      followUser(targetUserId);
      return;
    }

    if (!target.friendRequests.includes(me.id)) {
      target.friendRequests.push(me.id);
    }
    if (!me.sentRequests.includes(target.id)) {
      me.sentRequests.push(target.id);
    }

    db.updateUser(target);
    db.updateUser(me);
    pushServerUpsertUser(target);
    pushServerUpsertUser(me);

    db.addNotification({
      id: `notif_${Date.now()}`,
      userId: target.id,
      actor: {
        id: me.id,
        name: me.name,
        avatar: me.avatar
      },
      type: 'friend_request',
      content: 'sent you a friend request.',
      targetId: me.id,
      read: false,
      createdAt: new Date().toISOString()
    });

    refreshData();
  };

  const acceptFriendRequest = (requesterId: string) => {
    const allUsers = db.getUsers();
    const me = allUsers.find(u => u.id === currentUser.id);
    const requester = allUsers.find(u => u.id === requesterId);
    if (!me || !requester) return;

    me.friendRequests = me.friendRequests.filter(id => id !== requesterId);
    if (!me.friends.includes(requesterId)) me.friends.push(requesterId);

    requester.sentRequests = requester.sentRequests.filter(id => id !== me.id);
    if (!requester.friends.includes(me.id)) requester.friends.push(me.id);

    db.updateUser(me);
    db.updateUser(requester);
    pushServerUpsertUser(me);
    pushServerUpsertUser(requester);

    db.addNotification({
      id: `notif_${Date.now()}`,
      userId: requester.id,
      actor: {
        id: me.id,
        name: me.name,
        avatar: me.avatar
      },
      type: 'friend_accept',
      content: 'accepted your friend request.',
      targetId: me.id,
      read: false,
      createdAt: new Date().toISOString()
    });

    refreshData();
  };

  const rejectFriendRequest = (requesterId: string) => {
    const allUsers = db.getUsers();
    const me = allUsers.find(u => u.id === currentUser.id);
    if (!me) return;
    me.friendRequests = me.friendRequests.filter(id => id !== requesterId);
    db.updateUser(me);
    pushServerUpsertUser(me);
    refreshData();
  };

  const removeFriend = (friendId: string) => {
    const allUsers = db.getUsers();
    const me = allUsers.find(u => u.id === currentUser.id);
    const friend = allUsers.find(u => u.id === friendId);
    if (!me) return;

    me.friends = me.friends.filter(id => id !== friendId);
    if (friend) {
      friend.friends = friend.friends.filter(id => id !== me.id);
      db.updateUser(friend);
      pushServerUpsertUser(friend);
    }
    db.updateUser(me);
    pushServerUpsertUser(me);
    refreshData();
  };

  const startConversation = (recipientId: string): string => {
    const existing = conversations.find(c => c.participantIds.includes(currentUser.id) && c.participantIds.includes(recipientId));
    if (existing) return existing.id;

    const targetUser = users.find(u => u.id === recipientId);
    if (!targetUser) return '';

    const newConv: Conversation = {
      id: `conv_${Date.now()}`,
      participantIds: [currentUser.id, recipientId],
      participants: {
        [currentUser.id]: { name: currentUser.name, avatar: currentUser.avatar, isOnline: currentUser.isOnline },
        [recipientId]: { name: targetUser.name, avatar: targetUser.avatar, isOnline: targetUser.isOnline }
      },
      lastMessage: 'Started conversation',
      lastMessageTime: new Date().toISOString(),
      unreadCount: { [currentUser.id]: 0, [recipientId]: 0 }
    };

    const convs = db.getConversations();
    convs.push(newConv);
    db.saveConversations(convs);
    refreshData();
    return newConv.id;
  };

  const sendMessage = (
    conversationId: string,
    text: string,
    image?: string,
    audio?: MessageAudio,
    marketplaceItem?: Message['marketplaceItem'],
    sharedPost?: Message['sharedPost'],
    video?: MessageVideo
  ) => {
    const newMsg: Message = {
      id: `msg_${Date.now()}`,
      conversationId,
      senderId: currentUser.id,
      text,
      image,
      audio,
      video,
      marketplaceItem,
      sharedPost,
      createdAt: new Date().toISOString(),
      read: false
    };
    seenMessageIdsRef.current.add(newMsg.id);
    db.addMessage(newMsg);

    // Create a notification for the recipient so they see who messaged them
    const conv = db.getConversations().find(c => c.id === conversationId);
    if (conv) {
      let notifContent = 'sent you a message.';
      if (marketplaceItem) {
        notifContent = `inquired about your listing "${marketplaceItem.title}": "${text.trim() || 'Is this available?'}"`;
      } else if (sharedPost) {
        notifContent = `shared a post from ${sharedPost.author.name} with you.`;
      } else if (text.trim()) {
        const snippet = text.trim().length > 40 ? `${text.trim().slice(0, 40)}...` : text.trim();
        notifContent = `sent you a message: "${snippet}"`;
      } else if (video) {
        notifContent = 'sent you a video.';
      } else if (audio) {
        if (audio.type === 'music') {
          const cleanName = audio.name.replace(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus)$/i, '');
          notifContent = `sent you music: "${cleanName}"`;
        } else {
          notifContent = 'sent you a voice message.';
        }
      } else if (image) {
        notifContent = 'sent you a photo.';
      }

      conv.participantIds.forEach((participantId, idx) => {
        if (participantId !== currentUser.id) {
          db.addNotification({
            id: `notif_msg_${Date.now()}_${idx}`,
            userId: participantId,
            actor: {
              id: currentUser.id,
              name: currentUser.name,
              avatar: currentUser.avatar
            },
            type: 'message',
            content: notifContent,
            targetId: conversationId,
            read: false,
            createdAt: new Date().toISOString()
          });
        }
      });
    }

    refreshData();
  };

  const unsendMessage = (messageId: string) => {
    const changed = db.unsendMessage(messageId, currentUser.id);
    if (changed) {
      refreshData();
    }
  };

  const reactToMessage = (messageId: string, reaction: ReactionType) => {
    db.reactToMessage(messageId, currentUser.id, reaction);
    refreshData();
  };

  const markConversationAsRead = useCallback((conversationId: string) => {
    const uid = currentUserIdRef.current;
    let changed = false;

    const convs = db.getConversations();
    const conv = convs.find(c => c.id === conversationId);
    if (conv && (conv.unreadCount?.[uid] || 0) > 0) {
      conv.unreadCount = { ...conv.unreadCount, [uid]: 0 };
      db.saveConversations(convs);
      changed = true;
    }

    const msgs = db.getMessages();
    let msgsChanged = false;
    msgs.forEach(m => {
      if (m.conversationId === conversationId && m.senderId !== uid && !m.read) {
        m.read = true;
        msgsChanged = true;
      }
    });
    if (msgsChanged) {
      db.saveMessages(msgs);
      changed = true;
    }

    const notifs = db.getNotifications();
    let notifsChanged = false;
    notifs.forEach(n => {
      if (n.userId === uid && n.type === 'message' && n.targetId === conversationId && !n.read) {
        n.read = true;
        notifsChanged = true;
      }
    });
    if (notifsChanged) {
      db.saveNotifications(notifs);
      changed = true;
    }

    if (changed) {
      refreshData(uid);
    }
  }, [refreshData]);

  const markNotificationAsRead = (notifId: string) => {
    const notifs = db.getNotifications();
    const n = notifs.find(item => item.id === notifId);
    if (n) {
      n.read = true;
      db.saveNotifications(notifs);
      refreshData();
    }
  };

  const markAllNotificationsAsRead = () => {
    const notifs = db.getNotifications();
    notifs.forEach(n => {
      if (n.userId === currentUser.id) n.read = true;
    });
    db.saveNotifications(notifs);
    refreshData();
  };

  const openLiveStream = useCallback(
    (streamId?: string) => {
      setSelectedProfileUser(null);
      setWatchLiveStreamId(streamId || null);
      setActiveTab('live');
    },
    [setActiveTab]
  );

  const notifyUsersWentLive = useCallback(
    (streamId: string, title: string, audience: 'public' | 'friends' | 'only_me') => {
      if (audience === 'only_me') return;
      const uid = currentUserIdRef.current;
      const allUsers = db.getUsers();
      const me = allUsers.find((u) => u.id === uid);
      if (!me) return;

      const friendAndFollowerSet = new Set([
        ...(me.friends || []),
        ...(me.followers || []),
        ...(me.following || []),
      ]);

      const recipients = allUsers.filter((u) => {
        if (!u || u.id === me.id || u.isBanned) return false;
        if (audience === 'public') return true;
        return (
          friendAndFollowerSet.has(u.id) ||
          (u.friends || []).includes(me.id) ||
          (u.following || []).includes(me.id)
        );
      });

      if (recipients.length === 0) return;

      const now = new Date().toISOString();
      const trimmedTitle = title.trim();
      const content = trimmedTitle ? `is LIVE now: "${trimmedTitle}"` : 'started a Live broadcast!';

      const existing = db.getNotifications();
      const newNotifs: Notification[] = recipients.map((r, idx) => ({
        id: `notif_live_${streamId}_${r.id}_${idx}`,
        userId: r.id,
        actor: {
          id: me.id,
          name: me.name,
          avatar: me.avatar,
        },
        type: 'live',
        content,
        targetId: streamId,
        read: false,
        createdAt: now,
      }));

      db.saveNotifications([...newNotifs, ...existing].slice(0, 250));
      refreshData(me.id);
    },
    [refreshData]
  );

  const clearReadNotifications = () => {
    const all = db.getNotifications();
    const toRemove = all.filter(n => n.userId === currentUser.id && n.read).map(n => n.id);
    if (toRemove.length > 0) {
      db.recordDeletedItemIds(toRemove);
    }
    const remaining = all.filter(n => !(n.userId === currentUser.id && n.read));
    db.saveNotifications(remaining);
    refreshData();
  };

  const deleteCurrentAccount = (): { ok: boolean; error?: string } => {
    const allUsers = db.getUsers();
    if (allUsers.length <= 1) {
      return { ok: false, error: 'Cannot delete the only remaining account on this device.' };
    }

    const deletingId = currentUser.id;
    db.purgeUsersLocally([deletingId]);
    const remainingUsers = db.getUsers();
    pushServerMerge(remainingUsers, db.getDeletedUserIds());

    const fallbackUser = remainingUsers[0];
    if (fallbackUser) {
      db.setCurrentUser(fallbackUser.id);
      setCurrentUser(fallbackUser);
    }
    setActiveConversationId(null);
    setActiveMessageToast(null);
    setIsAuthenticated(false);
    localStorage.removeItem('fc_is_authenticated');
    refreshData(fallbackUser?.id);
    return { ok: true };
  };

  const claimFounderStatus = () => {
    const updatedUser: User = {
      ...currentUser,
      isFounder: true,
      isAdmin: true,
      isBanned: false,
    };
    db.updateUser(updatedUser);
    pushServerUpsertUser(updatedUser);
    setCurrentUser(updatedUser);
    refreshData(updatedUser.id);
  };

  const toggleUserAdmin = (userId: string) => {
    if (!currentUser.isFounder && !currentUser.isAdmin) return;
    const allUsers = db.getUsers();
    const target = allUsers.find((u) => u.id === userId);
    if (!target || target.isFounder) return;
    const nextUser = { ...target, isAdmin: !target.isAdmin };
    db.updateUser(nextUser);
    pushServerUpsertUser(nextUser);
    refreshData();
  };

  const toggleBanUser = (userId: string) => {
    if (!currentUser.isFounder && !currentUser.isAdmin) return;
    const allUsers = db.getUsers();
    const target = allUsers.find((u) => u.id === userId);
    if (!target || target.isFounder || target.id === currentUser.id) return;
    const nextUser = { ...target, isBanned: !target.isBanned };
    db.updateUser(nextUser);
    pushServerUpsertUser(nextUser);
    refreshData();
  };

  const founderDeleteUser = (userId: string): { ok: boolean; error?: string } => {
    if (!currentUser.isFounder) {
      return { ok: false, error: 'Only the app Founder can permanently delete other user accounts.' };
    }
    const allUsers = db.getUsers();
    const target = allUsers.find((u) => u.id === userId);
    if (!target) {
      return { ok: false, error: 'User account not found.' };
    }
    if (target.isFounder || target.id === currentUser.id) {
      return { ok: false, error: 'The Founder account cannot be deleted here.' };
    }

    db.purgeUsersLocally([userId]);

    void fetch('/api/sync/delete-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        actorId: currentUser.id,
        actorEmail: currentUser.email,
      }),
    }).catch(() => {});

    if (selectedProfileUser?.id === userId) {
      setSelectedProfileUser(null);
    }
    if (activeConversationId) {
      const stillExists = db.getConversations().some((c) => c.id === activeConversationId);
      if (!stillExists) {
        setActiveConversationId(null);
      }
    }

    refreshData();
    return { ok: true };
  };

  const resolveReport = (reportId: string) => {
    if (!currentUser.isFounder && !currentUser.isAdmin) return;
    db.deleteReport(reportId);
    refreshData();
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      isAuthenticated,
      users,
      posts,
      comments,
      notifications,
      conversations,
      messages,
      activeTab,
      setActiveTab,
      isRefreshingFeed,
      feedRefreshNonce,
      refreshHomeFeed,
      syncNow,
      canGoBack,
      goBack,
      darkMode,
      setDarkMode,
      selectedProfileUser,
      setSelectedProfileUser,
      activeConversationId,
      setActiveConversationId,
      selectedPageId,
      setSelectedPageId,
      openPage,
      watchLiveStreamId,
      setWatchLiveStreamId,
      openLiveStream,
      notifyUsersWentLive,
      refreshNotifications,
      unreadMessagesCount,
      activeMessageToast,
      dismissMessageToast,
      activeSocialNotifToast,
      dismissSocialNotifToast,
      login,
      resetPassword,
      register,
      logout,
      switchUser,
      updateUserProfile,
      createPost,
      upsertLivePost,
      removeLiveBroadcast,
      likePost,
      reactToPost,
      voteOnPoll,
      addComment,
      likeComment,
      deleteComment,
      deletePost,
      updatePost,
      togglePinPost,
      sharePost,
      updateStatusNote,
      sendFriendRequest,
      acceptFriendRequest,
      rejectFriendRequest,
      removeFriend,
      followUser,
      sendMessage,
      unsendMessage,
      reactToMessage,
      startConversation,
      markConversationAsRead,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearReadNotifications,
      deleteCurrentAccount,
      claimFounderStatus,
      toggleUserAdmin,
      toggleBanUser,
      founderDeleteUser,
      resolveReport
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
