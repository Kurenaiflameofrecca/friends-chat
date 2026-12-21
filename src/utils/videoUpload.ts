import { MessageVideo } from '../types';

const MAX_CHAT_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB safe limit below 200 MB server cap
const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.webm', '.m4v', '.mkv', '.3gp', '.avi'];

export function isVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) return true;
  const lower = file.name.toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function validateVideoFile(file: File): string | null {
  if (!isVideoFile(file)) {
    return 'Please choose a video file (MP4, MOV, WebM, M4V, MKV, or 3GP).';
  }
  if (file.size === 0) {
    return 'The selected video file is empty.';
  }
  if (file.size > MAX_CHAT_VIDEO_BYTES) {
    return 'Video is too large. Please choose a video under 150 MB.';
  }
  return null;
}

function normalizeVideoMime(mime: string | undefined, fileName: string): string {
  const base = (mime || '').split(';')[0].trim().toLowerCase();
  if (base.startsWith('video/')) return base;
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mkv')) return 'video/x-matroska';
  if (lower.endsWith('.3gp')) return 'video/3gpp';
  if (lower.endsWith('.avi')) return 'video/x-msvideo';
  return 'video/mp4';
}

function probeVideoMetadataFromFile(file: File): Promise<{ duration?: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const tempUrl = URL.createObjectURL(file);
    let settled = false;

    const finish = (meta: { duration?: number; width?: number; height?: number }) => {
      if (settled) return;
      settled = true;
      video.src = '';
      URL.revokeObjectURL(tempUrl);
      resolve(meta);
    };

    const timer = window.setTimeout(() => finish({}), 3500);
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish({
        duration: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined,
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
      });
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      finish({});
    };
    video.src = tempUrl;
  });
}

export async function uploadVideoFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<MessageVideo> {
  const validationErr = validateVideoFile(file);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const normalizedMime = normalizeVideoMime(file.type, file.name);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'video.mp4';
  const uniqueName = `chatvid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeName}`;
  const uploadUrl = `/api/media/upload?name=${encodeURIComponent(uniqueName)}&mime=${encodeURIComponent(normalizedMime)}`;

  const serverResponse = await new Promise<{ url: string; mime: string; size: number }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', normalizedMime);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as { ok?: boolean; url?: string; mime?: string; size?: number; error?: string };
          if (data?.ok && data.url) {
            onProgress?.(100);
            resolve({
              url: data.url,
              mime: data.mime || normalizedMime,
              size: data.size || file.size,
            });
            return;
          }
          reject(new Error(data?.error || 'Server failed to save the video.'));
        } catch {
          reject(new Error('Invalid server response while uploading video.'));
        }
      } else {
        reject(new Error('Failed to upload video. Please try again.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading video. Please check your connection.'));
    };

    xhr.send(file);
  });

  const meta = await probeVideoMetadataFromFile(file);

  return {
    url: serverResponse.url,
    name: file.name,
    mime: serverResponse.mime,
    size: serverResponse.size,
    duration: meta.duration,
    width: meta.width,
    height: meta.height,
  };
}
