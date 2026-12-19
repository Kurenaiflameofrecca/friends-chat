export interface PostBgTheme {
  id: string;
  label: string;
  className: string;
  previewClassName: string;
  textClassName: string;
}

export const POST_BG_THEMES: PostBgTheme[] = [
  {
    id: 'none',
    label: 'Classic',
    className: '',
    previewClassName: 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700',
    textClassName: 'text-slate-900 dark:text-slate-100',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    className: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500',
    previewClassName: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500',
    textClassName: 'text-white',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    className: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400',
    previewClassName: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400',
    textClassName: 'text-white',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    className: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600',
    previewClassName: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600',
    textClassName: 'text-white',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    className: 'bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950',
    previewClassName: 'bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950',
    textClassName: 'text-white',
  },
  {
    id: 'berry',
    label: 'Berry',
    className: 'bg-gradient-to-br from-fuchsia-600 via-rose-600 to-pink-500',
    previewClassName: 'bg-gradient-to-br from-fuchsia-600 via-rose-600 to-pink-500',
    textClassName: 'text-white',
  },
];

export const POST_FEELINGS = [
  '😊 Happy',
  '🥳 Celebrating',
  '☕ Chilling',
  '🚀 Motivated',
  '🎵 Listening to Music',
  '🎮 Gaming',
  '🍔 Eating',
  '✈️ Traveling',
] as const;

export function getPostBgTheme(id?: string): PostBgTheme | undefined {
  if (!id || id === 'none') return undefined;
  return POST_BG_THEMES.find((t) => t.id === id);
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  if (Number.isNaN(diffMs)) return '';
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
