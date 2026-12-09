import fs from 'fs';
import os from 'os';
import path from 'path';

const UPLOAD_BASE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'giftmatch-uploads')
  : path.resolve(process.cwd(), 'uploads');

export const GIFT_UPLOADS_DIR = path.resolve(UPLOAD_BASE_DIR, 'gift-images');
export const SAFE_IMAGE_FILENAME_REGEX = /^[a-f0-9]{32}\.(jpg|png|webp|gif)$/;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export function ensureUploadsDir(): void {
  fs.mkdirSync(GIFT_UPLOADS_DIR, { recursive: true });
}

export function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // GIF: GIF87a or GIF89a
  const gifHeader = buf.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return 'gif';
  }
  return null;
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!SAFE_IMAGE_FILENAME_REGEX.test(filename)) {
    return null;
  }
  const resolved = path.resolve(GIFT_UPLOADS_DIR, filename);
  if (!resolved.startsWith(GIFT_UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
