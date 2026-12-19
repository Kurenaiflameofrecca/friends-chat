import React, { useState, useMemo } from 'react';
import {
  X,
  Share2,
  Globe,
  Users,
  Lock,
  Send,
  Link2,
  Check,
  Search,
  MessageSquare,
} from 'lucide-react';
import { Post, SharedPostSnapshot } from '../types';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { SharedPostCard } from './SharedPostCard';

interface SharePostModalProps {
  post: Post | null;
  onClose: () => void;
  onShared?: (message: string) => void;
}

export function SharePostModal({ post, onClose, onShared }: SharePostModalProps) {
  const {
    currentUser,
    users,
    conversations,
    sharePost,
    startConversation,
    sendMessage,
    setActiveConversationId,
    setActiveTab,
  } = useAuth();

  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<'public' | 'friends' | 'only_me'>('public');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sentToIds, setSentToIds] = useState<string[]>([]);
  const [messengerSearch, setMessengerSearch] = useState('');

  const rootSnapshot: SharedPostSnapshot | null = useMemo(() => {
    if (!post) return null;
    if (post.sharedPost) return post.sharedPost;
    return {
      id: post.id,
      userId: post.userId,
      author: post.author,
      content: post.content,
      image: post.image,
      videoUrl: post.videoUrl,
      liveStreamId: post.liveStreamId,
      createdAt: post.createdAt,
    };
  }, [post]);

  const messengerRecipients = useMemo(() => {
    const q = messengerSearch.trim().toLowerCase();
    // Prioritize friends and recent conversation participants
    const recentIds = new Set<string>();
    conversations.forEach((c) => {
      if (c.participantIds.includes(currentUser.id)) {
        c.participantIds.forEach((id) => {
          if (id !== currentUser.id) recentIds.add(id);
        });
      }
    });

    return users
      .filter((u) => u.id !== currentUser.id && !u.isBanned)
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aFriend = currentUser.friends.includes(a.id) ? 1 : 0;
        const bFriend = currentUser.friends.includes(b.id) ? 1 : 0;
        if (aFriend !== bFriend) return bFriend - aFriend;
        const aRec = recentIds.has(a.id) ? 1 : 0;
        const bRec = recentIds.has(b.id) ? 1 : 0;
        return bRec - aRec;
      })
      .slice(0, 8);
  }, [users, conversations, currentUser, messengerSearch]);

  if (!post || !rootSnapshot) return null;

  const handleShareToFeed = () => {
    sharePost(post.id, caption, privacy, true);
    setCaption('');
    onShared?.('Shared to your feed!');
    onClose();
  };

  const handleSendInMessenger = (recipientId: string) => {
    const convId = startConversation(recipientId);
    if (!convId) return;
    sendMessage(
      convId,
      caption.trim() || `Shared ${rootSnapshot.author.name}'s post`,
      undefined,
      undefined,
      undefined,
      rootSnapshot
    );
    sharePost(post.id, '', 'public', false);
    setSentToIds((prev) => [...prev, recipientId]);
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#post-${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard optional
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white dark:bg-gray-900 w-full max-w-lg rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden flex flex-col max-h-[90vh] my-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Share2 size={18} className="text-blue-600 dark:text-blue-400" />
            Share Post
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Author + Audience Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar src={currentUser.avatar} alt={currentUser.name} className="w-10 h-10 rounded-full" />
              <div>
                <p className="font-bold text-sm text-gray-900 dark:text-white leading-tight">
                  {currentUser.name}
                </p>
                <div className="mt-1 inline-flex items-center gap-1 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-lg">
                  {privacy === 'public' ? (
                    <Globe size={11} className="text-gray-600 dark:text-gray-300" />
                  ) : privacy === 'friends' ? (
                    <Users size={11} className="text-gray-600 dark:text-gray-300" />
                  ) : (
                    <Lock size={11} className="text-gray-600 dark:text-gray-300" />
                  )}
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as 'public' | 'friends' | 'only_me')}
                    className="bg-transparent text-xs font-semibold text-gray-700 dark:text-gray-300 outline-none cursor-pointer"
                  >
                    <option value="public">Public</option>
                    <option value="friends">Friends</option>
                    <option value="only_me">Only Me</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Optional Caption */}
          <textarea
            rows={2}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Say something about this... (optional)"
            className="w-full bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />

          {/* Embedded Post Preview */}
          <div className="-mx-4">
            <SharedPostCard sharedPost={rootSnapshot} compact />
          </div>

          {/* Share Now Button */}
          <button
            type="button"
            onClick={handleShareToFeed}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Share2 size={16} />
            Share Now to Feed
          </button>

          {/* Send in Messenger Section */}
          <div className="pt-3 border-t border-gray-200 dark:border-gray-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                <MessageSquare size={14} className="text-blue-600 dark:text-blue-400" />
                Send in Messenger
              </p>
              <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 px-2.5 py-1 rounded-full">
                <Search size={12} className="text-gray-400" />
                <input
                  type="text"
                  value={messengerSearch}
                  onChange={(e) => setMessengerSearch(e.target.value)}
                  placeholder="Search people..."
                  className="bg-transparent text-xs text-gray-800 dark:text-gray-200 outline-none w-28 sm:w-36 placeholder-gray-400"
                />
              </div>
            </div>

            {messengerRecipients.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-2">No users found.</p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {messengerRecipients.map((recipient) => {
                  const isSent = sentToIds.includes(recipient.id);
                  return (
                    <div
                      key={recipient.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/70 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={recipient.avatar} alt={recipient.name} className="w-8 h-8 rounded-full" iconSize={15} />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {recipient.name}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate">@{recipient.username}</p>
                        </div>
                      </div>
                      {isSent ? (
                        <button
                          type="button"
                          onClick={() => {
                            const convId = startConversation(recipient.id);
                            if (convId) {
                              setActiveConversationId(convId);
                              setActiveTab('messenger');
                              onClose();
                            }
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Check size={12} />
                          Sent
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSendInMessenger(recipient.id)}
                          className="px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/40 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Send size={11} />
                          Send
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer with Copy Link */}
        <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/60 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 px-3 py-1.5 rounded-lg hover:bg-gray-200/70 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Link2 size={14} />}
            {copiedLink ? 'Link Copied!' : 'Copy link'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
