import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from '../services/firebase';
import { MessageAudio } from '../types';
import { saveMediaBlob } from './mediaStore';

const MAX_FIREBASE_AUDIO_BYTES = 100 * 1024 * 1024; // 100 MB cloud limit; local IndexedDB has no hard 3.5 MB cap

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.aac', '.webm', '.flac', '.opus', '.wma', '.aiff'];

export function isAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true;
  const lower = file.name.toLowerCase();
  return AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function validateAudioFile(file: File): string | null {
  if (!isAudioFile(file)) {
    return 'Please choose an audio or music file (MP3, WAV, M4A, OGG, AAC, or FLAC).';
  }
  if (file.size === 0) {
    return 'The selected audio file is empty.';
  }
  return null;
}

export function formatAudioDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function stripAudioExtension(name: string): string {
  return name.replace(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus|wma|aiff)$/i, '');
}

export function getBestRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function normalizeAudioMime(mime: string | undefined, fileName: string, kind: 'voice' | 'music'): string {
  const base = (mime || '').split(';')[0].trim().toLowerCase();
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.m4a')) return 'audio/mp4';
  if (lowerName.endsWith('.mp3')) return 'audio/mpeg';
  if (lowerName.endsWith('.wav')) return 'audio/wav';
  if (lowerName.endsWith('.ogg') || lowerName.endsWith('.oga')) return 'audio/ogg';
  if (lowerName.endsWith('.opus')) return 'audio/opus';
  if (lowerName.endsWith('.aac')) return 'audio/aac';
  if (lowerName.endsWith('.flac')) return 'audio/flac';
  if (base.startsWith('audio/')) return base;
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'video/mp4') return 'audio/mp4';
  return kind === 'voice' ? 'audio/webm' : 'audio/mpeg';
}

export function probeAudioDurationFromUrl(url: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    let settled = false;

    const finish = (val?: number) => {
      if (settled) return;
      settled = true;
      audio.src = '';
      resolve(val && Number.isFinite(val) ? val : undefined);
    };

    const timer = window.setTimeout(() => finish(undefined), 3000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(undefined);
    };
    audio.src = url;
  });
}

async function probeAudioDurationFromBlob(blob: Blob): Promise<number | undefined> {
  const tempUrl = URL.createObjectURL(blob);
  try {
    return await probeAudioDurationFromUrl(tempUrl);
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

export async function uploadAudioBlob(
  blob: Blob,
  fileName: string,
  kind: 'voice' | 'music',
  knownDuration?: number
): Promise<MessageAudio & { source: 'server' | 'firebase' | 'indexeddb' }> {
  if (blob.size === 0) {
    throw new Error('The selected audio file is empty.');
  }

  let url = '';
  let source: 'server' | 'firebase' | 'indexeddb' = 'indexeddb';
  const normalizedMime = normalizeAudioMime(blob.type, fileName, kind);
  const safeName =
    fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || (kind === 'voice' ? 'voice.webm' : 'track.mp3');
  const uniqueUploadName = `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeName}`;

  // 1. Primary path: upload to FRIENDS CHAT media server so every device (laptop <-> cellphone) can stream it with Range 206 support
  if (blob.size <= 190 * 1024 * 1024) {
    try {
      const res = await fetch(
        `/api/media/upload?name=${encodeURIComponent(uniqueUploadName)}&mime=${encodeURIComponent(normalizedMime)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': normalizedMime },
          body: blob,
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; url?: string };
        if (data?.ok && data.url) {
          url = data.url;
          source = 'server';
        }
      }
    } catch (err) {
      console.warn('Server audio upload failed, trying fallback.', err);
    }
  }

  // 2. Fallback: Firebase Storage (only when signed into Firebase Auth)
  const currentFirebaseUser = auth.currentUser;
  if (!url && currentFirebaseUser && blob.size <= MAX_FIREBASE_AUDIO_BYTES) {
    try {
      const storageRef = ref(
        storage,
        `messages/${currentFirebaseUser.uid}/audio_${Date.now()}_${safeName}`
      );
      await uploadBytes(storageRef, blob, {
        contentType: normalizedMime,
      });
      url = await getDownloadURL(storageRef);
      source = 'firebase';
    } catch (err) {
      console.warn('Firebase Storage audio upload unavailable, storing in IndexedDB.', err);
    }
  }

  // 3. Offline fallback: local IndexedDB
  if (!url) {
    url = await saveMediaBlob(blob, `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    source = 'indexeddb';
  }

  const duration = knownDuration ?? (await probeAudioDurationFromBlob(blob));

  return {
    url,
    type: kind,
    name: fileName,
    duration,
    size: blob.size,
    source,
  };
}
