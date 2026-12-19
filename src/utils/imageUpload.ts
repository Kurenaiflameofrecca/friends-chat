import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, storage } from '../services/firebase';

export type UploadFolder = 'users' | 'posts' | 'messages' | 'marketplace' | 'reels';

export interface UploadResult {
  url: string;
  source: 'firebase' | 'local';
  fileName: string;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageFile(file: File): string | null {
  if (!file.type.startsWith('image/')) {
    return 'Please choose an image file (JPG, PNG, GIF, or WebP).';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'Image is too large. Maximum size is 10 MB.';
  }
  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = src;
  });
}

/**
 * Resizes and compresses an image so it uploads quickly and fits comfortably
 * in Firebase Storage or local storage fallback.
 */
async function compressImage(
  file: File,
  maxDimension: number,
  quality: number
): Promise<{ blob: Blob; dataUrl: string }> {
  const originalDataUrl = await readFileAsDataUrl(file);

  // Preserve animated GIFs as-is when small enough
  if (file.type === 'image/gif' && file.size <= 1.5 * 1024 * 1024) {
    return { blob: file, dataUrl: originalDataUrl };
  }

  const img = await loadImage(originalDataUrl);
  let { width, height } = img;

  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { blob: file, dataUrl: originalDataUrl };
  }

  ctx.drawImage(img, 0, 0, width, height);
  const outputType = file.type === 'image/png' ? 'image/jpeg' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(outputType, quality);

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b || file), outputType, quality);
  });

  return { blob, dataUrl };
}

/**
 * Uploads a selected image file directly to Firebase Storage when a Firebase
 * Auth session is active; otherwise falls back cleanly to a compressed data URL
 * so local/demo accounts can also send photos directly from device files.
 */
export async function uploadImageFile(
  file: File,
  folder: UploadFolder,
  options?: { maxDimension?: number; quality?: number }
): Promise<UploadResult> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const maxDimension = options?.maxDimension ?? (folder === 'users' ? 640 : 1280);
  const quality = options?.quality ?? (folder === 'users' ? 0.78 : 0.82);
  let { blob, dataUrl } = await compressImage(file, maxDimension, quality);

  if (folder === 'users' && file.type !== 'image/gif' && dataUrl.length > 180_000) {
    const smallerDim = Math.min(maxDimension, 560);
    ({ blob, dataUrl } = await compressImage(file, smallerDim, 0.65));
  }

  const currentFirebaseUser = auth.currentUser;
  if (currentFirebaseUser) {
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'photo.jpg';
      const storageRef = ref(
        storage,
        `${folder}/${currentFirebaseUser.uid}/${Date.now()}_${safeName}`
      );
      await uploadBytes(storageRef, blob, {
        contentType: blob.type || 'image/jpeg',
      });
      const downloadUrl = await getDownloadURL(storageRef);
      return {
        url: downloadUrl,
        source: 'firebase',
        fileName: file.name,
      };
    } catch (err) {
      console.warn('Firebase Storage upload unavailable, using compressed local image.', err);
    }
  }

  return {
    url: dataUrl,
    source: 'local',
    fileName: file.name,
  };
}

export function extractImageFileFromClipboard(
  e: React.ClipboardEvent
): File | null {
  const items = e.clipboardData?.items;
  if (!items) return null;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      return item.getAsFile();
    }
  }
  return null;
}
