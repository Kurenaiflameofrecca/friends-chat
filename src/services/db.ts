import { User, Post, Comment, Conversation, Message, Notification, Story, Group, Page, Reel, ReelComment, MarketplaceItem, EventItem, Report, ReactionType } from '../types';
import { removeUserPassword } from '../utils/settingsStore';
import { syncLiveStreamsUserMeta } from '../utils/liveStore';

export const FOUNDER_EMAIL = 'dareencutie22@gmail.com';

const FOUNDER_SEED_USER: User = {
  id: 'user_founder',
  name: 'Dareen',
  username: 'dareen',
  email: FOUNDER_EMAIL,
  avatar: '',
  coverPhoto: '',
  bio: 'Welcome to my profile ✨',
  location: 'Philippines',
  work: '',
  education: '',
  relationship: '',
  friends: [],
  followers: [],
  following: [],
  friendRequests: [],
  sentRequests: [],
  savedPosts: [],
  isOnline: true,
  isFounder: true,
  isAdmin: true,
  createdAt: new Date(Date.now() - 86400000 * 60).toISOString(),
};

const INITIAL_USERS: User[] = [
  FOUNDER_SEED_USER,
  {
    id: 'user_1',
    name: 'Sarah Johnson',
    username: 'sarahj',
    email: 'sarah@example.com',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80',
    bio: 'Travel enthusiast, photographer, and coffee addict ☕️✈️',
    location: 'San Francisco, CA',
    work: 'UX Designer at TechCorp',
    education: 'Stanford University',
    relationship: 'Single',
    birthday: '1995-06-15',
    gender: 'Female',
    friends: ['user_2', 'user_3', 'user_5', 'user_6'],
    friendRequests: ['user_4'],
    sentRequests: [],
    savedPosts: ['post_1'],
    isOnline: true,
    isAdmin: true,
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
  },
  {
    id: 'user_2',
    name: 'Alex Rivera',
    username: 'alexdev',
    email: 'alex@example.com',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&auto=format&fit=crop&q=80',
    bio: 'Full-stack engineer & open-source builder 💻',
    location: 'New York, NY',
    work: 'Software Architect',
    education: 'MIT',
    relationship: 'In a relationship',
    birthday: '1993-11-20',
    gender: 'Male',
    friends: ['user_1', 'user_3', 'user_5'],
    friendRequests: [],
    sentRequests: [],
    savedPosts: [],
    isOnline: true,
    isAdmin: false,
    createdAt: new Date(Date.now() - 86400000 * 20).toISOString(),
  },
  {
    id: 'user_3',
    name: 'Jessica Chen',
    username: 'jesschen',
    email: 'jessica@example.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&auto=format&fit=crop&q=80',
    bio: 'Art director & minimalist designer 🎨🌿',
    location: 'Seattle, WA',
    work: 'Creative Director',
    education: 'Parsons School of Design',
    relationship: 'Married',
    birthday: '1996-03-10',
    gender: 'Female',
    friends: ['user_1', 'user_2', 'user_6'],
    friendRequests: [],
    sentRequests: [],
    savedPosts: [],
    isOnline: false,
    isAdmin: false,
    lastSeen: '10 minutes ago',
    createdAt: new Date(Date.now() - 86400000 * 15).toISOString(),
  },
  {
    id: 'user_4',
    name: 'Michael Smith',
    username: 'mikesmith',
    email: 'michael@example.com',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?w=1200&auto=format&fit=crop&q=80',
    bio: 'Fitness fanatic & mountain biker 🚴‍♂️🏔️',
    location: 'Denver, CO',
    work: 'Personal Trainer',
    education: 'University of Colorado',
    relationship: 'Single',
    birthday: '1992-08-05',
    gender: 'Male',
    friends: [],
    friendRequests: [],
    sentRequests: ['user_1'],
    savedPosts: [],
    isOnline: true,
    isAdmin: false,
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'user_5',
    name: 'Emily Watson',
    username: 'emilyw',
    email: 'emily@example.com',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80',
    bio: 'Bookworm, pastry chef & cat mom 🐈🍰',
    location: 'Chicago, IL',
    work: 'Head Pastry Chef',
    education: 'Culinary Institute',
    relationship: 'Single',
    birthday: '1994-12-01',
    gender: 'Female',
    friends: ['user_1', 'user_2'],
    friendRequests: [],
    sentRequests: [],
    savedPosts: [],
    isOnline: true,
    isAdmin: false,
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
  },
  {
    id: 'user_6',
    name: 'David Kim',
    username: 'davidk',
    email: 'david@example.com',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=1200&auto=format&fit=crop&q=80',
    bio: 'Startup founder & angel investor 🚀',
    location: 'Austin, TX',
    work: 'Founder @ VentureLab',
    education: 'UC Berkeley',
    relationship: 'Married',
    birthday: '1990-04-18',
    gender: 'Male',
    friends: ['user_1', 'user_3'],
    friendRequests: [],
    sentRequests: [],
    savedPosts: [],
    isOnline: false,
    lastSeen: '1 hour ago',
    createdAt: new Date(Date.now() - 86400000 * 25).toISOString(),
  }
];

const INITIAL_POSTS: Post[] = [
  {
    id: 'post_1',
    userId: 'user_2',
    author: {
      id: 'user_2',
      name: 'Alex Rivera',
      username: 'alexdev',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Just deployed a brand new full-stack React application with real-time messaging and dark mode! 🚀 What are you working on today?',
    image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1000&auto=format&fit=crop&q=80',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    likes: ['user_1', 'user_3', 'user_5', 'user_6'],
    reactions: { user_1: 'love', user_3: 'like', user_5: 'wow', user_6: 'like' },
    commentsCount: 4,
    sharesCount: 3,
    privacy: 'public'
  },
  {
    id: 'post_2',
    userId: 'user_1',
    author: {
      id: 'user_1',
      name: 'Sarah Johnson',
      username: 'sarahj',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Enjoying a peaceful morning hike in the mountains. Fresh air and sunshine are the best cure for a busy week! 🌲⛰️',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1000&auto=format&fit=crop&q=80',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    likes: ['user_2', 'user_4', 'user_5'],
    reactions: { user_2: 'love', user_4: 'wow', user_5: 'love' },
    commentsCount: 2,
    sharesCount: 1,
    privacy: 'public'
  },
  {
    id: 'post_3',
    userId: 'user_5',
    author: {
      id: 'user_5',
      name: 'Emily Watson',
      username: 'emilyw',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Just pulled a fresh batch of artisanal strawberry tarts out of the oven! Who wants the first slice? 🍓🍰',
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=1000&auto=format&fit=crop&q=80',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    likes: ['user_1', 'user_2', 'user_3', 'user_4', 'user_6'],
    reactions: { user_1: 'love', user_2: 'haha', user_3: 'love', user_4: 'wow', user_6: 'like' },
    commentsCount: 5,
    sharesCount: 2,
    privacy: 'public'
  },
  {
    id: 'post_4',
    userId: 'user_6',
    author: {
      id: 'user_6',
      name: 'David Kim',
      username: 'davidk',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Great brainstorming session with the founders today. Huge announcements coming soon for our AI platform! 💡🚀',
    image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1000&auto=format&fit=crop&q=80',
    createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    likes: ['user_1', 'user_2'],
    reactions: { user_1: 'wow', user_2: 'like' },
    commentsCount: 1,
    sharesCount: 0,
    privacy: 'public'
  }
];

const SAMPLE_GROUP_POSTS: Post[] = [
  {
    id: 'post_group_1',
    userId: 'user_2',
    groupId: 'group_1',
    author: {
      id: 'user_2',
      name: 'Alex Rivera',
      username: 'alexdev',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Quick tip for anyone upgrading React apps: keep your state close to where it is used and memoize expensive list filters! What is your favorite hook?',
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    likes: ['user_1', 'user_3'],
    reactions: { user_1: 'like', user_3: 'love' },
    commentsCount: 0,
    sharesCount: 1,
    privacy: 'public'
  },
  {
    id: 'post_group_2',
    userId: 'user_5',
    groupId: 'group_2',
    author: {
      id: 'user_5',
      name: 'Emily Watson',
      username: 'emilyw',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Weekend bake update! Tested a brown butter chocolate chip cookie recipe with flaky sea salt. Share your favorite comfort dessert below!',
    image: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=1000&auto=format&fit=crop&q=80',
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    likes: ['user_1', 'user_6'],
    reactions: { user_1: 'love', user_6: 'wow' },
    commentsCount: 0,
    sharesCount: 2,
    privacy: 'public'
  }
];

const INITIAL_COMMENTS: Comment[] = [
  {
    id: 'comm_1',
    postId: 'post_1',
    userId: 'user_1',
    author: {
      id: 'user_1',
      name: 'Sarah Johnson',
      username: 'sarahj',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'
    },
    content: 'That looks super clean! Love the UI design.',
    createdAt: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    likes: ['user_2']
  },
  {
    id: 'comm_2',
    postId: 'post_3',
    userId: 'user_2',
    author: {
      id: 'user_2',
      name: 'Alex Rivera',
      username: 'alexdev',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
    },
    content: 'Omg save me two slices please!! 🤤',
    createdAt: new Date(Date.now() - 3600000 * 7).toISOString(),
    likes: ['user_5']
  }
];

const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv_1_2',
    participantIds: ['user_1', 'user_2'],
    participants: {
      'user_1': { name: 'Sarah Johnson', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', isOnline: true },
      'user_2': { name: 'Alex Rivera', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80', isOnline: true }
    },
    lastMessage: 'Let us catch up soon!',
    lastMessageTime: new Date(Date.now() - 3600000 * 3).toISOString(),
    unreadCount: { 'user_1': 0, 'user_2': 0 }
  },
  {
    id: 'conv_1_5',
    participantIds: ['user_1', 'user_5'],
    participants: {
      'user_1': { name: 'Sarah Johnson', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80', isOnline: true },
      'user_5': { name: 'Emily Watson', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80', isOnline: true }
    },
    lastMessage: 'Are we still on for coffee this Friday?',
    lastMessageTime: new Date(Date.now() - 3600000 * 9).toISOString(),
    unreadCount: { 'user_1': 1, 'user_5': 0 }
  }
];

const INITIAL_MESSAGES: Message[] = [
  {
    id: 'msg_1',
    conversationId: 'conv_1_2',
    senderId: 'user_2',
    text: 'Hey Sarah! How is your new project going?',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    read: true
  },
  {
    id: 'msg_2',
    conversationId: 'conv_1_2',
    senderId: 'user_1',
    text: 'Going great! Just added real-time messaging and friends list.',
    createdAt: new Date(Date.now() - 3600000 * 3.5).toISOString(),
    read: true
  },
  {
    id: 'msg_3',
    conversationId: 'conv_1_5',
    senderId: 'user_5',
    text: 'Are we still on for coffee this Friday?',
    createdAt: new Date(Date.now() - 3600000 * 9).toISOString(),
    read: false
  }
];

const INITIAL_NOTIFICATIONS: Notification[] = [
  {
    id: 'notif_1',
    userId: 'user_1',
    actor: {
      id: 'user_2',
      name: 'Alex Rivera',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
    },
    type: 'like',
    content: 'liked your post.',
    targetId: 'post_2',
    read: false,
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 'notif_2',
    userId: 'user_1',
    actor: {
      id: 'user_5',
      name: 'Emily Watson',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80'
    },
    type: 'comment',
    content: 'commented on your photo.',
    targetId: 'post_2',
    read: false,
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
  }
];

const INITIAL_STORIES: Story[] = [
  {
    id: 'story_1',
    userId: 'user_2',
    authorName: 'Alex Rivera',
    authorAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    mediaUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    views: ['user_1']
  },
  {
    id: 'story_2',
    userId: 'user_5',
    authorName: 'Emily Watson',
    authorAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&auto=format&fit=crop&q=80',
    mediaUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    views: []
  }
];

const INITIAL_GROUPS: Group[] = [
  {
    id: 'group_1',
    name: 'React & TypeScript Developers',
    description: 'A global hub for React developers to share tips, hooks, and full-stack projects.',
    coverPhoto: 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=1200&auto=format&fit=crop&q=80',
    privacy: 'public',
    creatorId: 'user_1',
    members: ['user_1', 'user_2', 'user_3', 'user_5'],
    createdAt: new Date().toISOString()
  },
  {
    id: 'group_2',
    name: 'Bay Area Foodies & Bakers',
    description: 'Sharing recipes, restaurant recommendations, and weekend baking adventures!',
    coverPhoto: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200&auto=format&fit=crop&q=80',
    privacy: 'public',
    creatorId: 'user_5',
    members: ['user_1', 'user_5', 'user_6'],
    createdAt: new Date().toISOString()
  }
];

const INITIAL_PAGES: Page[] = [
  {
    id: 'page_1',
    name: 'Tech Innovations Daily',
    category: 'Technology & Media',
    description: 'Bringing you the latest breakthroughs in AI, software engineering, and web development.',
    avatar: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&auto=format&fit=crop&q=80',
    coverPhoto: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop&q=80',
    creatorId: 'user_1',
    followers: ['user_1', 'user_2', 'user_6'],
    createdAt: new Date().toISOString()
  }
];

const SAMPLE_VIDEO_REELS: Reel[] = [
  {
    id: 'reel_video_1',
    userId: 'user_5',
    authorName: 'Emily Watson',
    authorAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    mediaType: 'video',
    caption: 'Peaceful morning bloom in slow motion 🌸✨ #nature #relax #vibes',
    audioTitle: 'Original Audio • Emily Watson',
    category: 'Lifestyle',
    likes: ['user_1', 'user_2'],
    saves: [],
    shares: 4,
    views: 128,
    comments: [
      {
        id: 'rc_1',
        userId: 'user_1',
        authorName: 'Sarah Johnson',
        authorAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
        text: 'So calming to watch! 😍',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'reel_video_2',
    userId: 'user_3',
    authorName: 'Jessica Chen',
    authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4',
    mediaType: 'video',
    caption: 'Weekend energy hitting early! 🎬🔥 #weekend #mood #reels',
    audioTitle: 'Original Audio • Jessica Chen',
    category: 'Comedy',
    likes: ['user_1', 'user_2', 'user_5'],
    saves: [],
    shares: 7,
    views: 254,
    comments: [],
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
  },
];

const INITIAL_REELS: Reel[] = [
  ...SAMPLE_VIDEO_REELS,
  {
    id: 'reel_1',
    userId: 'user_2',
    authorName: 'Alex Rivera',
    authorAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
    videoUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&auto=format&fit=crop&q=80',
    mediaType: 'image',
    caption: 'Coding session setup at midnight 🌙💻 #developer #setup',
    audioTitle: 'Lo-Fi Midnight Beats',
    category: 'Tech',
    likes: ['user_1', 'user_3', 'user_5'],
    saves: [],
    shares: 2,
    views: 96,
    comments: [],
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
];

const INITIAL_MARKETPLACE: MarketplaceItem[] = [
  {
    id: 'item_1',
    sellerId: 'user_2',
    sellerName: 'Alex Rivera',
    title: 'MacBook Pro M3 Max (Like New)',
    price: 1999,
    category: 'Electronics',
    description: 'Barely used MacBook Pro 16-inch with M3 Max chip, 36GB RAM, 1TB SSD. Space Black.',
    imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80',
    location: 'New York, NY',
    createdAt: new Date().toISOString()
  },
  {
    id: 'item_2',
    sellerId: 'user_5',
    sellerName: 'Emily Watson',
    title: 'KitchenAid Stand Mixer (Empire Red)',
    price: 299,
    category: 'Home',
    description: 'Professional 5-quart bowl-lift stand mixer. Includes dough hook, wire whip, and flat beater.',
    imageUrl: 'https://images.unsplash.com/photo-1594385208974-8e7552671751?w=800&auto=format&fit=crop&q=80',
    location: 'Chicago, IL',
    createdAt: new Date().toISOString()
  }
];

const INITIAL_EVENTS: EventItem[] = [
  {
    id: 'event_1',
    title: 'Global React Developer Meetup 2026',
    description: 'Join us for a virtual & in-person gathering of frontend and full-stack React architects.',
    date: '2026-12-25T18:00:00.000Z',
    location: 'San Francisco, CA & Online',
    coverPhoto: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80',
    creatorId: 'user_1',
    attendees: ['user_1', 'user_2', 'user_6'],
    createdAt: new Date().toISOString()
  }
];

const INITIAL_REPORTS: Report[] = [];

const DB_SYNC_CHANNEL = 'fc_db_sync_v1';
let dbChannel: BroadcastChannel | null = null;
function getDbChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!dbChannel) {
    dbChannel = new BroadcastChannel(DB_SYNC_CHANNEL);
  }
  return dbChannel;
}

function getStorage<T>(key: string, initial: T): T {
  try {
    const item = localStorage.getItem(`fc_${key}`);
    return item ? JSON.parse(item) : initial;
  } catch (e) {
    return initial;
  }
}

const CLOUD_SYNC_KEYS = [
  'messages',
  'conversations',
  'posts',
  'comments',
  'notifications',
  'stories',
  'reels',
  'groups',
  'pages',
  'events',
  'marketplace',
  'reports',
  'deleted_items',
];

let cloudPushTimer: number | null = null;
const dirtyCloudKeys = new Set<string>();

function readCloudField(key: string): unknown {
  switch (key) {
    case 'messages': return getStorage('messages', INITIAL_MESSAGES);
    case 'conversations': return getStorage('conversations', INITIAL_CONVERSATIONS);
    case 'posts': return getStorage('posts', INITIAL_POSTS);
    case 'comments': return getStorage('comments', INITIAL_COMMENTS);
    case 'notifications': return getStorage('notifications', INITIAL_NOTIFICATIONS);
    case 'stories': return getStorage('stories', INITIAL_STORIES);
    case 'reels': return getStorage('reels', INITIAL_REELS);
    case 'groups': return getStorage('groups', INITIAL_GROUPS);
    case 'pages': return getStorage('pages', INITIAL_PAGES);
    case 'events': return getStorage('events', INITIAL_EVENTS);
    case 'marketplace': return getStorage('marketplace', INITIAL_MARKETPLACE);
    case 'reports': return getStorage('reports', INITIAL_REPORTS);
    case 'deleted_items': return getStorage<string[]>('deleted_items', []);
    default: return undefined;
  }
}

function pushCloudStoreNow(keysOverride?: string[]) {
  try {
    const keysToSend = keysOverride && keysOverride.length > 0
      ? keysOverride
      : CLOUD_SYNC_KEYS;
    const payload: Record<string, unknown> = {};
    for (const key of keysToSend) {
      const apiKey = key === 'deleted_items' ? 'deletedItemIds' : key;
      const val = readCloudField(key);
      if (val !== undefined) {
        payload[apiKey] = val;
      }
    }
    if (Object.keys(payload).length === 0) return;
    void fetch('/api/cloud/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {
    // Ignore
  }
}

function pushCloudStore(key?: string) {
  if (key && CLOUD_SYNC_KEYS.includes(key)) {
    dirtyCloudKeys.add(key);
  }
  if (cloudPushTimer !== null) {
    window.clearTimeout(cloudPushTimer);
  }
  cloudPushTimer = window.setTimeout(() => {
    cloudPushTimer = null;
    const keys = Array.from(dirtyCloudKeys);
    dirtyCloudKeys.clear();
    if (keys.length > 0) {
      pushCloudStoreNow(keys);
    }
  }, 40);
}

function recordDeletedItemIds(ids: string[]) {
  const valid = ids.filter((id) => typeof id === 'string' && id.trim().length > 0);
  if (valid.length === 0) return;
  const current = getStorage<string[]>('deleted_items', []);
  const merged = Array.from(new Set([...current, ...valid])).slice(-600);
  setStorage('deleted_items', merged, true);
  for (const itemId of valid) {
    void fetch('/api/cloud/delete-item', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    }).catch(() => {});
  }
}

function setStorage<T>(key: string, data: T, pushToCloud = true): boolean {
  try {
    localStorage.setItem(`fc_${key}`, JSON.stringify(data));
    getDbChannel()?.postMessage({ type: 'db-updated', key: `fc_${key}`, at: Date.now() });
    if (pushToCloud && CLOUD_SYNC_KEYS.includes(key)) {
      pushCloudStore(key);
    }
    return true;
  } catch (e) {
    console.error('Storage error', e);
    return false;
  }
}

function readDeletedUserIds(): string[] {
  const existing = getStorage<string[]>('deleted_users', []);
  if (!localStorage.getItem('fc_deleted_migrated_v1')) {
    localStorage.setItem('fc_deleted_migrated_v1', '1');
    const rawUsers = localStorage.getItem('fc_users');
    if (rawUsers) {
      try {
        const parsed = JSON.parse(rawUsers) as User[];
        const presentIds = new Set(parsed.map((u) => u.id));
        const missingSeedIds = INITIAL_USERS
          .filter((seed) => seed.id !== 'user_founder' && !presentIds.has(seed.id))
          .map((seed) => seed.id);
        if (missingSeedIds.length > 0) {
          const merged = Array.from(new Set([...existing, ...missingSeedIds]));
          setStorage('deleted_users', merged);
          return merged;
        }
      } catch {
        // Ignore parse error
      }
    }
  }
  return existing;
}

export const db = {
  getDeletedUserIds: (): string[] => readDeletedUserIds(),
  saveDeletedUserIds: (ids: string[]) => setStorage('deleted_users', Array.from(new Set(ids))),
  addDeletedUserId: (id: string) => {
    const current = readDeletedUserIds();
    if (!current.includes(id)) {
      setStorage('deleted_users', [...current, id]);
    }
  },

  getUsers: (): User[] => {
    const stored = getStorage<User[]>('users', INITIAL_USERS);
    const deletedSet = new Set(readDeletedUserIds());
    let changed = false;

    const upgraded = stored
      .filter((u) => {
        if (deletedSet.has(u.id)) {
          changed = true;
          return false;
        }
        return true;
      })
      .map((u) => {
        let next = u;
        if (
          u.friends?.some((id) => deletedSet.has(id)) ||
          u.followers?.some((id) => deletedSet.has(id)) ||
          u.following?.some((id) => deletedSet.has(id)) ||
          u.friendRequests?.some((id) => deletedSet.has(id)) ||
          u.sentRequests?.some((id) => deletedSet.has(id))
        ) {
          changed = true;
          next = {
            ...next,
            friends: (next.friends || []).filter((id) => !deletedSet.has(id)),
            followers: (next.followers || []).filter((id) => !deletedSet.has(id)),
            following: (next.following || []).filter((id) => !deletedSet.has(id)),
            friendRequests: (next.friendRequests || []).filter((id) => !deletedSet.has(id)),
            sentRequests: (next.sentRequests || []).filter((id) => !deletedSet.has(id)),
          };
        }
        if (next.email && next.email.toLowerCase() === FOUNDER_EMAIL && (!next.isFounder || !next.isAdmin)) {
          changed = true;
          next = {
            ...next,
            isFounder: true,
            isAdmin: true,
          };
        }
        if (next.bio && (next.bio.includes('Friends Chat') || next.bio.includes('FRINDS CHAT'))) {
          changed = true;
          next = {
            ...next,
            bio: next.bio.replaceAll('Friends Chat', 'FRIENDS CHAT').replaceAll('FRINDS CHAT', 'FRIENDS CHAT'),
          };
        }
        return next;
      });

    if (!localStorage.getItem('fc_founder_privacy_v1')) {
      localStorage.setItem('fc_founder_privacy_v1', '1');
      for (let i = 0; i < upgraded.length; i++) {
        const u = upgraded[i];
        if (u.work === 'Founder & CEO @ Friends Chat' || u.bio === 'Founder & Owner of Friends Chat') {
          upgraded[i] = {
            ...u,
            work: u.work === 'Founder & CEO @ Friends Chat' ? '' : u.work,
            bio: u.bio === 'Founder & Owner of Friends Chat' ? 'Welcome to my profile ✨' : u.bio,
          };
          changed = true;
        }
      }
    }

    if (!localStorage.getItem('fc_founder_seeded_v1')) {
      localStorage.setItem('fc_founder_seeded_v1', '1');
      const hasFounder = upgraded.some(
        (u) => u.isFounder || (u.email && u.email.toLowerCase() === FOUNDER_EMAIL)
      );
      if (!hasFounder && !deletedSet.has(FOUNDER_SEED_USER.id)) {
        upgraded.unshift(FOUNDER_SEED_USER);
        changed = true;
      }
    }

    if (changed) {
      setStorage('users', upgraded);
    }
    return upgraded;
  },
  saveUsers: (users: User[]): boolean => setStorage('users', users),

  purgeUsersLocally: (userIds: string[]) => {
    if (userIds.length === 0) return;
    const purgeSet = new Set(userIds);
    const mergedDeleted = Array.from(new Set([...readDeletedUserIds(), ...userIds]));
    setStorage('deleted_users', mergedDeleted);

    const remainingUsers = db
      .getUsers()
      .filter((u) => !purgeSet.has(u.id))
      .map((u) => ({
        ...u,
        friends: (u.friends || []).filter((id) => !purgeSet.has(id)),
        followers: (u.followers || []).filter((id) => !purgeSet.has(id)),
        following: (u.following || []).filter((id) => !purgeSet.has(id)),
        friendRequests: (u.friendRequests || []).filter((id) => !purgeSet.has(id)),
        sentRequests: (u.sentRequests || []).filter((id) => !purgeSet.has(id)),
      }));
    db.saveUsers(remainingUsers);

    db.savePosts(db.getPosts().filter((p) => !purgeSet.has(p.userId) && !purgeSet.has(p.author.id)));
    db.saveComments(db.getComments().filter((c) => !purgeSet.has(c.userId) && !purgeSet.has(c.author.id)));
    db.saveNotifications(
      db.getNotifications().filter((n) => !purgeSet.has(n.userId) && !purgeSet.has(n.actor.id))
    );
    db.saveStories(db.getStories().filter((s) => !purgeSet.has(s.userId)));
    db.saveReels(db.getReels().filter((r) => !purgeSet.has(r.userId)));
    db.saveMarketplace(db.getMarketplace().filter((m) => !purgeSet.has(m.sellerId)));
    db.saveGroups(
      db
        .getGroups()
        .filter((g) => !purgeSet.has(g.creatorId))
        .map((g) => ({ ...g, members: (g.members || []).filter((id) => !purgeSet.has(id)) }))
    );
    db.savePages(
      db
        .getPages()
        .filter((p) => !purgeSet.has(p.creatorId))
        .map((p) => ({ ...p, followers: (p.followers || []).filter((id) => !purgeSet.has(id)) }))
    );
    db.saveEvents(
      db
        .getEvents()
        .filter((ev) => !purgeSet.has(ev.creatorId))
        .map((ev) => ({ ...ev, attendees: (ev.attendees || []).filter((id) => !purgeSet.has(id)) }))
    );

    const remainingConvs = db
      .getConversations()
      .filter((c) => !c.participantIds.some((id) => purgeSet.has(id)));
    const remainingConvIds = new Set(remainingConvs.map((c) => c.id));
    db.saveConversations(remainingConvs);
    db.saveMessages(
      db.getMessages().filter((m) => !purgeSet.has(m.senderId) && remainingConvIds.has(m.conversationId))
    );

    for (const id of userIds) {
      localStorage.removeItem(`fc_settings_${id}`);
      removeUserPassword(id);
    }
  },

  getPosts: (): Post[] => {
    const stored = getStorage<Post[]>('posts', INITIAL_POSTS);
    if (!localStorage.getItem('fc_group_posts_v1_seeded')) {
      localStorage.setItem('fc_group_posts_v1_seeded', '1');
      const deletedSet = new Set(readDeletedUserIds());
      const existingIds = new Set(stored.map((p) => p.id));
      const toAdd = SAMPLE_GROUP_POSTS.filter(
        (p) => !existingIds.has(p.id) && !deletedSet.has(p.userId)
      );
      if (toAdd.length > 0) {
        const merged = [...toAdd, ...stored];
        setStorage('posts', merged);
        return merged;
      }
    }
    return stored;
  },
  savePosts: (posts: Post[], pushToCloud = true) => setStorage('posts', posts, pushToCloud),

  getComments: (): Comment[] => getStorage('comments', INITIAL_COMMENTS),
  saveComments: (comments: Comment[], pushToCloud = true) => setStorage('comments', comments, pushToCloud),

  getConversations: (): Conversation[] => getStorage('conversations', INITIAL_CONVERSATIONS),
  saveConversations: (convs: Conversation[], pushToCloud = true) => setStorage('conversations', convs, pushToCloud),

  getMessages: (): Message[] => getStorage('messages', INITIAL_MESSAGES),
  saveMessages: (msgs: Message[], pushToCloud = true) => setStorage('messages', msgs, pushToCloud),

  getNotifications: (): Notification[] => getStorage('notifications', INITIAL_NOTIFICATIONS),
  saveNotifications: (notifs: Notification[], pushToCloud = true) => setStorage('notifications', notifs, pushToCloud),

  getDeletedItemIds: (): string[] => getStorage<string[]>('deleted_items', []),
  saveDeletedItemIds: (ids: string[], pushToCloud = false) =>
    setStorage('deleted_items', Array.from(new Set(ids)).slice(-600), pushToCloud),
  recordDeletedItemIds: (ids: string[]) => recordDeletedItemIds(ids),
  pushCloudStore: () => pushCloudStoreNow(),

  getStories: (): Story[] => getStorage('stories', INITIAL_STORIES),
  saveStories: (stories: Story[], pushToCloud = true) => setStorage('stories', stories, pushToCloud),

  getGroups: (): Group[] => getStorage('groups', INITIAL_GROUPS),
  saveGroups: (groups: Group[], pushToCloud = true) => setStorage('groups', groups, pushToCloud),

  getPages: (): Page[] => getStorage('pages', INITIAL_PAGES),
  savePages: (pages: Page[], pushToCloud = true) => setStorage('pages', pages, pushToCloud),

  getReels: (): Reel[] => {
    const stored = getStorage<Reel[]>('reels', INITIAL_REELS);
    if (!localStorage.getItem('fc_reels_v2_seeded')) {
      localStorage.setItem('fc_reels_v2_seeded', '1');
      const existingIds = new Set(stored.map(r => r.id));
      const deletedSet = new Set(getStorage<string[]>('deleted_items', []));
      const toAdd = SAMPLE_VIDEO_REELS.filter(r => !existingIds.has(r.id) && !deletedSet.has(r.id));
      if (toAdd.length > 0) {
        const merged = [...toAdd, ...stored];
        setStorage('reels', merged);
        return merged;
      }
    }
    return stored;
  },
  saveReels: (reels: Reel[], pushToCloud = true) => setStorage('reels', reels, pushToCloud),

  getMarketplace: (): MarketplaceItem[] => getStorage('marketplace', INITIAL_MARKETPLACE),
  saveMarketplace: (items: MarketplaceItem[], pushToCloud = true) => setStorage('marketplace', items, pushToCloud),

  getEvents: (): EventItem[] => getStorage('events', INITIAL_EVENTS),
  saveEvents: (events: EventItem[], pushToCloud = true) => setStorage('events', events, pushToCloud),

  getReports: (): Report[] => getStorage('reports', INITIAL_REPORTS),
  saveReports: (reports: Report[], pushToCloud = true) => setStorage('reports', reports, pushToCloud),

  getCurrentUser: (): User => {
    const users = db.getUsers();
    const currentId = localStorage.getItem('fc_current_user_id') || 'user_1';
    return users.find(u => u.id === currentId) || users[0];
  },

  setCurrentUser: (userId: string) => {
    localStorage.setItem('fc_current_user_id', userId);
  },

  addUser: (user: User) => {
    const users = db.getUsers();
    users.push(user);
    db.saveUsers(users);
  },

  updateUser: (updatedUser: User): { ok: boolean; error?: string } => {
    const users = db.getUsers();
    const isFounderAccount =
      Boolean(updatedUser.isFounder) ||
      (updatedUser.email && updatedUser.email.toLowerCase() === FOUNDER_EMAIL);
    const normalizedUser: User = isFounderAccount
      ? { ...updatedUser, isFounder: true, isAdmin: true, updatedAt: new Date().toISOString() }
      : { ...updatedUser, updatedAt: new Date().toISOString() };

    const index = users.findIndex((u) => u.id === normalizedUser.id);
    if (index !== -1) {
      users[index] = normalizedUser;
    } else if (normalizedUser.isFounder) {
      users.unshift(normalizedUser);
    } else {
      users.push(normalizedUser);
    }

    const saved = db.saveUsers(users);
    if (!saved) {
      return {
        ok: false,
        error: 'Browser storage is full. Please try a smaller profile or cover photo.',
      };
    }

    // Propagate updated name, username, and avatar to existing posts, comments, conversations, notifications, stories, reels, and live streams
    try {
      const uid = normalizedUser.id;
      const authorMeta = {
        id: uid,
        name: normalizedUser.name,
        username: normalizedUser.username,
        avatar: normalizedUser.avatar,
      };

      const posts = db.getPosts();
      let postsChanged = false;
      const nextPosts = posts.map((p) => {
        let next = p;
        if (
          (p.userId === uid || p.author.id === uid) &&
          (p.author.name !== authorMeta.name ||
            p.author.username !== authorMeta.username ||
            p.author.avatar !== authorMeta.avatar)
        ) {
          postsChanged = true;
          next = { ...next, author: authorMeta };
        }
        if (
          p.sharedPost &&
          (p.sharedPost.userId === uid || p.sharedPost.author.id === uid) &&
          (p.sharedPost.author.name !== authorMeta.name ||
            p.sharedPost.author.username !== authorMeta.username ||
            p.sharedPost.author.avatar !== authorMeta.avatar)
        ) {
          postsChanged = true;
          next = {
            ...next,
            sharedPost: { ...p.sharedPost, author: authorMeta },
          };
        }
        return next;
      });
      if (postsChanged) db.savePosts(nextPosts);

      const comments = db.getComments();
      let commentsChanged = false;
      const nextComments = comments.map((c) => {
        if (
          (c.userId === uid || c.author.id === uid) &&
          (c.author.name !== authorMeta.name ||
            c.author.username !== authorMeta.username ||
            c.author.avatar !== authorMeta.avatar)
        ) {
          commentsChanged = true;
          return { ...c, author: authorMeta };
        }
        return c;
      });
      if (commentsChanged) db.saveComments(nextComments);

      const convs = db.getConversations();
      let convsChanged = false;
      const nextConvs = convs.map((conv) => {
        const existingP = conv.participants?.[uid];
        if (
          existingP &&
          (existingP.name !== normalizedUser.name ||
            existingP.avatar !== normalizedUser.avatar ||
            existingP.isOnline !== normalizedUser.isOnline)
        ) {
          convsChanged = true;
          return {
            ...conv,
            participants: {
              ...conv.participants,
              [uid]: {
                name: normalizedUser.name,
                avatar: normalizedUser.avatar,
                isOnline: normalizedUser.isOnline,
              },
            },
          };
        }
        return conv;
      });
      if (convsChanged) db.saveConversations(nextConvs);

      const notifs = db.getNotifications();
      let notifsChanged = false;
      const nextNotifs = notifs.map((n) => {
        if (
          n.actor?.id === uid &&
          (n.actor.name !== normalizedUser.name || n.actor.avatar !== normalizedUser.avatar)
        ) {
          notifsChanged = true;
          return {
            ...n,
            actor: {
              id: uid,
              name: normalizedUser.name,
              avatar: normalizedUser.avatar,
            },
          };
        }
        return n;
      });
      if (notifsChanged) db.saveNotifications(nextNotifs);

      const stories = db.getStories();
      let storiesChanged = false;
      const nextStories = stories.map((s) => {
        if (
          s.userId === uid &&
          (s.authorName !== normalizedUser.name || s.authorAvatar !== normalizedUser.avatar)
        ) {
          storiesChanged = true;
          return { ...s, authorName: normalizedUser.name, authorAvatar: normalizedUser.avatar };
        }
        return s;
      });
      if (storiesChanged) db.saveStories(nextStories);

      const reels = db.getReels();
      let reelsChanged = false;
      const nextReels = reels.map((r) => {
        let next = r;
        if (
          r.userId === uid &&
          (r.authorName !== normalizedUser.name || r.authorAvatar !== normalizedUser.avatar)
        ) {
          reelsChanged = true;
          next = { ...next, authorName: normalizedUser.name, authorAvatar: normalizedUser.avatar };
        }
        if (
          next.comments?.some(
            (rc) =>
              rc.userId === uid &&
              (rc.authorName !== normalizedUser.name || rc.authorAvatar !== normalizedUser.avatar)
          )
        ) {
          reelsChanged = true;
          next = {
            ...next,
            comments: next.comments.map((rc) =>
              rc.userId === uid
                ? { ...rc, authorName: normalizedUser.name, authorAvatar: normalizedUser.avatar }
                : rc
            ),
          };
        }
        return next;
      });
      if (reelsChanged) db.saveReels(nextReels);

      syncLiveStreamsUserMeta(
        uid,
        normalizedUser.name,
        normalizedUser.username,
        normalizedUser.avatar
      );
    } catch {
      // Non-fatal propagation error
    }

    return { ok: true };
  },

  addPost: (post: Post) => {
    const posts = db.getPosts();
    posts.unshift(post);
    db.savePosts(posts);
  },

  deletePost: (postId: string) => {
    const commentsToRemove = db.getComments().filter(c => c.postId === postId).map(c => c.id);
    recordDeletedItemIds([postId, ...commentsToRemove]);
    const posts = db.getPosts().filter(p => p.id !== postId);
    db.savePosts(posts);
    const comments = db.getComments().filter(c => c.postId !== postId);
    db.saveComments(comments);
  },

  addComment: (comment: Comment) => {
    const comments = db.getComments();
    comments.push(comment);
    db.saveComments(comments);

    const posts = db.getPosts();
    const post = posts.find(p => p.id === comment.postId);
    if (post) {
      post.commentsCount += 1;
      db.savePosts(posts);
    }
  },

  likeComment: (commentId: string, userId: string) => {
    const comments = db.getComments();
    const target = comments.find((c) => c.id === commentId);
    if (!target) return;
    const likes = target.likes || [];
    if (likes.includes(userId)) {
      target.likes = likes.filter((id) => id !== userId);
    } else {
      target.likes = [...likes, userId];
    }
    db.saveComments(comments);
  },

  deleteComment: (commentId: string, userId: string, isPrivileged = false): boolean => {
    const comments = db.getComments();
    const target = comments.find((c) => c.id === commentId);
    if (!target) return false;
    if (target.userId !== userId && !isPrivileged) return false;

    recordDeletedItemIds([commentId]);
    const remaining = comments.filter((c) => c.id !== commentId);
    db.saveComments(remaining);

    const posts = db.getPosts();
    const post = posts.find((p) => p.id === target.postId);
    if (post) {
      post.commentsCount = Math.max(0, (post.commentsCount || 1) - 1);
      db.savePosts(posts);
    }
    return true;
  },

  addMessage: (message: Message) => {
    const messages = db.getMessages();
    messages.push(message);
    db.saveMessages(messages);

    const convs = db.getConversations();
    const conv = convs.find(c => c.id === message.conversationId);
    if (conv) {
      if (message.marketplaceItem) {
        conv.lastMessage = `🛍️ ${message.marketplaceItem.title} • ${message.text?.trim() || 'Inquiry'}`;
      } else if (message.sharedPost) {
        conv.lastMessage = `Shared a post from ${message.sharedPost.author.name}`;
      } else if (message.text?.trim()) {
        conv.lastMessage = message.text.trim();
      } else if (message.video) {
        conv.lastMessage = '🎥 Video';
      } else if (message.audio) {
        conv.lastMessage =
          message.audio.type === 'music'
            ? `🎵 ${message.audio.name.replace(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus)$/i, '')}`
            : '🎤 Voice message';
      } else if (message.image) {
        conv.lastMessage = 'Sent a photo';
      } else {
        conv.lastMessage = 'Sent a message';
      }
      conv.lastMessageTime = message.createdAt;
      conv.participantIds.forEach(id => {
        if (id !== message.senderId) {
          conv.unreadCount[id] = (conv.unreadCount[id] || 0) + 1;
        }
      });
      db.saveConversations(convs);
    }
  },

  unsendMessage: (messageId: string, userId: string): boolean => {
    const messages = db.getMessages();
    const target = messages.find((m) => m.id === messageId);
    if (!target || target.senderId !== userId || target.isUnsent) return false;

    target.isUnsent = true;
    target.unsentAt = new Date().toISOString();
    target.text = '';
    delete target.image;
    delete target.audio;
    delete target.video;
    delete target.marketplaceItem;
    delete target.sharedPost;
    delete target.reactions;
    db.saveMessages(messages);

    // Update conversation preview if this was the latest message
    const convMessages = messages.filter((m) => m.conversationId === target.conversationId);
    const latestMsg = convMessages[convMessages.length - 1];
    if (latestMsg && latestMsg.id === target.id) {
      const convs = db.getConversations();
      const conv = convs.find((c) => c.id === target.conversationId);
      if (conv) {
        conv.lastMessage = 'Unsent a message';
        db.saveConversations(convs);
      }
    }
    return true;
  },

  reactToMessage: (messageId: string, userId: string, reaction: ReactionType) => {
    const messages = db.getMessages();
    const target = messages.find((m) => m.id === messageId);
    if (!target || target.isUnsent) return;

    const currentMap = { ...(target.reactions || {}) };
    if (currentMap[userId] === reaction) {
      delete currentMap[userId];
    } else {
      currentMap[userId] = reaction;
    }
    target.reactions = currentMap;
    db.saveMessages(messages);
  },

  addNotification: (notification: Notification) => {
    const notifs = db.getNotifications();
    notifs.unshift(notification);
    db.saveNotifications(notifs);
  },

  addGroup: (group: Group) => {
    const groups = db.getGroups();
    groups.push({ ...group, updatedAt: new Date().toISOString() });
    db.saveGroups(groups);
  },

  updateGroup: (updatedGroup: Group) => {
    const stamped = { ...updatedGroup, updatedAt: new Date().toISOString() };
    const groups = db.getGroups().map((g) => (g.id === stamped.id ? stamped : g));
    db.saveGroups(groups);
  },

  deleteGroup: (groupId: string) => {
    recordDeletedItemIds([groupId]);
    const groups = db.getGroups().filter((g) => g.id !== groupId);
    db.saveGroups(groups);
  },

  addPage: (page: Page) => {
    const pages = db.getPages();
    pages.push({ ...page, updatedAt: new Date().toISOString() });
    db.savePages(pages);
  },

  updatePage: (updatedPage: Page) => {
    const stamped = { ...updatedPage, updatedAt: new Date().toISOString() };
    const pages = db.getPages().map((p) => (p.id === stamped.id ? stamped : p));
    db.savePages(pages);
  },

  deletePage: (pageId: string) => {
    recordDeletedItemIds([pageId]);
    const pages = db.getPages().filter((p) => p.id !== pageId);
    db.savePages(pages);
  },

  addReel: (reel: Reel) => {
    const reels = db.getReels();
    reels.unshift(reel);
    db.saveReels(reels);
  },

  deleteReel: (reelId: string) => {
    recordDeletedItemIds([reelId]);
    const reels = db.getReels().filter(r => r.id !== reelId);
    db.saveReels(reels);
  },

  toggleSaveReel: (reelId: string, userId: string) => {
    const reels = db.getReels();
    const target = reels.find(r => r.id === reelId);
    if (!target) return;
    const saves = target.saves || [];
    target.saves = saves.includes(userId)
      ? saves.filter(id => id !== userId)
      : [...saves, userId];
    db.saveReels(reels);
  },

  addReelComment: (reelId: string, comment: ReelComment) => {
    const reels = db.getReels();
    const target = reels.find(r => r.id === reelId);
    if (!target) return;
    target.comments = [...(target.comments || []), comment];
    db.saveReels(reels);
  },

  incrementReelViews: (reelId: string) => {
    const reels = db.getReels();
    const target = reels.find(r => r.id === reelId);
    if (!target) return;
    target.views = (target.views || 0) + 1;
    db.saveReels(reels);
  },

  incrementReelShares: (reelId: string) => {
    const reels = db.getReels();
    const target = reels.find(r => r.id === reelId);
    if (!target) return;
    target.shares = (target.shares || 0) + 1;
    db.saveReels(reels);
  },

  addMarketplaceItem: (item: MarketplaceItem) => {
    const items = db.getMarketplace();
    items.unshift(item);
    db.saveMarketplace(items);
  },

  updateMarketplaceItem: (updatedItem: MarketplaceItem) => {
    const items = db.getMarketplace();
    const index = items.findIndex((i) => i.id === updatedItem.id);
    if (index !== -1) {
      items[index] = updatedItem;
      db.saveMarketplace(items);
    }
  },

  deleteMarketplaceItem: (itemId: string) => {
    recordDeletedItemIds([itemId]);
    const items = db.getMarketplace().filter((i) => i.id !== itemId);
    db.saveMarketplace(items);
  },

  addEvent: (event: EventItem) => {
    const events = db.getEvents();
    events.unshift(event);
    db.saveEvents(events);
  },

  updateEvent: (updatedEvent: EventItem) => {
    const events = db.getEvents().map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev));
    db.saveEvents(events);
  },

  deleteEvent: (eventId: string) => {
    recordDeletedItemIds([eventId]);
    const events = db.getEvents().filter((ev) => ev.id !== eventId);
    db.saveEvents(events);
  },

  addStory: (story: Story) => {
    const stories = db.getStories();
    stories.unshift(story);
    db.saveStories(stories);
  },

  deleteStory: (storyId: string) => {
    recordDeletedItemIds([storyId]);
    const stories = db.getStories().filter(s => s.id !== storyId);
    db.saveStories(stories);
  },

  markStoryViewed: (storyId: string, viewerId: string) => {
    const stories = db.getStories();
    const target = stories.find(s => s.id === storyId);
    if (target && !target.views.includes(viewerId)) {
      target.views.push(viewerId);
      db.saveStories(stories);
    }
  },

  addReport: (report: Report) => {
    const reports = db.getReports();
    reports.push(report);
    db.saveReports(reports);
  },

  deleteReport: (reportId: string) => {
    recordDeletedItemIds([reportId]);
    const reports = db.getReports().filter((r) => r.id !== reportId);
    db.saveReports(reports);
  }
};
