import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Settings,
  Moon,
  Sun,
  Lock,
  User as UserIcon,
  Bell,
  Shield,
  Palette,
  Database,
  LogOut,
  Check,
  Search,
  Volume2,
  Eye,
  EyeOff,
  Download,
  Trash2,
  RotateCcw,
  Ban,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Laptop,
  Sparkles,
  Globe,
  Mic,
  Square,
  History,
  HelpCircle,
  ChevronDown,
  AlertTriangle,
  Keyboard,
  Send,
  Radio,
  Crown,
} from 'lucide-react';
import { useAuth, playMessageChime } from '../context/AuthContext';
import { db } from '../services/db';
import { ImageUploadBox } from '../components/ImageUploadBox';
import { getPostReactionsMap, getReactionOption } from '../components/ReactionPicker';
import {
  AccentColor,
  DEFAULT_USER_SETTINGS,
  LiveCameraFilter,
  NotificationSoundStyle,
  UserSettings,
  applyVisualPreferences,
  formatSampleDate,
  getUserPassword,
  getUserSettings,
  saveUserSettings,
  setUserPassword,
} from '../utils/settingsStore';
import { Avatar } from '../components/Avatar';
import { FounderBadge } from '../components/FounderBadge';

type SettingsSection =
  | 'account'
  | 'security'
  | 'notifications'
  | 'privacy'
  | 'appearance'
  | 'language'
  | 'media'
  | 'live'
  | 'activity'
  | 'help'
  | 'data';

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

function ToggleRow({ title, description, checked, onChange, disabled = false }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="font-semibold text-sm text-gray-900 dark:text-white">{title}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`w-12 h-7 rounded-full transition-colors relative p-1 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          checked ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-700'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

const NAV_ITEMS: {
  id: SettingsSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  keywords: string;
}[] = [
  { id: 'account', label: 'Account & Profile', description: 'Photos, bio, username & email', icon: UserIcon, keywords: 'name email bio work location birthday gender avatar cover photo profile' },
  { id: 'security', label: 'Password & Security', description: 'Password, 2FA & sessions', icon: Lock, keywords: 'password 2fa two factor security login alerts sessions logout' },
  { id: 'notifications', label: 'Notifications', description: 'Pop-ups, sound style & volume', icon: Bell, keywords: 'popup toast sound chime pop bell soft volume mute dnd quiet reactions comments friends' },
  { id: 'privacy', label: 'Privacy & Blocking', description: 'Audience, online & blocked', icon: Shield, keywords: 'privacy online status read receipts search block unblock friends audience' },
  { id: 'appearance', label: 'Appearance & Chat', description: 'Theme, text size & contrast', icon: Palette, keywords: 'dark light mode theme font size accent color contrast enter send autoplay motion' },
  { id: 'language', label: 'Language & Region', description: 'Language, timezone & format', icon: Globe, keywords: 'language english filipino taglish timezone date time currency php usd' },
  { id: 'media', label: 'Media, Sound & Voice', description: 'Quality, mic test & audio', icon: Mic, keywords: 'voice microphone mic test upload quality video autoplay audio volume' },
  { id: 'live', label: 'Live & Broadcast', description: 'Live video, quality & filters', icon: Radio, keywords: 'live video broadcast stream camera filter mirror mute 720p 1080p reactions comments recap' },
  { id: 'activity', label: 'Activity Log', description: 'Posts, comments & reactions', icon: History, keywords: 'activity log history posts comments reactions messages delete' },
  { id: 'help', label: 'Help & Shortcuts', description: 'FAQ, keys & feedback', icon: HelpCircle, keywords: 'help faq support bug report feedback keyboard shortcuts' },
  { id: 'data', label: 'Data & Storage', description: 'Export, reset & delete account', icon: Database, keywords: 'export json download clear reset storage logout delete deactivate danger' },
];

const SOUND_STYLES: { id: NotificationSoundStyle; label: string; desc: string }[] = [
  { id: 'chime', label: 'Chime', desc: 'Crisp two-note alert' },
  { id: 'pop', label: 'Pop', desc: 'Quick chat bubble pop' },
  { id: 'bell', label: 'Bell', desc: 'Bright soft bell' },
  { id: 'soft', label: 'Soft', desc: 'Gentle warm tone' },
];

const ACCENT_COLORS: { id: AccentColor; label: string; swatch: string }[] = [
  { id: 'blue', label: 'Blue', swatch: 'bg-blue-600' },
  { id: 'indigo', label: 'Indigo', swatch: 'bg-indigo-600' },
  { id: 'violet', label: 'Violet', swatch: 'bg-violet-600' },
  { id: 'rose', label: 'Rose', swatch: 'bg-rose-600' },
  { id: 'emerald', label: 'Emerald', swatch: 'bg-emerald-600' },
];

const FAQ_ITEMS = [
  {
    q: 'How do I send music or voice messages?',
    a: 'Open Messenger, click the Files (paperclip) button, and choose Music / Audio or Voice Message. You can also click the Music or Mic icon directly in the chat bar or drag-and-drop audio files right into the chat.',
  },
  {
    q: 'Why can I upload large music files without the 3.5 MB error?',
    a: 'Local audio and voice messages are stored in your browser IndexedDB instead of localStorage, so large MP3, WAV, M4A, and long voice notes save and play smoothly across reloads.',
  },
  {
    q: 'How do I react with Heart, Funny, Wow, Sad, or Angry?',
    a: 'Hover over (or long-press on mobile) the Like button on any post to reveal all 6 animated reactions. Click the reaction summary under any post to see who reacted.',
  },
  {
    q: 'How do I switch between accounts or register a new user?',
    a: 'Click your profile avatar in the top-right navigation bar to switch accounts or log out and create a brand new account.',
  },
];

export function SettingsPage() {
  const {
    currentUser,
    users,
    posts,
    comments,
    messages,
    notifications,
    darkMode,
    setDarkMode,
    updateUserProfile,
    setSelectedProfileUser,
    setActiveTab,
    deletePost,
    markAllNotificationsAsRead,
    clearReadNotifications,
    logout,
    deleteCurrentAccount,
  } = useAuth();

  const [activeSection, setActiveSection] = useState<SettingsSection>('account');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Per-user settings preferences
  const [settings, setSettings] = useState<UserSettings>(() => getUserSettings(currentUser.id));

  // Account form state
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [accountForm, setAccountForm] = useState({
    name: currentUser.name,
    username: currentUser.username,
    email: currentUser.email,
    avatar: currentUser.avatar,
    coverPhoto: currentUser.coverPhoto,
    bio: currentUser.bio || '',
    location: currentUser.location || '',
    work: currentUser.work || '',
    education: currentUser.education || '',
    relationship: currentUser.relationship || 'Single',
    birthday: currentUser.birthday || '',
    gender: currentUser.gender || 'Prefer not to say',
  });

  // Security password form state
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  // Blocking dropdown
  const [selectedUserToBlock, setSelectedUserToBlock] = useState('');

  // Activity filter
  const [activityFilter, setActivityFilter] = useState<'all' | 'posts' | 'comments' | 'reactions' | 'messages'>('all');

  // FAQ & Feedback
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [feedbackCategory, setFeedbackCategory] = useState<'bug' | 'feature' | 'general'>('feature');
  const [feedbackText, setFeedbackText] = useState('');

  // Live microphone test
  const [isTestingMic, setIsTestingMic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState('');
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);

  const stopMicTest = () => {
    if (micRafRef.current !== null) {
      window.cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setIsTestingMic(false);
    setMicLevel(0);
  };

  useEffect(() => {
    return () => stopMicTest();
  }, []);

  const startMicTest = async () => {
    setMicError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Microphone testing is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setIsTestingMic(true);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 180) * 100)));
        micRafRef.current = window.requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setMicError('Microphone access denied. Allow mic permission in your browser to test voice input.');
      stopMicTest();
    }
  };

  // Sync state only when switching to a different account (not on 600ms background sync)
  useEffect(() => {
    const fresh = db.getUsers().find((u) => u.id === currentUser.id) || currentUser;
    const loaded = getUserSettings(fresh.id);
    setSettings(loaded);
    applyVisualPreferences(loaded);
    setAccountForm({
      name: fresh.name,
      username: fresh.username,
      email: fresh.email,
      avatar: fresh.avatar,
      coverPhoto: fresh.coverPhoto,
      bio: fresh.bio || '',
      location: fresh.location || '',
      work: fresh.work || '',
      education: fresh.education || '',
      relationship: fresh.relationship || 'Single',
      birthday: fresh.birthday || '',
      gender: fresh.gender || 'Prefer not to say',
    });
    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const updateSetting = <K extends keyof UserSettings>(key: K, value: UserSettings[K], message?: string) => {
    const updated = { ...settings, [key]: value };
    setSettings(updated);
    saveUserSettings(currentUser.id, updated);
    applyVisualPreferences(updated);

    if (key === 'showOnlineStatus') {
      updateUserProfile({ isOnline: Boolean(value) });
    }
    if (message) showToast(message);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingPhoto) return;
    const trimmedName = accountForm.name.trim();
    const trimmedUsername = accountForm.username.trim().replace(/^@/, '');
    const trimmedEmail = accountForm.email.trim();

    if (!trimmedName || !trimmedUsername) {
      showToast('Name and username cannot be empty.', 'error');
      return;
    }
    if (!trimmedEmail && !currentUser.phone) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }

    const duplicate = users.find(
      (u) =>
        u.id !== currentUser.id &&
        (u.username.toLowerCase() === trimmedUsername.toLowerCase() ||
          (trimmedEmail && u.email && u.email.toLowerCase() === trimmedEmail.toLowerCase()))
    );
    if (duplicate) {
      showToast('That username or email is already used by another account.', 'error');
      return;
    }

    const res = updateUserProfile({
      name: trimmedName,
      username: trimmedUsername,
      email: trimmedEmail,
      avatar: accountForm.avatar,
      coverPhoto: accountForm.coverPhoto,
      bio: accountForm.bio.trim(),
      location: accountForm.location.trim(),
      work: accountForm.work.trim(),
      education: accountForm.education.trim(),
      relationship: accountForm.relationship,
      birthday: accountForm.birthday,
      gender: accountForm.gender,
    });
    if (!res.ok) {
      showToast(res.error || 'Could not save account information.', 'error');
      return;
    }
    setAccountForm((prev) => ({
      ...prev,
      name: trimmedName,
      username: trimmedUsername,
      email: trimmedEmail,
      bio: prev.bio.trim(),
      location: prev.location.trim(),
      work: prev.work.trim(),
      education: prev.education.trim(),
    }));
    showToast('Account information saved!');
  };

  const handleResetAccountForm = () => {
    setAccountForm({
      name: currentUser.name,
      username: currentUser.username,
      email: currentUser.email,
      avatar: currentUser.avatar,
      coverPhoto: currentUser.coverPhoto,
      bio: currentUser.bio || '',
      location: currentUser.location || '',
      work: currentUser.work || '',
      education: currentUser.education || '',
      relationship: currentUser.relationship || 'Single',
      birthday: currentUser.birthday || '',
      gender: currentUser.gender || 'Prefer not to say',
    });
    showToast('Reverted to saved profile.');
  };

  const passwordStrength = useMemo(() => {
    if (!newPass) return { label: '', score: 0, color: 'bg-gray-200 dark:bg-gray-700' };
    let score = 0;
    if (newPass.length >= 6) score += 1;
    if (newPass.length >= 10) score += 1;
    if (/[A-Z]/.test(newPass) && /[0-9]/.test(newPass)) score += 1;
    if (/[^a-zA-Z0-9]/.test(newPass)) score += 1;
    if (score <= 1) return { label: 'Weak', score: 1, color: 'bg-red-500' };
    if (score === 2) return { label: 'Fair', score: 2, color: 'bg-amber-500' };
    if (score === 3) return { label: 'Good', score: 3, color: 'bg-blue-500' };
    return { label: 'Strong', score: 4, color: 'bg-emerald-500' };
  }, [newPass]);

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = getUserPassword(currentUser.id);
    if (saved && currentPass !== saved) {
      showToast('Current password is incorrect.', 'error');
      return;
    }
    if (newPass.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPass !== confirmPass) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }
    setUserPassword(currentUser.id, newPass);
    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
    showToast('Password updated successfully!');
  };

  const handleBlockUser = () => {
    if (!selectedUserToBlock || settings.blockedUserIds.includes(selectedUserToBlock)) return;
    updateSetting('blockedUserIds', [...settings.blockedUserIds, selectedUserToBlock], 'User blocked. Their posts are now hidden from your feed.');
    setSelectedUserToBlock('');
  };

  const handleUnblockUser = (userId: string) => {
    updateSetting('blockedUserIds', settings.blockedUserIds.filter((id) => id !== userId), 'User unblocked.');
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) {
      showToast('Please write a message before sending feedback.', 'error');
      return;
    }
    db.addReport({
      id: `fb_${Date.now()}`,
      reporterId: currentUser.id,
      targetType: 'user',
      targetId: feedbackCategory,
      reason: `[${feedbackCategory.toUpperCase()}] ${feedbackText.trim()}`,
      createdAt: new Date().toISOString(),
    });
    setFeedbackText('');
    showToast('Feedback submitted! Thank you for helping improve FRIENDS CHAT.');
  };

  const handleDownloadData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      account: currentUser,
      settings,
      posts: posts.filter((p) => p.userId === currentUser.id),
      comments: comments.filter((c) => c.userId === currentUser.id),
      sentMessagesCount: messages.filter((m) => m.senderId === currentUser.id).length,
      notificationsCount: notifications.filter((n) => n.userId === currentUser.id).length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `friends-chat-data-${currentUser.username || 'account'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Your data export has been downloaded.');
  };

  const handleResetPreferences = () => {
    setSettings({ ...DEFAULT_USER_SETTINGS });
    saveUserSettings(currentUser.id, { ...DEFAULT_USER_SETTINGS });
    applyVisualPreferences(DEFAULT_USER_SETTINGS);
    setDarkMode(false);
    updateUserProfile({ isOnline: true });
    showToast('All preferences reset to defaults.');
  };

  const handleConfirmDeleteAccount = () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    const result = deleteCurrentAccount();
    if (!result.ok) {
      setShowDeleteConfirm(false);
      setDeleteConfirmText('');
      showToast(result.error || 'Could not delete account.', 'error');
      return;
    }
    setShowDeleteConfirm(false);
    setDeleteConfirmText('');
  };

  const myNotifications = notifications.filter((n) => n.userId === currentUser.id);
  const unreadNotifCount = myNotifications.filter((n) => !n.read).length;
  const readNotifCount = myNotifications.filter((n) => n.read).length;
  const myPosts = posts.filter((p) => p.userId === currentUser.id);
  const myComments = comments.filter((c) => c.userId === currentUser.id);
  const myMessages = messages.filter((m) => m.senderId === currentUser.id);
  const myReactions = useMemo(() => {
    return posts
      .map((p) => {
        const map = getPostReactionsMap(p);
        const type = map[currentUser.id];
        return type ? { post: p, type, option: getReactionOption(type) } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [posts, currentUser.id]);

  const savedCount = (currentUser.savedPosts || []).length;

  const filteredNavItems = NAV_ITEMS.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.includes(q)
    );
  });

  const blockableUsers = users.filter((u) => u.id !== currentUser.id && !settings.blockedUserIds.includes(u.id));
  const blockedUsers = users.filter((u) => settings.blockedUserIds.includes(u.id));

  const storageInfo = useMemo(() => {
    try {
      const approxBytes = Object.keys(localStorage)
        .filter((k) => k.startsWith('fc_'))
        .reduce((sum, k) => sum + (localStorage.getItem(k)?.length || 0) * 2, 0);
      return approxBytes < 1024 * 1024
        ? `${(approxBytes / 1024).toFixed(1)} KB`
        : `${(approxBytes / (1024 * 1024)).toFixed(2)} MB`;
    } catch {
      return 'N/A';
    }
  }, [posts.length, messages.length, notifications.length, settings]);

  const sampleNow = new Date();
  const sampleTime = sampleNow.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: settings.timeFormat === '12h',
  });
  const sampleCurrency = settings.currency === 'PHP' ? '₱1,250.00' : settings.currency === 'EUR' ? '€24.99' : '$29.99';

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 pb-16 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Settings size={22} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white leading-tight">
              Settings & Privacy
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Complete control over your account, privacy, sound, language, activity, and data.
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-3.5 py-2 rounded-full shadow-xs w-full sm:w-72">
          <Search size={16} className="text-gray-400 shrink-0" />
          <input
            type="text"
            placeholder="Search any setting..."
            value={searchQuery}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              const firstMatch = NAV_ITEMS.find((item) =>
                `${item.label} ${item.description} ${item.keywords}`.toLowerCase().includes(val.toLowerCase())
              );
              if (firstMatch && val.trim()) setActiveSection(firstMatch.id);
            }}
            className="bg-transparent border-none outline-none text-xs w-full text-gray-900 dark:text-white placeholder-gray-400"
          />
        </div>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold border shadow-xs ${
            toast.type === 'error'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
          role="status"
        >
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span className="flex-1">{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Sidebar */}
        <aside className="lg:col-span-4 bg-white dark:bg-gray-900 p-2.5 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 space-y-1 lg:sticky lg:top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
          {filteredNavItems.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No matching settings found.</p>
          ) : (
            filteredNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (isTestingMic && item.id !== 'media') stopMicTest();
                    setActiveSection(item.id);
                  }}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-900/35 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{item.label}</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{item.description}</p>
                  </div>
                </button>
              );
            })
          )}

          <hr className="border-gray-200 dark:border-gray-800 my-2" />

          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold text-sm transition-all cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center shrink-0">
              <LogOut size={17} />
            </span>
            <div>
              <p className="font-bold text-sm">Log Out</p>
              <p className="text-[11px] text-red-400 font-normal">Sign out of this session</p>
            </div>
          </button>
        </aside>

        {/* Right Content Area */}
        <main className="lg:col-span-8 space-y-5">
          {/* 1. ACCOUNT & PROFILE */}
          {activeSection === 'account' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <Avatar
                      src={accountForm.avatar || currentUser.avatar}
                      alt={currentUser.name}
                      className="w-16 h-16 rounded-full ring-2 ring-blue-500/20"
                      iconSize={30}
                    />
                    <span
                      className={`absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-gray-900 ${
                        currentUser.isOnline ? 'bg-green-500' : 'bg-gray-400'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">{currentUser.name}</h3>
                      {currentUser.isFounder && <FounderBadge size="sm" />}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {currentUser.email || currentUser.phone || `@${currentUser.username}`}
                    </p>
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-1">
                      {currentUser.friends.length} friends • {myPosts.length} posts
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {currentUser.isFounder && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('admin')}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Crown size={14} />
                      Founder Center
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProfileUser(null);
                      setActiveTab('profile');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <ExternalLink size={14} />
                    View Profile
                  </button>
                </div>
              </div>

              <form onSubmit={handleSaveAccount} className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">Profile Photos & Details</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Update your profile picture, cover photo, and personal details.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Profile Picture</label>
                    <ImageUploadBox
                      value={accountForm.avatar}
                      onChange={(url) => setAccountForm((prev) => ({ ...prev, avatar: url }))}
                      folder="users"
                      label="Upload Avatar"
                      helperText="Square image recommended"
                      maxDimension={384}
                      previewClassName="h-32"
                      onUploadingChange={setIsUploadingPhoto}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">Cover Photo</label>
                    <ImageUploadBox
                      value={accountForm.coverPhoto}
                      onChange={(url) => setAccountForm((prev) => ({ ...prev, coverPhoto: url }))}
                      folder="users"
                      label="Upload Cover"
                      helperText="Landscape photo recommended"
                      maxDimension={960}
                      previewClassName="h-32"
                      onUploadingChange={setIsUploadingPhoto}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Full Name</label>
                    <input type="text" value={accountForm.name} onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Username</label>
                    <input type="text" value={accountForm.username} onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Email Address</label>
                  <input type="email" value={accountForm.email} onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Bio</label>
                  <textarea rows={3} value={accountForm.bio} onChange={(e) => setAccountForm({ ...accountForm, bio: e.target.value })} placeholder="Tell people a little about yourself..." className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40 resize-none" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Location</label>
                    <input type="text" value={accountForm.location} onChange={(e) => setAccountForm({ ...accountForm, location: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Work</label>
                    <input type="text" value={accountForm.work} onChange={(e) => setAccountForm({ ...accountForm, work: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Education</label>
                    <input type="text" value={accountForm.education} onChange={(e) => setAccountForm({ ...accountForm, education: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Relationship Status</label>
                    <select value={accountForm.relationship} onChange={(e) => setAccountForm({ ...accountForm, relationship: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer">
                      <option value="Single">Single</option>
                      <option value="In a relationship">In a relationship</option>
                      <option value="Engaged">Engaged</option>
                      <option value="Married">Married</option>
                      <option value="It's complicated">It's complicated</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Birthday</label>
                    <input type="date" value={accountForm.birthday} onChange={(e) => setAccountForm({ ...accountForm, birthday: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Gender</label>
                    <select value={accountForm.gender} onChange={(e) => setAccountForm({ ...accountForm, gender: e.target.value })} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer">
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button type="button" onClick={handleResetAccountForm} className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-semibold transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={isUploadingPhoto} className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-sm font-bold shadow-sm transition-all cursor-pointer disabled:cursor-not-allowed">
                    <Check size={16} />
                    {isUploadingPhoto ? 'Uploading...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </>
          )}

          {/* 2. PASSWORD & SECURITY */}
          {activeSection === 'security' && (
            <>
              <form onSubmit={handleChangePassword} className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">Change Password</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Use a strong password with letters, numbers, and symbols.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Current Password {getUserPassword(currentUser.id) ? '' : '(optional if not set yet)'}
                  </label>
                  <div className="relative">
                    <input type={showCurrentPass ? 'text' : 'password'} value={currentPass} onChange={(e) => setCurrentPass(e.target.value)} placeholder="Enter current password" className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 pr-10 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                    <button type="button" onClick={() => setShowCurrentPass((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer">
                      {showCurrentPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">New Password</label>
                    <div className="relative">
                      <input type={showNewPass ? 'text' : 'password'} value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="At least 6 characters" className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 pr-10 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                      <button type="button" onClick={() => setShowNewPass((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer">
                        {showNewPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Confirm New Password</label>
                    <input type={showNewPass ? 'text' : 'password'} value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="Re-enter new password" className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                </div>

                {newPass && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Password strength</span>
                      <span className="font-bold text-gray-700 dark:text-gray-200">{passwordStrength.label}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 h-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div key={step} className={`rounded-full transition-colors ${step <= passwordStrength.score ? passwordStrength.color : 'bg-gray-200 dark:bg-gray-800'}`} />
                      ))}
                    </div>
                  </div>
                )}

                <button type="submit" className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-all cursor-pointer">
                  <Lock size={15} />
                  Update Password
                </button>
              </form>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 divide-y divide-gray-100 dark:divide-gray-800">
                <ToggleRow
                  title="Two-Factor Authentication (2FA)"
                  description={settings.twoFactorEnabled ? 'Enabled — extra verification protects your account.' : 'Add an extra layer of protection when signing in.'}
                  checked={settings.twoFactorEnabled}
                  onChange={(v) => updateSetting('twoFactorEnabled', v, v ? '2FA enabled.' : '2FA disabled.')}
                />
                <ToggleRow
                  title="Login Alerts"
                  description="Get notified when your account is accessed from a new session."
                  checked={settings.loginAlerts}
                  onChange={(v) => updateSetting('loginAlerts', v, v ? 'Login alerts turned on.' : 'Login alerts turned off.')}
                />
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-3">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Active Session</h3>
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Laptop size={20} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white truncate">Current Browser Session</p>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Active now • {currentUser.email || currentUser.phone || currentUser.name}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setShowLogoutConfirm(true)} className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-bold cursor-pointer shrink-0">
                    Sign Out
                  </button>
                </div>
              </div>
            </>
          )}

          {/* 3. NOTIFICATIONS */}
          {activeSection === 'notifications' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg text-gray-900 dark:text-white">Messages & Alerts</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Customize pop-ups, notification tone, and volume.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playMessageChime(settings.soundStyle, settings.soundVolume);
                      showToast(`Played "${settings.soundStyle}" tone at ${settings.soundVolume}% volume.`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Volume2 size={15} />
                    Test Sound
                  </button>
                </div>

                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  <ToggleRow title="Do Not Disturb" description="Temporarily silence pop-up message alerts and sounds." checked={settings.doNotDisturb} onChange={(v) => updateSetting('doNotDisturb', v, v ? 'Do Not Disturb enabled.' : 'Do Not Disturb disabled.')} />
                  <ToggleRow title="Message Pop-up Toasts" description="Show a floating pop-up when a new message arrives." checked={settings.messagePopups} disabled={settings.doNotDisturb} onChange={(v) => updateSetting('messagePopups', v, v ? 'Message pop-ups turned on.' : 'Message pop-ups turned off.')} />
                  <ToggleRow title="Notification Sound" description="Play a tone when receiving messages in another tab." checked={settings.messageSound} disabled={settings.doNotDisturb} onChange={(v) => updateSetting('messageSound', v, v ? 'Notification sound turned on.' : 'Notification sound muted.')} />
                </div>

                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">Notification Sound Style</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SOUND_STYLES.map((s) => {
                      const active = settings.soundStyle === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            updateSetting('soundStyle', s.id);
                            playMessageChime(s.id, settings.soundVolume);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/35 text-blue-700 dark:text-blue-300'
                              : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                          }`}
                        >
                          <p className="text-xs font-bold">{s.label}</p>
                          <p className="text-[10px] text-gray-400">{s.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300">
                    <span>Alert Volume</span>
                    <span>{settings.soundVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={settings.soundVolume}
                    onChange={(e) => updateSetting('soundVolume', Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">Activity Notifications</h3>
                  <button
                    type="button"
                    onClick={() => {
                      markAllNotificationsAsRead();
                      showToast('All notifications marked as read.');
                    }}
                    disabled={unreadNotifCount === 0}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    Mark all read ({unreadNotifCount})
                  </button>
                </div>
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  <ToggleRow title="Likes & Reactions" description="Notify me when someone reacts to my posts." checked={settings.notifyReactions} onChange={(v) => updateSetting('notifyReactions', v)} />
                  <ToggleRow title="Comments" description="Notify me when someone comments on my posts." checked={settings.notifyComments} onChange={(v) => updateSetting('notifyComments', v)} />
                  <ToggleRow title="Friend Requests" description="Notify me about new friend requests and acceptances." checked={settings.notifyFriendRequests} onChange={(v) => updateSetting('notifyFriendRequests', v)} />
                  <ToggleRow title="Groups" description="Notify me about group invites and posts." checked={settings.notifyGroups} onChange={(v) => updateSetting('notifyGroups', v)} />
                  <ToggleRow title="Events" description="Notify me about upcoming events and reminders." checked={settings.notifyEvents} onChange={(v) => updateSetting('notifyEvents', v)} />
                </div>
              </div>
            </>
          )}

          {/* 4. PRIVACY & BLOCKING */}
          {activeSection === 'privacy' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">Privacy Controls</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Default audience automatically applies when creating new posts.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Default Post Audience</label>
                    <select value={settings.defaultPostPrivacy} onChange={(e) => updateSetting('defaultPostPrivacy', e.target.value as UserSettings['defaultPostPrivacy'], 'Default post audience updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                      <option value="public">🌍 Public</option>
                      <option value="friends">👥 Friends</option>
                      <option value="only_me">🔒 Only Me</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Who can see your friends list?</label>
                    <select value={settings.friendsListVisibility} onChange={(e) => updateSetting('friendsListVisibility', e.target.value as UserSettings['friendsListVisibility'], 'Friends list visibility updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                      <option value="public">Public</option>
                      <option value="friends">Friends</option>
                      <option value="only_me">Only Me</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Who can send friend requests?</label>
                    <select value={settings.whoCanSendRequests} onChange={(e) => updateSetting('whoCanSendRequests', e.target.value as UserSettings['whoCanSendRequests'], 'Friend request setting updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                      <option value="everyone">Everyone</option>
                      <option value="friends_of_friends">Friends of friends</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Who can message you?</label>
                    <select value={settings.whoCanMessage} onChange={(e) => updateSetting('whoCanMessage', e.target.value as UserSettings['whoCanMessage'], 'Message privacy updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                      <option value="everyone">Everyone</option>
                      <option value="friends">Friends only</option>
                    </select>
                  </div>
                </div>

                <hr className="border-gray-100 dark:border-gray-800" />

                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  <ToggleRow title="Active / Online Status" description="Show a green dot when you are active on FRIENDS CHAT." checked={settings.showOnlineStatus} onChange={(v) => updateSetting('showOnlineStatus', v, v ? 'You now appear online.' : 'Active status hidden.')} />
                  <ToggleRow title="Read Receipts in Messenger" description="Let people know when you have seen their messages." checked={settings.readReceipts} onChange={(v) => updateSetting('readReceipts', v)} />
                  <ToggleRow title="Allow Profile in Search" description="Let others find your profile using your name or username." checked={settings.allowProfileSearch} onChange={(v) => updateSetting('allowProfileSearch', v)} />
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                    <Ban size={18} className="text-red-500" />
                    Blocked Users
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Blocked users' posts are hidden from your Home Feed immediately.</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <select value={selectedUserToBlock} onChange={(e) => setSelectedUserToBlock(e.target.value)} className="flex-1 bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                    <option value="">Select a user to block...</option>
                    {blockableUsers.map((u) => (
                      <option key={u.id} value={u.id}>{u.name} (@{u.username})</option>
                    ))}
                  </select>
                  <button type="button" onClick={handleBlockUser} disabled={!selectedUserToBlock} className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-gray-300 dark:disabled:bg-gray-800 disabled:text-gray-500 text-white text-sm font-bold cursor-pointer disabled:cursor-not-allowed shrink-0">
                    Block User
                  </button>
                </div>

                {blockedUsers.length === 0 ? (
                  <p className="text-xs text-gray-400 py-1">You haven't blocked anyone.</p>
                ) : (
                  <div className="space-y-2">
                    {blockedUsers.map((u) => (
                      <div key={u.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/70">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar src={u.avatar} alt={u.name} className="w-9 h-9 rounded-full" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{u.name}</p>
                            <p className="text-xs text-gray-500 truncate">@{u.username}</p>
                          </div>
                        </div>
                        <button type="button" onClick={() => handleUnblockUser(u.id)} className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 text-xs font-bold text-gray-700 dark:text-gray-200 cursor-pointer shrink-0">
                          Unblock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* 5. APPEARANCE & CHAT */}
          {activeSection === 'appearance' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Theme & Display</h3>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDarkMode(false);
                      showToast('Light Mode activated.');
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      !darkMode ? 'border-blue-600 bg-blue-50/70' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center mb-3"><Sun size={20} /></div>
                    <p className="font-bold text-sm text-gray-900 dark:text-white">Light Mode</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Bright and clean look</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDarkMode(true);
                      showToast('Dark Mode activated.');
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      darkMode ? 'border-blue-500 bg-blue-950/35' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mb-3"><Moon size={20} /></div>
                    <p className="font-bold text-sm text-gray-900 dark:text-white">Dark Mode</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Easy on the eyes at night</p>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Text Size</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['small', 'normal', 'large'] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => updateSetting('fontSize', size, `Text size set to ${size}.`)}
                        className={`py-2.5 px-3 rounded-xl border font-bold capitalize transition-all cursor-pointer ${
                          size === 'small' ? 'text-xs' : size === 'large' ? 'text-base' : 'text-sm'
                        } ${
                          settings.fontSize === size
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/35 text-blue-600 dark:text-blue-400'
                            : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Accent Preference</label>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_COLORS.map((c) => {
                      const active = settings.accentColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => updateSetting('accentColor', c.id, `Accent set to ${c.label}.`)}
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                            active ? 'border-gray-900 dark:border-white bg-gray-50 dark:bg-gray-800' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-full ${c.swatch} ${active ? 'ring-2 ring-offset-2 ring-gray-400 dark:ring-offset-gray-900' : ''}`} />
                          <span className="text-gray-800 dark:text-gray-200">{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 divide-y divide-gray-100 dark:divide-gray-800">
                <ToggleRow title="High Contrast Mode" description="Increase contrast slightly for easier reading." checked={settings.highContrast} onChange={(v) => updateSetting('highContrast', v, v ? 'High contrast enabled.' : 'High contrast disabled.')} />
                <ToggleRow title="Press Enter to Send Messages" description="Send messages immediately when pressing Enter in Messenger." checked={settings.enterToSend} onChange={(v) => updateSetting('enterToSend', v)} />
                <ToggleRow title="Auto-Play Voice Messages" description="Keep audio controls ready to play seamlessly inside conversations." checked={settings.autoPlayAudio} onChange={(v) => updateSetting('autoPlayAudio', v)} />
                <ToggleRow title="Reduced Motion" description="Minimize reaction bounces and interface animations." checked={settings.reducedMotion} onChange={(v) => updateSetting('reducedMotion', v, v ? 'Reduced motion enabled.' : 'Animations restored.')} />
              </div>
            </>
          )}

          {/* 6. LANGUAGE & REGION */}
          {activeSection === 'language' && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
              <div>
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Language & Region</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Set your preferred language, timezone, date, time, and currency format.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Display Language</label>
                  <select value={settings.language} onChange={(e) => updateSetting('language', e.target.value as UserSettings['language'], 'Language preference saved.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                    <option value="en">English (US)</option>
                    <option value="fil">Filipino (Tagalog)</option>
                    <option value="taglish">Taglish (Mixed)</option>
                    <option value="es">Español</option>
                    <option value="ja">日本語</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Timezone</label>
                  <select value={settings.timezone} onChange={(e) => updateSetting('timezone', e.target.value, 'Timezone updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                    <option value="Asia/Manila">Asia/Manila (GMT+8)</option>
                    <option value="Asia/Tokyo">Asia/Tokyo (GMT+9)</option>
                    <option value="Asia/Singapore">Asia/Singapore (GMT+8)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Date Format</label>
                  <select value={settings.dateFormat} onChange={(e) => updateSetting('dateFormat', e.target.value as UserSettings['dateFormat'], 'Date format updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Time Format</label>
                  <select value={settings.timeFormat} onChange={(e) => updateSetting('timeFormat', e.target.value as UserSettings['timeFormat'], 'Time format updated.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                    <option value="12h">12-hour (2:30 PM)</option>
                    <option value="24h">24-hour (14:30)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Marketplace Currency</label>
                  <select value={settings.currency} onChange={(e) => updateSetting('currency', e.target.value as UserSettings['currency'], 'Currency preference saved.')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                    <option value="PHP">Philippine Peso (₱ PHP)</option>
                    <option value="USD">US Dollar ($ USD)</option>
                    <option value="EUR">Euro (€ EUR)</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">Live Format Preview</p>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {formatSampleDate(sampleNow, settings.dateFormat)} • {sampleTime} • {sampleCurrency}
                </p>
              </div>
            </div>
          )}

          {/* 7. MEDIA, SOUND & VOICE */}
          {activeSection === 'media' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">Media & Uploads</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Configure photo upload quality and playback behavior.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Photo Upload Quality</label>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: 'standard', label: 'Standard', desc: 'Fastest upload' },
                      { id: 'high', label: 'High', desc: 'Balanced' },
                      { id: 'original', label: 'Original', desc: 'Best clarity' },
                    ] as const).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => updateSetting('uploadQuality', q.id, `Upload quality set to ${q.label}.`)}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                          settings.uploadQuality === q.id
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/35 text-blue-700 dark:text-blue-300'
                            : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        <p className="text-xs font-bold">{q.label}</p>
                        <p className="text-[10px] text-gray-400">{q.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  <ToggleRow title="Auto-Play Videos & Reels" description="Start Reels and video previews automatically when opened." checked={settings.autoPlayVideos} onChange={(v) => updateSetting('autoPlayVideos', v)} />
                  <ToggleRow title="Auto-Play Voice Messages" description="Keep voice notes ready for instant playback in chats." checked={settings.autoPlayAudio} onChange={(v) => updateSetting('autoPlayAudio', v)} />
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg text-gray-900 dark:text-white">Microphone Check</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Test your microphone before sending voice chat messages.</p>
                  </div>
                  {isTestingMic ? (
                    <button type="button" onClick={stopMicTest} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer shrink-0">
                      <Square size={13} className="fill-current" />
                      Stop Test
                    </button>
                  ) : (
                    <button type="button" onClick={() => void startMicTest()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0">
                      <Mic size={14} />
                      Test Mic
                    </button>
                  )}
                </div>

                {micError && (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-3 rounded-xl border border-red-200 dark:border-red-900">
                    {micError}
                  </p>
                )}

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>{isTestingMic ? 'Listening to microphone...' : 'Input Level'}</span>
                    <span className="font-bold tabular-nums">{micLevel}%</span>
                  </div>
                  <div className="h-3 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-75 ${
                        micLevel > 75 ? 'bg-red-500' : micLevel > 40 ? 'bg-emerald-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${micLevel}%` }}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 8. LIVE & BROADCAST */}
          {activeSection === 'live' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                      <Radio size={19} className="text-red-500" />
                      Live Video & Broadcast
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Customize default quality, audience, filters, and viewer interaction when you go live.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('live')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow cursor-pointer shrink-0"
                  >
                    <Radio size={14} />
                    Open Live Studio
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Default Live Audience
                    </label>
                    <select
                      value={settings.liveDefaultAudience}
                      onChange={(e) =>
                        updateSetting(
                          'liveDefaultAudience',
                          e.target.value as UserSettings['liveDefaultAudience'],
                          'Default live audience saved.'
                        )
                      }
                      className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer"
                    >
                      <option value="public">🌍 Public (Everyone)</option>
                      <option value="friends">👥 Friends Only</option>
                      <option value="only_me">🔒 Only Me (Test)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Broadcast Video Quality
                    </label>
                    <select
                      value={settings.liveVideoQuality}
                      onChange={(e) =>
                        updateSetting(
                          'liveVideoQuality',
                          e.target.value as UserSettings['liveVideoQuality'],
                          `Live quality set to ${e.target.value}.`
                        )
                      }
                      className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer"
                    >
                      <option value="480p">480p Standard (Data Saver)</option>
                      <option value="720p">720p HD (Recommended)</option>
                      <option value="1080p">1080p Full HD</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Default Camera Filter
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {([
                      { id: 'none', label: 'Normal' },
                      { id: 'warm', label: 'Warm' },
                      { id: 'vivid', label: 'Vivid' },
                      { id: 'bw', label: 'B&W' },
                      { id: 'vintage', label: 'Vintage' },
                    ] as { id: LiveCameraFilter; label: string }[]).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateSetting('liveDefaultFilter', f.id, `Default filter set to ${f.label}.`)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                          settings.liveDefaultFilter === f.id
                            ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400'
                            : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 divide-y divide-gray-100 dark:divide-gray-800">
                <ToggleRow
                  title="Mirror Camera Preview"
                  description="Flip your front camera horizontally like a mirror when broadcasting."
                  checked={settings.liveMirrorCamera}
                  onChange={(v) => updateSetting('liveMirrorCamera', v)}
                />
                <ToggleRow
                  title="Start Live with Mic Muted"
                  description="Begin broadcasts muted until you manually turn on your microphone."
                  checked={settings.liveStartMuted}
                  onChange={(v) => updateSetting('liveStartMuted', v)}
                />
                <ToggleRow
                  title="Allow Live Chat Comments"
                  description="Let viewers send real-time comments during your live video."
                  checked={settings.liveAllowComments}
                  onChange={(v) => updateSetting('liveAllowComments', v)}
                />
                <ToggleRow
                  title="Allow Floating Reactions"
                  description="Show rising Heart, Like, Funny, Wow, Sad, and Angry reactions on screen."
                  checked={settings.liveAllowReactions}
                  onChange={(v) => updateSetting('liveAllowReactions', v)}
                />
                <ToggleRow
                  title="Auto-Save Recap Post After Live"
                  description="Automatically share a recap post to your News Feed when a broadcast ends."
                  checked={settings.liveAutoSavePost}
                  onChange={(v) => updateSetting('liveAutoSavePost', v)}
                />
                <ToggleRow
                  title="Show LIVE Banner on News Feed"
                  description="Display a red Live Now banner at the top of your feed when someone goes live."
                  checked={settings.liveShowBadgeOnFeed}
                  onChange={(v) => updateSetting('liveShowBadgeOnFeed', v)}
                />
                <ToggleRow
                  title="Notify Friends When I Go Live"
                  description="Send an alert to friends whenever you start a new Live Video."
                  checked={settings.liveNotifyFriends}
                  onChange={(v) => updateSetting('liveNotifyFriends', v)}
                />
              </div>
            </>
          )}

          {/* 9. ACTIVITY LOG */}
          {activeSection === 'activity' && (
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
              <div>
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Your Activity Log</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Review your recent posts, comments, reactions, and messages.</p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'all', label: `All (${myPosts.length + myComments.length + myReactions.length + myMessages.length})` },
                  { id: 'posts', label: `Posts (${myPosts.length})` },
                  { id: 'comments', label: `Comments (${myComments.length})` },
                  { id: 'reactions', label: `Reactions (${myReactions.length})` },
                  { id: 'messages', label: `Messages (${myMessages.length})` },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivityFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      activityFilter === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {(activityFilter === 'all' || activityFilter === 'posts') &&
                  myPosts.map((p) => (
                    <div key={p.id} className="flex items-start justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-blue-600 dark:text-blue-400">Published a post</p>
                        <p className="text-sm text-gray-800 dark:text-gray-200 truncate">{p.content || '(Photo post)'}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{new Date(p.createdAt).toLocaleString()}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          deletePost(p.id);
                          showToast('Post deleted.');
                        }}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                        title="Delete post"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}

                {(activityFilter === 'all' || activityFilter === 'reactions') &&
                  myReactions.map(({ post, option }) => (
                    <div key={`r_${post.id}`} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                      <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                        Reacted {option.emoji} {option.label}
                      </p>
                      <p className="text-sm text-gray-800 dark:text-gray-200 truncate">
                        on {post.author.name}'s post: "{post.content || 'Photo'}"
                      </p>
                    </div>
                  ))}

                {(activityFilter === 'all' || activityFilter === 'comments') &&
                  myComments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                      <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Commented on a post</p>
                      <p className="text-sm text-gray-800 dark:text-gray-200 truncate">"{c.content}"</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{new Date(c.createdAt).toLocaleString()}</p>
                    </div>
                  ))}

                {(activityFilter === 'all' || activityFilter === 'messages') &&
                  myMessages.slice(-15).reverse().map((m) => (
                    <div key={m.id} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                      <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Sent a message</p>
                      <p className="text-sm text-gray-800 dark:text-gray-200 truncate">
                        {m.text || (m.audio ? (m.audio.type === 'music' ? `🎵 ${m.audio.name}` : '🎤 Voice message') : 'Sent a photo')}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{new Date(m.createdAt).toLocaleString()}</p>
                    </div>
                  ))}

                {myPosts.length + myComments.length + myReactions.length + myMessages.length === 0 && (
                  <p className="text-center text-sm text-gray-400 py-8">No activity recorded yet.</p>
                )}
              </div>
            </div>
          )}

          {/* 9. HELP & SHORTCUTS */}
          {activeSection === 'help' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                  <Keyboard size={18} className="text-blue-600" />
                  Keyboard Shortcuts
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    { keys: 'Enter', desc: 'Send message in Messenger' },
                    { keys: 'Ctrl + V', desc: 'Paste photo/screenshot in chat or post' },
                    { keys: 'Esc', desc: 'Close open modals & previews' },
                    { keys: 'Hold / Hover Like', desc: 'Open 6-emoji reaction picker' },
                  ].map((s) => (
                    <div key={s.keys} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                      <span className="text-gray-600 dark:text-gray-300">{s.desc}</span>
                      <kbd className="px-2 py-1 rounded-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 font-bold text-[11px] text-gray-800 dark:text-gray-200 shrink-0">
                        {s.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-3">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Frequently Asked Questions</h3>
                <div className="space-y-2">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={item.q} className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-3 p-3.5 text-left text-sm font-bold text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800/60 cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown size={16} className={`transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isOpen && (
                          <p className="px-3.5 pb-3.5 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSubmitFeedback} className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-4">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white">Send Feedback or Report a Bug</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Tell us what features or fixes you want next.</p>
                </div>
                <select value={feedbackCategory} onChange={(e) => setFeedbackCategory(e.target.value as 'bug' | 'feature' | 'general')} className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none cursor-pointer">
                  <option value="feature">Feature Suggestion</option>
                  <option value="bug">Bug Report</option>
                  <option value="general">General Feedback</option>
                </select>
                <textarea rows={3} value={feedbackText} onChange={(e) => setFeedbackText(e.target.value)} placeholder="Describe your suggestion or issue..." className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-gray-900 dark:text-white outline-none resize-none focus:ring-2 focus:ring-blue-500/40" />
                <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer">
                  <Send size={15} />
                  Submit Feedback
                </button>
              </form>
            </>
          )}

          {/* 10. DATA & STORAGE */}
          {activeSection === 'data' && (
            <>
              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-5">
                <div>
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                    <Sparkles size={18} className="text-blue-600" />
                    Your Account Summary
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Snapshot of your activity and local app storage.</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                    <p className="text-xl font-extrabold text-blue-600 dark:text-blue-400">{myPosts.length}</p>
                    <p className="text-[11px] font-semibold text-gray-600 dark:text-gray-400">Your Posts</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40">
                    <p className="text-xl font-extrabold text-violet-600 dark:text-violet-400">{myMessages.length}</p>
                    <p className="text-[11px] font-semibold text-gray-600 dark:text-gray-400">Sent Messages</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
                    <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400">{savedCount}</p>
                    <p className="text-[11px] font-semibold text-gray-600 dark:text-gray-400">Saved Posts</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
                    <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">{storageInfo}</p>
                    <p className="text-[11px] font-semibold text-gray-600 dark:text-gray-400">App Storage</p>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-6 space-y-3">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">Data Actions</h3>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Download Your Data</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Export your profile, posts, comments, and settings as JSON.</p>
                  </div>
                  <button type="button" onClick={handleDownloadData} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0">
                    <Download size={14} />
                    Export JSON
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Clear Read Notifications</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Remove {readNotifCount} already-read notifications.</p>
                  </div>
                  <button type="button" onClick={() => { clearReadNotifications(); showToast('Read notifications cleared.'); }} disabled={readNotifCount === 0} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 disabled:opacity-40 text-xs font-bold cursor-pointer shrink-0">
                    <Trash2 size={14} />
                    Clear Read
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Reset Preferences</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Restore all notification, privacy, language, and theme settings to defaults.</p>
                  </div>
                  <button type="button" onClick={handleResetPreferences} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs font-bold cursor-pointer shrink-0">
                    <RotateCcw size={14} />
                    Reset Defaults
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-red-200 dark:border-red-900/50 p-6 space-y-4">
                <h3 className="font-bold text-base text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertTriangle size={18} />
                  Danger Zone
                </h3>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">Delete Account</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Permanently remove this account, its posts, comments, and settings.</p>
                  </div>
                  <button type="button" onClick={() => setShowDeleteConfirm(true)} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer shrink-0">
                    <Trash2 size={14} />
                    Delete Account
                  </button>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* Log Out Confirmation Modal */}
      {showLogoutConfirm && (
        <div onClick={() => setShowLogoutConfirm(false)} className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="animate-modal-pop w-full max-w-sm bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto"><LogOut size={22} /></div>
            <div className="text-center">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Log out of FRIENDS CHAT?</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">You can sign back in anytime as {currentUser.name}.</p>
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => setShowLogoutConfirm(false)} className="flex-1 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-800 dark:text-gray-200 text-sm font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={() => { setShowLogoutConfirm(false); logout(); }} className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold cursor-pointer">Log Out</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {showDeleteConfirm && (
        <div onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="animate-modal-pop w-full max-w-sm bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-red-200 dark:border-red-900 p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/50 text-red-600 flex items-center justify-center mx-auto"><AlertTriangle size={22} /></div>
            <div className="text-center">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Delete {currentUser.name}?</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                This permanently removes your account, posts, and settings. Type <b>DELETE</b> below to confirm.
              </p>
            </div>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE"
              className="w-full bg-gray-100 dark:bg-gray-800 px-3.5 py-2.5 rounded-xl text-sm text-center font-bold text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-red-500/40"
            />
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }} className="flex-1 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm font-semibold cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={handleConfirmDeleteAccount}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-gray-300 dark:disabled:bg-gray-800 disabled:text-gray-500 text-white text-sm font-bold cursor-pointer disabled:cursor-not-allowed"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
