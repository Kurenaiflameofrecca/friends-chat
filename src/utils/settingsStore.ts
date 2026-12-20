export type NotificationSoundStyle = 'chime' | 'pop' | 'bell' | 'soft';
export type AccentColor = 'blue' | 'indigo' | 'violet' | 'rose' | 'emerald';
export type LiveCameraFilter = 'none' | 'warm' | 'vivid' | 'bw' | 'vintage';

export interface UserSettings {
  // Security
  twoFactorEnabled: boolean;
  loginAlerts: boolean;
  // Notifications
  messagePopups: boolean;
  messageSound: boolean;
  soundStyle: NotificationSoundStyle;
  soundVolume: number; // 0-100
  notifyReactions: boolean;
  notifyComments: boolean;
  notifyFriendRequests: boolean;
  notifyGroups: boolean;
  notifyEvents: boolean;
  doNotDisturb: boolean;
  // Privacy
  defaultPostPrivacy: 'public' | 'friends' | 'only_me';
  whoCanSendRequests: 'everyone' | 'friends_of_friends';
  whoCanMessage: 'everyone' | 'friends';
  friendsListVisibility: 'public' | 'friends' | 'only_me';
  showOnlineStatus: boolean;
  readReceipts: boolean;
  allowProfileSearch: boolean;
  blockedUserIds: string[];
  // Appearance & Chat
  fontSize: 'small' | 'normal' | 'large';
  accentColor: AccentColor;
  highContrast: boolean;
  enterToSend: boolean;
  autoPlayAudio: boolean;
  reducedMotion: boolean;
  // Language & Region
  language: 'en' | 'fil' | 'taglish' | 'es' | 'ja';
  timezone: string;
  dateFormat: 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
  timeFormat: '12h' | '24h';
  currency: 'PHP' | 'USD' | 'EUR';
  // Media & Voice
  uploadQuality: 'standard' | 'high' | 'original';
  autoPlayVideos: boolean;
  // Live Video & Broadcast
  liveDefaultAudience: 'public' | 'friends' | 'only_me';
  liveVideoQuality: '480p' | '720p' | '1080p';
  liveMirrorCamera: boolean;
  liveStartMuted: boolean;
  liveAllowComments: boolean;
  liveAllowReactions: boolean;
  liveAutoSavePost: boolean;
  liveShowBadgeOnFeed: boolean;
  liveNotifyFriends: boolean;
  liveDefaultFilter: LiveCameraFilter;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  twoFactorEnabled: false,
  loginAlerts: true,
  messagePopups: true,
  messageSound: true,
  soundStyle: 'chime',
  soundVolume: 75,
  notifyReactions: true,
  notifyComments: true,
  notifyFriendRequests: true,
  notifyGroups: true,
  notifyEvents: true,
  doNotDisturb: false,
  defaultPostPrivacy: 'public',
  whoCanSendRequests: 'everyone',
  whoCanMessage: 'everyone',
  friendsListVisibility: 'friends',
  showOnlineStatus: true,
  readReceipts: true,
  allowProfileSearch: true,
  blockedUserIds: [],
  fontSize: 'normal',
  accentColor: 'blue',
  highContrast: false,
  enterToSend: true,
  autoPlayAudio: false,
  reducedMotion: false,
  language: 'en',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila',
  dateFormat: 'MM/DD/YYYY',
  timeFormat: '12h',
  currency: 'PHP',
  uploadQuality: 'high',
  autoPlayVideos: true,
  liveDefaultAudience: 'public',
  liveVideoQuality: '720p',
  liveMirrorCamera: true,
  liveStartMuted: false,
  liveAllowComments: true,
  liveAllowReactions: true,
  liveAutoSavePost: true,
  liveShowBadgeOnFeed: true,
  liveNotifyFriends: true,
  liveDefaultFilter: 'none',
};

const SETTINGS_KEY_PREFIX = 'fc_settings_';
const PASSWORDS_KEY = 'fc_passwords';

export function getUserSettings(userId: string): UserSettings {
  try {
    const raw = localStorage.getItem(`${SETTINGS_KEY_PREFIX}${userId}`);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return { ...DEFAULT_USER_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveUserSettings(userId: string, settings: UserSettings): void {
  try {
    localStorage.setItem(`${SETTINGS_KEY_PREFIX}${userId}`, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('fc:settings-changed', { detail: { userId, settings } }));
  } catch (err) {
    console.error('Failed to save settings', err);
  }
}

export function applyVisualPreferences(settings: UserSettings): void {
  const root = document.documentElement;
  if (settings.fontSize === 'small') {
    root.style.fontSize = '14px';
  } else if (settings.fontSize === 'large') {
    root.style.fontSize = '18px';
  } else {
    root.style.fontSize = '16px';
  }

  root.classList.toggle('reduce-motion', Boolean(settings.reducedMotion));
  root.classList.toggle('high-contrast', Boolean(settings.highContrast));
  root.dataset.accent = settings.accentColor || 'blue';
}

export function getUserPassword(userId: string): string {
  try {
    const map = JSON.parse(localStorage.getItem(PASSWORDS_KEY) || '{}') as Record<string, string>;
    return map[userId] || '';
  } catch {
    return '';
  }
}

export function setUserPassword(userId: string, newPassword: string): void {
  try {
    const map = JSON.parse(localStorage.getItem(PASSWORDS_KEY) || '{}') as Record<string, string>;
    map[userId] = newPassword;
    localStorage.setItem(PASSWORDS_KEY, JSON.stringify(map));
  } catch (err) {
    console.error('Failed to save password', err);
  }
}

export function removeUserPassword(userId: string): void {
  try {
    const map = JSON.parse(localStorage.getItem(PASSWORDS_KEY) || '{}') as Record<string, string>;
    if (userId in map) {
      delete map[userId];
      localStorage.setItem(PASSWORDS_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatSampleDate(date: Date, format: UserSettings['dateFormat']): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  if (format === 'DD/MM/YYYY') return `${dd}/${mm}/${yyyy}`;
  if (format === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
  return `${mm}/${dd}/${yyyy}`;
}

const HIDDEN_DEVICE_ACCOUNTS_KEY = 'fc_hidden_device_accounts';
const DEVICE_ACCOUNTS_KEY = 'fc_device_account_ids';

export function getDeviceAccountIds(): string[] {
  try {
    const raw = localStorage.getItem(DEVICE_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    // Migrate existing browser passwords once so a user's previously used accounts on THIS browser stay remembered
    const passMap = JSON.parse(localStorage.getItem(PASSWORDS_KEY) || '{}') as Record<string, string>;
    const migrated = Object.keys(passMap).filter((id) => Boolean(passMap[id]));
    if (migrated.length > 0) {
      localStorage.setItem(DEVICE_ACCOUNTS_KEY, JSON.stringify(migrated));
    }
    return migrated;
  } catch {
    return [];
  }
}

export function rememberDeviceAccount(userId: string): string[] {
  if (!userId) return getDeviceAccountIds();
  const next = Array.from(new Set([...getDeviceAccountIds(), userId]));
  try {
    localStorage.setItem(DEVICE_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function forgetDeviceAccount(userId: string): string[] {
  const next = getDeviceAccountIds().filter((id) => id !== userId);
  try {
    localStorage.setItem(DEVICE_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearDeviceAccounts(): string[] {
  try {
    localStorage.setItem(DEVICE_ACCOUNTS_KEY, JSON.stringify([]));
    localStorage.removeItem(HIDDEN_DEVICE_ACCOUNTS_KEY);
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function getHiddenDeviceAccountIds(): string[] {
  try {
    const raw = localStorage.getItem(HIDDEN_DEVICE_ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function hideDeviceAccount(userId: string): string[] {
  const next = Array.from(new Set([...getHiddenDeviceAccountIds(), userId]));
  try {
    localStorage.setItem(HIDDEN_DEVICE_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function unhideDeviceAccount(userId: string): string[] {
  const next = getHiddenDeviceAccountIds().filter((id) => id !== userId);
  try {
    localStorage.setItem(HIDDEN_DEVICE_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearHiddenDeviceAccounts(): string[] {
  try {
    localStorage.removeItem(HIDDEN_DEVICE_ACCOUNTS_KEY);
  } catch {
    // Ignore storage errors
  }
  return [];
}
