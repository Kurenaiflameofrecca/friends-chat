import { useEffect, useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from '../services/firebase';
import { Post, PostMediaItem, SharedPostSnapshot } from '../types';
import { saveMediaBlob, getMediaObjectUrl, isIdbUrl } from './mediaStore';
import { uploadImageFile } from './imageUpload';

const MAX_FIREBASE_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB cloud threshold; IndexedDB has no hard cap
const STANDARD_IMAGE_LIMIT_BYTES = 10 * 1024 * 1024; // 10 MB for non-founder image uploads

const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.ogv', '.mkv', '.avi', '.3gp'];
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg', '.avif', '.heic', '.heif'];

export function detectPostMediaType(file: File): 'image' | 'video' | null {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  const lower = file.name.toLowerCase();
  if (VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext))) return 'video';
  if (IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext))) return 'image';
  return null;
}

export function formatMediaSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Saves a photo or video file for a post.
 * When `unlimited` is true (Founder), there is NO file size cap and NO count cap:
 * files are saved cleanly in IndexedDB (`idb://`) so localStorage never hits its 5 MB quota,
 * and videos/large photos play back instantly with zero compression loss.
 */
export async function savePostMediaFile(
  file: File,
  options?: { unlimited?: boolean }
): Promise<PostMediaItem> {
  const mediaType = detectPostMediaType(file);
  if (!mediaType) {
    throw new Error(`Unsupported file "${file.name}". Choose a photo or video file.`);
  }

  const unlimited = Boolean(options?.unlimited);

  if (!unlimited && mediaType === 'image' && file.size > STANDARD_IMAGE_LIMIT_BYTES) {
    throw new Error('Image is too large. Maximum size is 10 MB.');
  }

  const id = `pm_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  // For videos or unlimited Founder uploads, store directly in IndexedDB
  // (with optional Firebase Storage upload when authenticated and <= 100 MB).
  if (mediaType === 'video' || unlimited) {
    const currentFirebaseUser = auth.currentUser;
    if (currentFirebaseUser && file.size <= MAX_FIREBASE_MEDIA_BYTES) {
      try {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || (mediaType === 'video' ? 'video.mp4' : 'photo.jpg');
        const storageRef = ref(
          storage,
          `posts/${currentFirebaseUser.uid}/${Date.now()}_${safeName}`
        );
        await uploadBytes(storageRef, file, {
          contentType: file.type || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'),
        });
        const downloadUrl = await getDownloadURL(storageRef);
        return {
          id,
          url: downloadUrl,
          type: mediaType,
          name: file.name,
          size: file.size,
        };
      } catch (err) {
        console.warn('Cloud media upload unavailable, saving to local IndexedDB store.', err);
      }
    }

    const idbUrl = await saveMediaBlob(file, id);
    return {
      id,
      url: idbUrl,
      type: mediaType,
      name: file.name,
      size: file.size,
    };
  }

  // Standard single/small image path: save to Firebase Storage or IndexedDB (avoid bloating localStorage)
  try {
    const result = await uploadImageFile(file, 'posts', { maxDimension: 1280 });
    if (result.source === 'firebase') {
      return {
        id,
        url: result.url,
        type: 'image',
        name: file.name,
        size: file.size,
      };
    }
  } catch {
    // Fall through to IndexedDB blob storage
  }

  const idbUrl = await saveMediaBlob(file, id);
  return {
    id,
    url: idbUrl,
    type: 'image',
    name: file.name,
    size: file.size,
  };
}

/**
 * Normalizes a post's legacy `image`/`videoUrl` fields and the new `media` array
 * into a single ordered list of `PostMediaItem` entries.
 * Excludes live recap posts which use `LivePostEmbed`.
 */
export function getPostMediaItems(
  post: Pick<Post | SharedPostSnapshot, 'media' | 'image' | 'videoUrl' | 'liveStreamId'>
): PostMediaItem[] {
  if (post.liveStreamId) return [];

  if (post.media && post.media.length > 0) {
    return post.media.filter((item) => Boolean(item && item.url));
  }

  const items: PostMediaItem[] = [];
  if (post.image) {
    items.push({ id: 'legacy_img', url: post.image, type: 'image' });
  }
  if (post.videoUrl) {
    items.push({ id: 'legacy_vid', url: post.videoUrl, type: 'video' });
  }
  return items;
}

export function postHasMedia(
  post: Pick<Post, 'media' | 'image' | 'videoUrl' | 'liveStreamId' | 'sharedPost'>
): boolean {
  if (post.liveStreamId) return true;
  if (post.media && post.media.length > 0) return true;
  if (post.image || post.videoUrl) return true;
  if (post.sharedPost) {
    return Boolean(
      post.sharedPost.image ||
        post.sharedPost.videoUrl ||
        post.sharedPost.liveStreamId ||
        (post.sharedPost.media && post.sharedPost.media.length > 0)
    );
  }
  return false;
}

/**
 * Resolves `idb://` URLs asynchronously to object URLs while passing regular URLs through immediately.
 */
export function useResolvedMediaUrl(url?: string): string {
  const [resolved, setResolved] = useState<string>(() =>
    url && !isIdbUrl(url) ? url : ''
  );

  useEffect(() => {
    let active = true;
    if (!url) {
      setResolved('');
      return;
    }
    if (!isIdbUrl(url)) {
      setResolved(url);
      return;
    }
    getMediaObjectUrl(url)
      .then((nextUrl) => {
        if (active) setResolved(nextUrl);
      })
      .catch(() => {
        if (active) setResolved('');
      });
    return () => {
      active = false;
    };
  }, [url]);

  return resolved;
}
