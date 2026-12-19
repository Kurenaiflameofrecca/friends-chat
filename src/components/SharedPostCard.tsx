import React from 'react';
import { Globe } from 'lucide-react';
import { SharedPostSnapshot } from '../types';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { LivePostEmbed } from './LivePostEmbed';
import { PostMediaGallery } from './PostMediaGallery';
import { getPostMediaItems } from '../utils/postMedia';
import { formatRelativeTime, getPostBgTheme } from '../utils/postStyles';

interface SharedPostCardProps {
  sharedPost: SharedPostSnapshot;
  compact?: boolean;
  onNavigate?: () => void;
}

export function SharedPostCard({ sharedPost, compact = false, onNavigate }: SharedPostCardProps) {
  const { users, setSelectedProfileUser, setActiveTab } = useAuth();

  const handleOpenAuthor = (e: React.MouseEvent) => {
    e.stopPropagation();
    const authorUser = users.find((u) => u.id === sharedPost.author.id || u.id === sharedPost.userId);
    if (authorUser) {
      setSelectedProfileUser(authorUser);
      setActiveTab('profile');
      onNavigate?.();
    }
  };

  const isLive = Boolean(sharedPost.liveStreamId);
  const mediaList = getPostMediaItems(sharedPost);
  const bgTheme = mediaList.length === 0 && !isLive ? getPostBgTheme(sharedPost.bgStyle) : undefined;

  return (
    <div className="mx-4 mb-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 overflow-hidden shadow-2xs">
      {/* Media first if any */}
      {!compact && isLive ? (
        <LivePostEmbed
          post={{
            id: sharedPost.id,
            userId: sharedPost.userId,
            author: sharedPost.author,
            content: sharedPost.content,
            image: sharedPost.image,
            videoUrl: sharedPost.videoUrl,
            liveStreamId: sharedPost.liveStreamId,
            createdAt: sharedPost.createdAt,
            likes: [],
            commentsCount: 0,
            sharesCount: 0,
            privacy: 'public',
          }}
        />
      ) : (
        mediaList.length > 0 && (
          <PostMediaGallery
            items={mediaList}
            compact={compact}
            altPrefix={`${sharedPost.author.name}'s post`}
          />
        )
      )}

      {/* Original Author & Content */}
      <div className="p-3.5 space-y-2">
        <div
          onClick={handleOpenAuthor}
          className="flex items-center gap-2.5 cursor-pointer group w-fit"
        >
          <Avatar
            src={sharedPost.author.avatar}
            alt={sharedPost.author.name}
            className="w-8 h-8 rounded-full"
            iconSize={15}
          />
          <div>
            <h5 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white group-hover:underline leading-tight">
              {sharedPost.author.name}
              {sharedPost.feeling && (
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  {' '}is feeling <span className="font-semibold text-slate-700 dark:text-slate-200">{sharedPost.feeling}</span>
                </span>
              )}
            </h5>
            <div className="flex items-center gap-1 text-[11px] text-slate-400">
              <span>{formatRelativeTime(sharedPost.createdAt)}</span>
              <span>·</span>
              <Globe size={11} />
            </div>
          </div>
        </div>

        {sharedPost.content && (
          bgTheme ? (
            <div className={`rounded-xl p-5 text-center font-display font-bold text-base sm:text-lg text-white ${bgTheme.className}`}>
              {sharedPost.content}
            </div>
          ) : (
            <p className={`text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap ${compact ? 'line-clamp-3' : ''}`}>
              {sharedPost.content}
            </p>
          )
        )}
      </div>
    </div>
  );
}
