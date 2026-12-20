import React, { useState, useMemo } from 'react';
import {
  Search,
  Video,
  MoreHorizontal,
  MessageSquare,
  UserPlus,
  X,
  Phone,
  Calendar,
  Radio,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { Avatar } from './Avatar';
import { db } from '../services/db';
import { canViewLiveStream, useLiveStreams } from '../utils/liveStore';

export function RightSidebar() {
  const {
    users,
    currentUser,
    startConversation,
    sendFriendRequest,
    acceptFriendRequest,
    followUser,
    setActiveTab,
    setActiveConversationId,
    setSelectedProfileUser,
    openLiveStream,
  } = useAuth();
  const { startCall } = useCall();

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [eventsVersion, setEventsVersion] = useState(0);

  const friendContacts = users.filter((u) => currentUser.friends.includes(u.id));

  const suggestedPeople = useMemo(() => {
    return users
      .filter(
        (u) =>
          u.id !== currentUser.id &&
          !u.isBanned &&
          (!currentUser.friends.includes(u.id) || u.isFounder)
      )
      .sort((a, b) => Number(Boolean(b.isFounder)) - Number(Boolean(a.isFounder)))
      .slice(0, 4);
  }, [users, currentUser.id, currentUser.friends]);

  const liveStreams = useLiveStreams();
  const activeLives = useMemo(
    () => liveStreams.filter((s) => s.status === 'live' && canViewLiveStream(s, currentUser)),
    [liveStreams, currentUser]
  );
  const upcomingEvent = useMemo(() => {
    void eventsVersion;
    return db.getEvents()[0] || null;
  }, [eventsVersion]);

  const filteredContacts = searchQuery.trim()
    ? friendContacts.filter((c) =>
        c.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : friendContacts;

  const handleStartChat = (userId: string) => {
    const convId = startConversation(userId);
    setActiveConversationId(convId);
    setActiveTab('messenger');
  };

  const handleQuickCall = (contact: (typeof users)[number], type: 'audio' | 'video') => {
    const convId = startConversation(contact.id);
    if (!convId) return;
    void startCall(
      {
        id: contact.id,
        name: contact.name,
        avatar: contact.avatar,
        isOnline: contact.isOnline,
      },
      type,
      convId
    );
  };

  const handleViewProfile = (user: typeof users[0]) => {
    setSelectedProfileUser(user);
    setActiveTab('profile');
  };

  const handleToggleEventRsvp = () => {
    if (!upcomingEvent) return;
    const all = db.getEvents();
    const updated = all.map((ev) => {
      if (ev.id !== upcomingEvent.id) return ev;
      const going = ev.attendees.includes(currentUser.id);
      return {
        ...ev,
        attendees: going
          ? ev.attendees.filter((id) => id !== currentUser.id)
          : [...ev.attendees, currentUser.id],
      };
    });
    db.saveEvents(updated);
    setEventsVersion((v) => v + 1);
  };

  return (
    <aside className="w-72 p-3 hidden xl:block sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto space-y-4 no-scrollbar">
      {/* Live Now or Upcoming Event Spotlight */}
      {activeLives.length > 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 p-3 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <Radio size={13} className="animate-pulse" />
              Live Now ({activeLives.length})
            </h4>
            <button
              type="button"
              onClick={() => openLiveStream(activeLives[0].id)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Watch
            </button>
          </div>
          {activeLives.slice(0, 2).map((live) => {
            const host = users.find((u) => u.id === live.hostId);
            const hostName = host?.name || live.hostName;
            return (
              <button
                key={live.id}
                type="button"
                onClick={() => openLiveStream(live.id)}
                className="w-full text-left p-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {live.title || `${hostName} is Live`}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {hostName} · {Math.max(live.views || 0, live.viewerCount || 1)} watching
                </p>
              </button>
            );
          })}
        </div>
      ) : upcomingEvent ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Calendar size={13} className="text-amber-500" />
              Upcoming Event
            </h4>
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              See all
            </button>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
              {upcomingEvent.title}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {new Date(upcomingEvent.date).toLocaleDateString()} · {upcomingEvent.attendees.length} going
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleEventRsvp}
            className={`w-full py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              upcomingEvent.attendees.includes(currentUser.id)
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-slate-700 dark:text-slate-200'
            }`}
          >
            {upcomingEvent.attendees.includes(currentUser.id) ? (
              <>
                <Check size={13} />
                Going
              </>
            ) : (
              'Interested / RSVP'
            )}
          </button>
        </div>
      ) : null}

      {/* People You May Know */}
      {suggestedPeople.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              People You May Know
            </h4>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              See all
            </button>
          </div>
          <div className="space-y-1.5">
            {suggestedPeople.map((person) => {
              const usesFollowers = Boolean(person.isFounder);
              const followerIds = person.followers || [];
              const isFollowing = followerIds.includes(currentUser.id) || (currentUser.following || []).includes(person.id);
              const sent = currentUser.sentRequests.includes(person.id) || person.friendRequests.includes(currentUser.id);
              const received = currentUser.friendRequests.includes(person.id);
              return (
                <div
                  key={person.id}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleViewProfile(person)}
                    className="shrink-0 cursor-pointer"
                  >
                    <Avatar src={person.avatar} alt={person.name} className="w-9 h-9 rounded-full" iconSize={16} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleViewProfile(person)}
                      className="text-xs font-bold text-slate-900 dark:text-white truncate block hover:underline cursor-pointer text-left w-full"
                    >
                      {person.name}
                    </button>
                    <p className="text-[11px] text-slate-400 truncate tabular-nums">
                      {usesFollowers
                        ? `${followerIds.length} ${followerIds.length === 1 ? 'follower' : 'followers'}`
                        : `@${person.username}`}
                    </p>
                  </div>
                  {usesFollowers ? (
                    <button
                      type="button"
                      onClick={() => followUser(person.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                        isFollowing
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  ) : received ? (
                    <button
                      type="button"
                      onClick={() => acceptFriendRequest(person.id)}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer shrink-0"
                    >
                      Accept
                    </button>
                  ) : sent ? (
                    <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-medium shrink-0">
                      Sent
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => sendFriendRequest(person.id)}
                      className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white transition-colors cursor-pointer shrink-0"
                      title={`Add ${person.name}`}
                    >
                      <UserPlus size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* Contacts Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            Contacts ({friendContacts.length})
          </h4>
          <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setActiveTab('live')}
              className="p-1 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              title="Start Live Video"
            >
              <Video size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setSearchQuery('');
              }}
              className={`p-1 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer ${
                showSearch ? 'text-blue-600 dark:text-blue-400' : ''
              }`}
              title="Search contacts"
            >
              <Search size={16} />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className="p-1 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              title="Friends & Requests"
            >
              <MoreHorizontal size={16} />
            </button>
          </div>
        </div>

        {/* Contact search input */}
        {showSearch && (
          <div className="relative mb-2">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search contacts..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-1 focus:ring-blue-500"
            />
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}

        {/* Contacts list or Empty State */}
        {friendContacts.length === 0 ? (
          <div className="text-center py-6 px-3 bg-white/80 dark:bg-slate-900/60 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No contacts yet. Add friends to chat and call anytime.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <UserPlus size={13} />
              Find Friends
            </button>
          </div>
        ) : filteredContacts.length === 0 ? (
          <p className="text-center py-4 text-xs text-slate-400">
            No contacts match &quot;{searchQuery}&quot;.
          </p>
        ) : (
          <div className="space-y-1">
            {filteredContacts.map((contact) => (
              <div
                key={contact.id}
                onClick={() => handleStartChat(contact.id)}
                className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800/80 cursor-pointer transition-colors relative group"
              >
                <div
                  className="relative shrink-0"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewProfile(contact);
                  }}
                  title={`View ${contact.name}'s profile`}
                >
                  <Avatar src={contact.avatar} alt={contact.name} className="w-9 h-9 rounded-full" />
                  {contact.isOnline && (
                    <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-900" />
                  )}
                </div>
                <span className="font-medium text-sm text-slate-800 dark:text-slate-200 truncate flex-1">
                  {contact.name}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickCall(contact, 'audio');
                    }}
                    className="p-1.5 hover:bg-slate-300/70 dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer"
                    title="Voice call"
                  >
                    <Phone size={13} className="text-emerald-600 dark:text-emerald-400" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickCall(contact, 'video');
                    }}
                    className="p-1.5 hover:bg-slate-300/70 dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer"
                    title="Video call"
                  >
                    <Video size={13} className="text-blue-600 dark:text-blue-400" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartChat(contact.id);
                    }}
                    className="p-1.5 hover:bg-slate-300/70 dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer"
                    title="Send message"
                  >
                    <MessageSquare size={13} className="text-slate-600 dark:text-slate-300" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
