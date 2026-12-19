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
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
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
): Promise<MessageAudio & { source: 'firebase' | 'indexeddb' }> {
  if (blob.size === 0) {
    throw new Error('The selected audio file is empty.');
  }

  let url = '';
  let source: 'firebase' | 'indexeddb' = 'indexeddb';

  const currentFirebaseUser = auth.currentUser;
  if (currentFirebaseUser && blob.size <= MAX_FIREBASE_AUDIO_BYTES) {
    try {
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || (kind === 'voice' ? 'voice.webm' : 'track.mp3');
      const storageRef = ref(
        storage,
        `messages/${currentFirebaseUser.uid}/audio_${Date.now()}_${safeName}`
      );
      await uploadBytes(storageRef, blob, {
        contentType: blob.type || (kind === 'voice' ? 'audio/webm' : 'audio/mpeg'),
      });
      url = await getDownloadURL(storageRef);
      source = 'firebase';
    } catch (err) {
      console.warn('Firebase Storage audio upload unavailable, storing in IndexedDB.', err);
    }
  }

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
