export interface User {
  id: string;
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  username: string;
  email: string;
  phone?: string;
  avatar: string;
  coverPhoto: string;
  bio: string;
  location: string;
  work?: string;
  education?: string;
  relationship?: string;
  birthday?: string;
  age?: number;
  phoneVerified?: boolean;
  gender?: string;
  friends: string[]; // user IDs
  followers?: string[]; // user IDs following this account (used for Founder)
  following?: string[]; // user IDs this account follows
  friendRequests: string[]; // user IDs of incoming requests
  sentRequests: string[]; // user IDs of outgoing requests
  savedPosts: string[]; // post IDs
  isOnline: boolean;
  isFounder?: boolean;
  isAdmin?: boolean;
  isBanned?: boolean;
  lastSeen?: string;
  statusNote?: string;
  statusNoteUpdatedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ReactionType = 'like' | 'love' | 'haha' | 'wow' | 'sad' | 'angry';

export interface PostMediaItem {
  id: string;
  url: string;
  type: 'image' | 'video';
  name?: string;
  size?: number;
}

export interface SharedPostSnapshot {
  id: string;
  userId: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  };
  content: string;
  image?: string;
  videoUrl?: string;
  media?: PostMediaItem[];
  liveStreamId?: string;
  bgStyle?: string;
  feeling?: string;
  isFounderUpdate?: boolean;
  createdAt: string;
}

export interface Post {
  id: string;
  userId: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  };
  content: string;
  image?: string;
  videoUrl?: string;
  media?: PostMediaItem[];
  liveStreamId?: string;
  bgStyle?: string;
  feeling?: string;
  sharedPost?: SharedPostSnapshot;
  createdAt: string;
  likes: string[]; // user IDs who reacted (kept for compatibility)
  reactions?: { [userId: string]: ReactionType };
  commentsCount: number;
  sharesCount: number;
  privacy: 'public' | 'friends' | 'only_me';
  isPinned?: boolean;
  isFounderUpdate?: boolean;
  groupId?: string;
  pageId?: string;
  poll?: {
    question: string;
    options: { text: string; votes: string[] }[];
  };
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  author: {
    id: string;
    name: string;
    username: string;
    avatar: string;
  };
  content: string;
  createdAt: string;
  likes: string[];
}

export interface MessageAudio {
  url: string;
  type: 'voice' | 'music';
  name: string;
  duration?: number; // seconds
  size?: number; // bytes
}

export interface MessageVideo {
  url: string;
  name: string;
  mime?: string;
  duration?: number; // seconds
  size?: number; // bytes
  width?: number;
  height?: number;
}

export interface MessageMarketplaceItem {
  id: string;
  title: string;
  price: number;
  imageUrl: string;
  location?: string;
  category?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  image?: string;
  audio?: MessageAudio;
  video?: MessageVideo;
  marketplaceItem?: MessageMarketplaceItem;
  sharedPost?: SharedPostSnapshot;
  reactions?: { [userId: string]: ReactionType };
  isUnsent?: boolean;
  unsentAt?: string;
  createdAt: string;
  read: boolean;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  participants: {
    [userId: string]: {
      name: string;
      avatar: string;
      isOnline: boolean;
    };
  };
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount: {
    [userId: string]: number;
  };
}

export interface Notification {
  id: string;
  userId: string; // recipient
  actor: {
    id: string;
    name: string;
    avatar: string;
  };
  type: 'like' | 'comment' | 'friend_request' | 'message' | 'friend_accept' | 'group_invite' | 'page_follow' | 'follow' | 'live' | 'new_member';
  content: string;
  targetId?: string; // postId or userId
  read: boolean;
  createdAt: string;
}

export interface Story {
  id: string;
  userId: string;
  authorName: string;
  authorAvatar: string;
  mediaUrl: string;
  mediaType?: 'image' | 'video' | 'text';
  text?: string;
  bgGradient?: string;
  caption?: string;
  createdAt: string;
  expiresAt: string;
  views: string[];
}

export interface Group {
  id: string;
  name: string;
  description: string;
  coverPhoto: string;
  privacy: 'public' | 'private';
  creatorId: string;
  members: string[]; // user IDs
  createdAt: string;
  updatedAt?: string;
}

export interface Page {
  id: string;
  name: string;
  category: string;
  description: string;
  avatar: string;
  coverPhoto: string;
  creatorId: string;
  followers: string[]; // user IDs
  createdAt: string;
  updatedAt?: string;
}

export interface ReelComment {
  id: string;
  userId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAt: string;
}

export interface Reel {
  id: string;
  userId: string;
  authorName: string;
  authorAvatar: string;
  videoUrl: string;
  mediaType?: 'video' | 'image';
  caption: string;
  audioTitle?: string;
  category?: string;
  likes: string[];
  saves?: string[];
  shares?: number;
  views?: number;
  comments?: ReelComment[];
  createdAt: string;
}

export interface MarketplaceItem {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar?: string;
  title: string;
  price: number;
  category: string;
  description: string;
  imageUrl: string;
  location: string;
  status?: 'available' | 'sold';
  createdAt: string;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  date: string;
  location: string;
  coverPhoto: string;
  creatorId: string;
  attendees: string[];
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: 'post' | 'user' | 'group';
  targetId: string;
  reason: string;
  createdAt: string;
}
