import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  UserX,
  MessageSquare,
  Users,
  Search,
  Clock,
  X,
  Check,
  Plus,
  Phone,
  Video,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { Avatar } from '../components/Avatar';
import { User } from '../types';

type PeopleTab = 'all' | 'online' | 'discover' | 'requests' | 'friends' | 'following';

export function FriendsPage() {
  const {
    currentUser,
    users,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriend,
    followUser,
    startConversation,
    setActiveTab,
    setActiveConversationId,
    setSelectedProfileUser,
    syncNow,
  } = useAuth();
  const { startCall } = useCall();

  const [activeFilter, setActiveFilter] = useState<PeopleTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const otherUsers = useMemo(
    () =>
      users
        .filter((u) => u.id !== currentUser.id)
        .sort((a, b) => {
          const founderDiff = Number(Boolean(b.isFounder)) - Number(Boolean(a.isFounder));
          if (founderDiff !== 0) return founderDiff;
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        }),
    [users, currentUser.id]
  );

  const incomingRequests = useMemo(
    () => otherUsers.filter((u) => currentUser.friendRequests.includes(u.id)),
    [otherUsers, currentUser.friendRequests]
  );

  const myFriends = useMemo(
    () => otherUsers.filter((u) => !u.isFounder && currentUser.friends.includes(u.id)),
    [otherUsers, currentUser.friends]
  );

  const myFollowing = useMemo(
    () =>
      otherUsers.filter(
        (u) =>
          (u.followers || []).includes(currentUser.id) ||
          (currentUser.following || []).includes(u.id)
      ),
    [otherUsers, currentUser.id, currentUser.following]
  );

  const discoverPeople = useMemo(
    () =>
      otherUsers.filter(
        (u) => u.isFounder || !currentUser.friends.includes(u.id)
      ),
    [otherUsers, currentUser.friends]
  );

  const onlineUsers = useMemo(
    () => otherUsers.filter((u) => Boolean(u.isOnline)),
    [otherUsers]
  );

  const displayedUsers = useMemo(() => {
    let base: User[];
    switch (activeFilter) {
      case 'online':
        base = onlineUsers;
        break;
      case 'friends':
        base = myFriends;
        break;
      case 'following':
        base = myFollowing;
        break;
      case 'requests':
        base = incomingRequests;
        break;
      case 'discover':
        base = discoverPeople;
        break;
      default:
        base = otherUsers;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;

    return base.filter((u) => {
      const name = u.name.toLowerCase();
      const username = (u.username || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const phone = (u.phone || '').toLowerCase();
      const location = (u.location || '').toLowerCase();
      return (
        name.includes(q) ||
        username.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        location.includes(q)
      );
    });
  }, [activeFilter, onlineUsers, myFriends, myFollowing, incomingRequests, discoverPeople, otherUsers, searchQuery]);

  const handleStartChat = (userId: string) => {
    const convId = startConversation(userId);
    setActiveConversationId(convId);
    setActiveTab('messenger');
  };

  const handleQuickCall = (user: User, type: 'audio' | 'video') => {
    const convId = startConversation(user.id);
    if (!convId) return;
    void startCall(
      {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        isOnline: user.isOnline,
      },
      type,
      convId
    );
  };

  const handleViewProfile = (user: User) => {
    setSelectedProfileUser(user);
    setActiveTab('profile');
  };

  const getMutualFriendsCount = (user: User) => {
    if (user.isFounder || currentUser.isFounder) return 0;
    const mySet = new Set(currentUser.friends || []);
    return (user.friends || []).filter((id) => id !== currentUser.id && mySet.has(id)).length;
  };

  const getRelationStatus = (user: User) => {
    if (user.isFounder) {
      const isFollowing =
        (user.followers || []).includes(currentUser.id) ||
        (currentUser.following || []).includes(user.id);
      return isFollowing ? 'following' : 'followable';
    }
    if (currentUser.friends.includes(user.id)) return 'friend';
    if (currentUser.friendRequests.includes(user.id)) return 'incoming';
    if (currentUser.sentRequests.includes(user.id)) return 'sent';
    return 'none';
  };

  const tabs: { id: PeopleTab; label: string; count: number; highlight?: boolean }[] = [
    { id: 'all', label: 'All People', count: otherUsers.length },
    { id: 'online', label: 'Online', count: onlineUsers.length },
    { id: 'discover', label: 'Discover', count: discoverPeople.length },
    {
      id: 'requests',
      label: 'Requests',
      count: incomingRequests.length,
      highlight: incomingRequests.length > 0,
    },
    { id: 'friends', label: 'Friends', count: myFriends.length },
    { id: 'following', label: 'Following', count: myFollowing.length },
  ];

  const getMetaLine = (user: User, status: ReturnType<typeof getRelationStatus>) => {
    const followerCount = (user.followers || []).length;
    if (status === 'followable' || status === 'following') {
      return `${followerCount} ${followerCount === 1 ? 'follower' : 'followers'}${user.location ? ` · ${user.location}` : ''}`;
    }
    const mutual = getMutualFriendsCount(user);
    const statusText =
      status === 'friend'
        ? 'Friend'
        : status === 'incoming'
        ? 'Requested you'
        : status === 'sent'
        ? 'Request sent'
        : `@${user.username}`;
    const mutualPart = mutual > 0 ? ` · ${mutual} mutual` : '';
    return `${statusText}${mutualPart}${user.location ? ` · ${user.location}` : ''}`;
  };

  return (
    <div className="max-w-5xl mx-auto py-5 sm:py-6 px-4 space-y-5">
      {/* Header + Search */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              <Users className="text-blue-600 dark:text-blue-400" size={21} />
              People on FRIENDS CHAT
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Connect with friends, accept requests, and follow creators.
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search people or location..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={async () => {
                if (isSyncing) return;
                setIsSyncing(true);
                try {
                  await syncNow();
                } finally {
                  setIsSyncing(false);
                }
              }}
              title="Refresh people list"
              aria-label="Refresh people list"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin text-blue-600' : ''} />
              <span className="hidden sm:inline">Sync</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {tabs.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer tabular-nums ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] font-bold ${
                    isActive
                      ? 'text-white/85'
                      : tab.highlight
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400 dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Incoming Friend Requests highlight when on All tab and no search */}
      {activeFilter === 'all' && !searchQuery.trim() && incomingRequests.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 tabular-nums">
            <UserPlus className="text-amber-500" size={16} />
            Friend Requests ({incomingRequests.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {incomingRequests.map((user) => (
              <div
                key={`req-${user.id}`}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-amber-200/80 dark:border-amber-800/50 p-4 flex items-center gap-3.5"
              >
                <div
                  onClick={() => handleViewProfile(user)}
                  className="relative cursor-pointer shrink-0"
                >
                  <Avatar
                    src={user.avatar}
                    alt={user.name}
                    className="w-14 h-14 rounded-full border border-slate-200 dark:border-slate-700"
                    iconSize={26}
                  />
                  {user.isOnline && (
                    <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <h4
                      onClick={() => handleViewProfile(user)}
                      className="font-bold text-sm text-slate-900 dark:text-white hover:underline cursor-pointer truncate"
                    >
                      {user.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {user.location || 'Sent you a friend request'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => acceptFriendRequest(user.id)}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectFriendRequest(user.id)}
                      className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accounts Grid */}
      {displayedUsers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-3">
          <Users size={38} className="mx-auto text-slate-300 dark:text-slate-700" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {searchQuery.trim()
              ? `No accounts matched "${searchQuery}".`
              : activeFilter === 'online'
              ? 'No one is online right now.'
              : activeFilter === 'friends'
              ? 'You have no friends added yet.'
              : activeFilter === 'following'
              ? 'You are not following anyone yet.'
              : activeFilter === 'requests'
              ? 'No pending friend requests right now.'
              : activeFilter === 'discover'
              ? 'You have connected with everyone on FRIENDS CHAT!'
              : 'No other accounts have been registered yet.'}
          </p>
          {(searchQuery.trim() || activeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Show All People
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedUsers.map((user) => {
            const status = getRelationStatus(user);
            return (
              <div
                key={user.id}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div
                  onClick={() => handleViewProfile(user)}
                  className="relative w-full h-44 cursor-pointer hover:opacity-95 overflow-hidden bg-slate-100 dark:bg-slate-800"
                >
                  <Avatar
                    src={user.avatar}
                    alt={user.name}
                    className="w-full h-full rounded-none"
                    iconSize={56}
                  />
                  {user.isOnline && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-600/95 text-white shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                      Active
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <h4
                      onClick={() => handleViewProfile(user)}
                      className="font-bold text-slate-900 dark:text-white hover:underline cursor-pointer truncate text-[15px]"
                    >
                      {user.name}
                    </h4>
                    <p
                      className={`text-xs truncate tabular-nums ${
                        status === 'friend' || status === 'following'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : status === 'incoming'
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {getMetaLine(user, status)}
                    </p>
                    {user.bio && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 pt-0.5">
                        {user.bio}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1">
                    {status === 'followable' || status === 'following' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => followUser(user.id)}
                          className={`flex-1 font-semibold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                            status === 'following'
                              ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                              : 'bg-blue-600 hover:bg-blue-700 text-white'
                          }`}
                        >
                          {status === 'following' ? <Check size={14} /> : <Plus size={14} />}
                          {status === 'following' ? 'Following' : 'Follow'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartChat(user.id)}
                          className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Message"
                        >
                          <MessageSquare size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickCall(user, 'video')}
                          className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Video Call"
                        >
                          <Video size={15} />
                        </button>
                      </>
                    ) : status === 'incoming' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => acceptFriendRequest(user.id)}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl text-xs transition-colors cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectFriendRequest(user.id)}
                          className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2 rounded-xl text-xs transition-colors cursor-pointer"
                        >
                          Delete
                        </button>
                      </>
                    ) : status === 'friend' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartChat(user.id)}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare size={14} />
                          Message
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickCall(user, 'audio')}
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Voice Call"
                        >
                          <Phone size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickCall(user, 'video')}
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Video Call"
                        >
                          <Video size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFriend(user.id)}
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer"
                          title="Unfriend"
                        >
                          <UserX size={15} />
                        </button>
                      </>
                    ) : status === 'sent' ? (
                      <>
                        <button
                          type="button"
                          disabled
                          className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-default"
                        >
                          <Clock size={14} />
                          Request Sent
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartChat(user.id)}
                          className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Message"
                        >
                          <MessageSquare size={15} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => sendFriendRequest(user.id)}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus size={14} />
                          Add Friend
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartChat(user.id)}
                          className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Message"
                        >
                          <MessageSquare size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
