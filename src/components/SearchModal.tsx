import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  UserPlus,
  MessageSquare,
  UserCheck,
  Clock,
  Check,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../utils/postStyles';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const {
    currentUser,
    users,
    posts,
    sendFriendRequest,
    followUser,
    startConversation,
    setActiveConversationId,
    setSelectedProfileUser,
    setActiveTab,
  } = useAuth();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'users' | 'posts'>('all');

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmed = query.trim().toLowerCase();
  const otherUsers = users.filter((u) => u.id !== currentUser.id);

  const matchedUsers = trimmed
    ? otherUsers.filter(
        (u) =>
          u.name.toLowerCase().includes(trimmed) ||
          (u.username || '').toLowerCase().includes(trimmed) ||
          (u.email || '').toLowerCase().includes(trimmed) ||
          (u.phone || '').toLowerCase().includes(trimmed) ||
          (u.location || '').toLowerCase().includes(trimmed)
      )
    : otherUsers;

  const matchedPosts = trimmed
    ? posts.filter(
        (p) =>
          p.content.toLowerCase().includes(trimmed) ||
          p.author.name.toLowerCase().includes(trimmed)
      )
    : [];

  const handleMessageUser = (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    const convId = startConversation(userId);
    setActiveConversationId(convId);
    setActiveTab('messenger');
    onClose();
  };

  const handleAddFriend = (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    sendFriendRequest(userId);
  };

  const handleToggleFollow = (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    followUser(userId);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-20 p-4"
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in duration-150">
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search size={19} className="text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search FRIENDS CHAT for people and posts..."
            className="w-full bg-transparent border-none outline-none text-slate-900 dark:text-white placeholder-slate-400 text-sm sm:text-base"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          {(
            [
              { id: 'all', label: 'All Results' },
              { id: 'users', label: `People (${matchedUsers.length})` },
              { id: 'posts', label: trimmed ? `Posts (${matchedPosts.length})` : 'Posts' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                filter === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Results Container */}
        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {/* Users Results */}
          {(filter === 'all' || filter === 'users') && matchedUsers.length > 0 && (
            <div>
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2 tabular-nums">
                {trimmed ? `People (${matchedUsers.length})` : `People on FRIENDS CHAT (${matchedUsers.length})`}
              </h4>
              <div className="space-y-1">
                {matchedUsers.map((user) => {
                  const usesFollowers = Boolean(user.isFounder);
                  const followerIds = user.followers || [];
                  const isFollowing =
                    followerIds.includes(currentUser.id) ||
                    (currentUser.following || []).includes(user.id);
                  const isFriend = currentUser.friends.includes(user.id);
                  const isSent = currentUser.sentRequests.includes(user.id);
                  const isIncoming = currentUser.friendRequests.includes(user.id);

                  const relationLabel = usesFollowers
                    ? `${followerIds.length} ${followerIds.length === 1 ? 'follower' : 'followers'}`
                    : isFriend
                    ? 'Friend'
                    : isIncoming
                    ? 'Requested you'
                    : isSent
                    ? 'Request sent'
                    : user.location || 'FRIENDS CHAT member';

                  return (
                    <div
                      key={user.id}
                      onClick={() => {
                        setSelectedProfileUser(user);
                        setActiveTab('profile');
                        onClose();
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer transition-colors"
                    >
                      <div className="relative shrink-0">
                        <Avatar src={user.avatar} alt={user.name} className="w-10 h-10 rounded-full" />
                        {user.isOnline && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h5 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                          {user.name}
                        </h5>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          @{user.username} · {relationLabel}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {usesFollowers ? (
                          <button
                            type="button"
                            onClick={(e) => handleToggleFollow(e, user.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              isFollowing
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                                : 'bg-blue-600 hover:bg-blue-700 text-white'
                            }`}
                          >
                            {isFollowing ? <Check size={13} /> : <Plus size={13} />}
                            {isFollowing ? 'Following' : 'Follow'}
                          </button>
                        ) : isFriend ? (
                          <span className="p-1.5 text-emerald-600 dark:text-emerald-400" title="Friend">
                            <UserCheck size={15} />
                          </span>
                        ) : isSent ? (
                          <span className="p-1.5 text-slate-400" title="Request sent">
                            <Clock size={15} />
                          </span>
                        ) : !isIncoming ? (
                          <button
                            type="button"
                            onClick={(e) => handleAddFriend(e, user.id)}
                            className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                            title="Add Friend"
                          >
                            <UserPlus size={14} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={(e) => handleMessageUser(e, user.id)}
                          className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title="Message"
                        >
                          <MessageSquare size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Posts Results */}
          {(filter === 'all' || filter === 'posts') && trimmed && matchedPosts.length > 0 && (
            <div>
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2">
                Posts
              </h4>
              <div className="space-y-1.5">
                {matchedPosts.map((post) => (
                  <div
                    key={post.id}
                    onClick={() => {
                      const author = users.find((u) => u.id === post.userId);
                      if (author) {
                        setSelectedProfileUser(author);
                        setActiveTab('profile');
                      } else {
                        setActiveTab('home');
                      }
                      onClose();
                    }}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Avatar src={post.author.avatar} alt={post.author.name} className="w-6 h-6 rounded-full" iconSize={13} />
                      <span className="font-bold text-xs text-slate-900 dark:text-white">{post.author.name}</span>
                      <span className="text-[11px] text-slate-400">· {formatRelativeTime(post.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{post.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty states */}
          {filter === 'posts' && !trimmed && (
            <div className="text-center py-10 text-slate-400 text-sm">
              Type a keyword to search posts on FRIENDS CHAT.
            </div>
          )}

          {filter === 'users' && matchedUsers.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-sm">
              {trimmed ? `No accounts found for "${query}".` : 'No other accounts registered yet.'}
            </div>
          )}

          {filter === 'all' && trimmed && matchedUsers.length === 0 && matchedPosts.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-sm">
              No results found for &quot;{query}&quot;.
            </div>
          )}

          {filter === 'posts' && trimmed && matchedPosts.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-sm">
              No posts found for &quot;{query}&quot;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
