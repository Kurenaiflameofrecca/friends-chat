import { useEffect, useState } from 'react';
import { ReactionType, User } from '../types';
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
const DELETED_LIVE_STORAGE_KEY = 'fc_deleted_live_ids';
let lastLocalLiveMutationAt = 0;

function loadDeletedLiveIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_LIVE_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === 'string' && x.length > 0))
      : new Set();
  } catch {
    return new Set();
  }
}

const deletedLiveIds = loadDeletedLiveIds();

function persistDeletedLiveIds(): void {
  try {
    const trimmed = Array.from(deletedLiveIds).slice(-300);
    localStorage.setItem(DELETED_LIVE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
}

export function isLiveStreamDeleted(streamId: string): boolean {
  return deletedLiveIds.has(streamId);
}

export function markDeletedLiveIds(ids: string[]): void {
  let changed = false;
  for (const id of ids) {
    if (typeof id === 'string' && id.trim() && !deletedLiveIds.has(id)) {
      deletedLiveIds.add(id);
      changed = true;
    }
  }
  if (changed) persistDeletedLiveIds();
}

function emitLiveChanged() {
  window.dispatchEvent(new CustomEvent('fc:live-changed'));
}

function pushLiveStreamsCloud(streams: LiveStreamSession[]): void {
  try {
    const filtered = streams.filter((s) => s && s.id && !deletedLiveIds.has(s.id)).slice(0, 50);
    void fetch('/api/cloud/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        liveStreams: filtered,
        deletedItemIds: Array.from(deletedLiveIds).slice(-200),
      }),
    }).catch(() => {});
  } catch {
    // Ignore network sync error
  }
}

export function canManageLiveStream(stream: LiveStreamSession, user: User): boolean {
  return stream.hostId === user.id || Boolean(user.isFounder) || Boolean(user.isAdmin);
}

export function canViewLiveStream(stream: LiveStreamSession, viewer: User): boolean {
  if (stream.hostId === viewer.id || viewer.isFounder || viewer.isAdmin) return true;
  if (stream.audience === 'only_me') return false;
  if (stream.audience === 'friends') {
    return (
      viewer.friends.includes(stream.hostId) ||
      (viewer.following || []).includes(stream.hostId) ||
      (viewer.followers || []).includes(stream.hostId)
    );
  }
  return true;
}

export function getLiveStreams(): LiveStreamSession[] {
  try {
    const raw = localStorage.getItem(LIVE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as LiveStreamSession[]) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && s.id && !deletedLiveIds.has(s.id))
      .map((s) => ({
        ...s,
        comments: Array.isArray(s.comments) ? s.comments : [],
        recentReactions: Array.isArray(s.recentReactions) ? s.recentReactions : [],
      }));
  } catch {
    return [];
  }
}

export function applyCloudLiveStreams(
  streams: LiveStreamSession[],
  serverDeletedIds?: string[]
): void {
  try {
    if (Array.isArray(serverDeletedIds) && serverDeletedIds.length > 0) {
      markDeletedLiveIds(serverDeletedIds);
    }

    const localStreams = getLiveStreams();
    const localById = new Map<string, LiveStreamSession>();
    for (const ls of localStreams) {
      if (ls?.id) localById.set(ls.id, ls);
    }

    const withinGraceWindow = Date.now() - lastLocalLiveMutationAt < 4500;
    const cloudFiltered = streams
      .filter((s) => s && s.id && !deletedLiveIds.has(s.id))
      .map((s) => {
        const local = localById.get(s.id);
        const safeComments = Array.isArray(s.comments) ? s.comments : [];
        const safeReactions = Array.isArray(s.recentReactions) ? s.recentReactions : [];
        if (!local) return { ...s, comments: safeComments, recentReactions: safeReactions };
        return {
          ...s,
          comments: safeComments,
          recentReactions: safeReactions,
          status: local.status === 'ended' || s.status === 'ended' ? ('ended' as const) : ('live' as const),
          endedAt: s.endedAt || local.endedAt,
          durationSec: Math.max(s.durationSec || 0, local.durationSec || 0) || undefined,
          recordingUrl: s.recordingUrl || local.recordingUrl,
          recordingMime: s.recordingMime || local.recordingMime,
          thumbnailUrl: s.thumbnailUrl || local.thumbnailUrl,
        };
      });

    let nextStreams = cloudFiltered;
    if (withinGraceWindow) {
      const mergedMap = new Map<string, LiveStreamSession>();
      for (const s of cloudFiltered) {
        mergedMap.set(s.id, s);
      }
      for (const ls of localStreams) {
        if (!deletedLiveIds.has(ls.id)) {
          const existing = mergedMap.get(ls.id);
          mergedMap.set(
            ls.id,
            existing
              ? {
                  ...existing,
                  ...ls,
                  comments: Array.isArray(ls.comments) ? ls.comments : existing.comments,
                  recentReactions: Array.isArray(ls.recentReactions) ? ls.recentReactions : existing.recentReactions,
                  recordingUrl: ls.recordingUrl || existing.recordingUrl,
                  recordingMime: ls.recordingMime || existing.recordingMime,
                  thumbnailUrl: ls.thumbnailUrl || existing.thumbnailUrl,
                }
              : ls
          );
        }
      }
      nextStreams = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      );
    }

    const sliced = nextStreams.filter((s) => !deletedLiveIds.has(s.id)).slice(0, 50);
    const rawLocal = localStorage.getItem(LIVE_STORAGE_KEY) || '[]';
    const nextJson = JSON.stringify(sliced);
    if (rawLocal !== nextJson) {
      localStorage.setItem(LIVE_STORAGE_KEY, nextJson);
      emitLiveChanged();
    }
  } catch (err) {
    console.error('Failed to apply cloud live streams', err);
  }
}

export function saveLiveStreams(streams: LiveStreamSession[]): void {
  try {
    lastLocalLiveMutationAt = Date.now();
    const sliced = streams.filter((s) => s && s.id && !deletedLiveIds.has(s.id)).slice(0, 50);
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

export function useLiveStreams(): LiveStreamSession[] {
  const [streams, setStreams] = useState<LiveStreamSession[]>(() => getLiveStreams());

  useEffect(() => {
    const sync = () => setStreams(getLiveStreams());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LIVE_STORAGE_KEY) sync();
    };
    window.addEventListener('fc:live-changed', sync);
    window.addEventListener('fc-cloud-updated', sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc:live-changed', sync);
      window.removeEventListener('fc-cloud-updated', sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return streams;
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
  deletedLiveIds.add(streamId);
  persistDeletedLiveIds();
  lastLocalLiveMutationAt = Date.now();
  const next = getLiveStreams().filter((s) => s.id !== streamId);
  try {
    localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(next.slice(0, 50)));
    emitLiveChanged();
    window.dispatchEvent(new CustomEvent('fc-cloud-updated'));
    void fetch('/api/cloud/delete-live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ streamId }),
    }).catch(() => {});
  } catch (err) {
    console.error('Failed to delete live stream', err);
  }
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
