import { ReactionType } from '../types';
import { LiveCameraFilter } from './settingsStore';

export interface LiveComment {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  text: string;
  createdAt: string;
}

export interface LiveReactionEvent {
  id: string;
  type: ReactionType;
  userId: string;
  createdAt: number;
}

export interface LiveStreamSession {
  id: string;
  hostId: string;
  hostName: string;
  hostUsername: string;
  hostAvatar: string;
  title: string;
  description: string;
  audience: 'public' | 'friends' | 'only_me';
  filter: LiveCameraFilter;
  sourceType: 'camera' | 'screen' | 'audio';
  status: 'live' | 'ended';
  startedAt: string;
  endedAt?: string;
  durationSec?: number;
  viewerCount: number;
  views?: number; // Total views accumulated during live + ended replays
  recordingUrl?: string; // idb:// blob key for saved replay
  recordingMime?: string; // video/webm or audio/webm
  thumbnailUrl?: string; // snapshot JPEG data URL captured during broadcast
  comments: LiveComment[];
  recentReactions: LiveReactionEvent[];
}

const LIVE_STORAGE_KEY = 'fc_live_streams';

function emitLiveChanged() {
  window.dispatchEvent(new CustomEvent('fc:live-changed'));
}

function pushLiveStreamsCloud(streams: LiveStreamSession[]): void {
  try {
    void fetch('/api/cloud/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liveStreams: streams.slice(0, 50) }),
    }).catch(() => {});
  } catch {
    // Ignore network sync error
  }
}

export function getLiveStreams(): LiveStreamSession[] {
  try {
    const raw = localStorage.getItem(LIVE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LiveStreamSession[]) : [];
  } catch {
    return [];
  }
}

export function applyCloudLiveStreams(streams: LiveStreamSession[]): void {
  try {
    localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(streams.slice(0, 50)));
    emitLiveChanged();
  } catch (err) {
    console.error('Failed to apply cloud live streams', err);
  }
}

export function saveLiveStreams(streams: LiveStreamSession[]): void {
  try {
    const sliced = streams.slice(0, 50);
    localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(sliced));
    emitLiveChanged();
    pushLiveStreamsCloud(sliced);
  } catch (err) {
    console.error('Failed to save live streams', err);
  }
}

export function getActiveLiveStreams(): LiveStreamSession[] {
  return getLiveStreams().filter((s) => s.status === 'live');
}

export function createLiveStream(
  session: Omit<LiveStreamSession, 'comments' | 'recentReactions' | 'status' | 'viewerCount' | 'views'>
): LiveStreamSession {
  const created: LiveStreamSession = {
    ...session,
    status: 'live',
    viewerCount: 1,
    views: 1,
    comments: [],
    recentReactions: [],
  };
  const streams = getLiveStreams();
  // End any previous active stream from the same host
  const updated = streams.map((s) =>
    s.hostId === session.hostId && s.status === 'live'
      ? { ...s, status: 'ended' as const, endedAt: new Date().toISOString() }
      : s
  );
  saveLiveStreams([created, ...updated]);
  return created;
}

export function endLiveStream(
  streamId: string,
  durationSec: number,
  recordingUrl?: string,
  recordingMime?: string,
  thumbnailUrl?: string
): LiveStreamSession | null {
  const streams = getLiveStreams();
  let ended: LiveStreamSession | null = null;
  const updated = streams.map((s) => {
    if (s.id === streamId) {
      ended = {
        ...s,
        status: 'ended',
        endedAt: new Date().toISOString(),
        durationSec,
        views: Math.max(s.views || 0, s.viewerCount || 1),
        recordingUrl: recordingUrl || s.recordingUrl,
        recordingMime: recordingMime || s.recordingMime,
        thumbnailUrl: thumbnailUrl || s.thumbnailUrl,
      };
      return ended;
    }
    return s;
  });
  saveLiveStreams(updated);
  return ended;
}

export function incrementLiveViews(streamId: string): void {
  const streams = getLiveStreams();
  let changed = false;
  const updated = streams.map((s) => {
    if (s.id !== streamId) return s;
    changed = true;
    const currentViews = Math.max(s.views || 0, s.viewerCount || 0);
    return {
      ...s,
      views: currentViews + 1,
      viewerCount: s.status === 'live' ? (s.viewerCount || 0) + 1 : s.viewerCount || 0,
    };
  });
  if (changed) saveLiveStreams(updated);
}

export function deleteLiveStream(streamId: string): void {
  const streams = getLiveStreams();
  saveLiveStreams(streams.filter((s) => s.id !== streamId));
}

export function syncLiveStreamsUserMeta(
  userId: string,
  name: string,
  username: string,
  avatar: string
): void {
  const streams = getLiveStreams();
  let changed = false;
  const updated = streams.map((s) => {
    let next = s;
    if (
      s.hostId === userId &&
      (s.hostName !== name || s.hostUsername !== username || s.hostAvatar !== avatar)
    ) {
      changed = true;
      next = { ...next, hostName: name, hostUsername: username, hostAvatar: avatar };
    }
    if (
      next.comments?.some(
        (c) => c.userId === userId && (c.userName !== name || c.userAvatar !== avatar)
      )
    ) {
      changed = true;
      next = {
        ...next,
        comments: next.comments.map((c) =>
          c.userId === userId ? { ...c, userName: name, userAvatar: avatar } : c
        ),
      };
    }
    return next;
  });
  if (changed) saveLiveStreams(updated);
}

export function addLiveComment(streamId: string, comment: LiveComment): void {
  const streams = getLiveStreams();
  const updated = streams.map((s) =>
    s.id === streamId
      ? { ...s, comments: [...s.comments.slice(-100), comment] }
      : s
  );
  saveLiveStreams(updated);
}

export function addLiveReaction(streamId: string, reaction: LiveReactionEvent): void {
  const streams = getLiveStreams();
  const updated = streams.map((s) =>
    s.id === streamId
      ? { ...s, recentReactions: [...s.recentReactions.slice(-25), reaction] }
      : s
  );
  saveLiveStreams(updated);
}

export function getFilterCss(filter: LiveCameraFilter): string {
  switch (filter) {
    case 'warm':
      return 'sepia(0.28) saturate(1.25) brightness(1.04)';
    case 'vivid':
      return 'contrast(1.12) saturate(1.45)';
    case 'bw':
      return 'grayscale(1) contrast(1.1)';
    case 'vintage':
      return 'sepia(0.5) contrast(0.95) brightness(0.96)';
    default:
      return 'none';
  }
}

export function formatLiveDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatViewsCount(count?: number): string {
  const n = Math.max(0, count || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${n} ${n === 1 ? 'view' : 'views'}`;
}
