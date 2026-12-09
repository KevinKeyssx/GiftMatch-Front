import { IAuthService } from '../../application/ports/IAuthService.ts';
import { IGiftImageUploader } from '../../application/ports/IGiftImageUploader.ts';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_DIMENSION = 1080;
const MAX_RAW_FILE_BYTES = 8 * 1024 * 1024; // 8 MB pre-compression cap
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB server upload cap

async function optimizeImageBlob(file: File): Promise<{ blob: Blob; contentType: string }> {
  // Preserve animated GIFs if already under server upload limit
  if (file.type === 'image/gif' && file.size <= MAX_UPLOAD_BYTES) {
    return { blob: file, contentType: 'image/gif' };
  }

  const imageBitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(imageBitmap.width, imageBitmap.height));
    const width = Math.max(1, Math.round(imageBitmap.width * scale));
    const height = Math.max(1, Math.round(imageBitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, contentType: file.type || 'image/jpeg' };
    }

    ctx.drawImage(imageBitmap, 0, 0, width, height);

    const preferredType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
    const encoded = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), preferredType, 0.84);
    });

    if (encoded && encoded.size > 0 && encoded.size <= MAX_UPLOAD_BYTES) {
      return { blob: encoded, contentType: encoded.type || preferredType };
    }

    const fallbackJpeg = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.72);
    });

    if (fallbackJpeg && fallbackJpeg.size > 0 && fallbackJpeg.size <= MAX_UPLOAD_BYTES) {
      return { blob: fallbackJpeg, contentType: 'image/jpeg' };
    }

    throw new Error('La imagen es demasiado pesada incluso tras optimizarla. Elige una más ligera.');
  } finally {
    imageBitmap.close();
  }
}

export class HttpGiftImageUploader implements IGiftImageUploader {
  public constructor(private readonly authService: IAuthService) {}

  public async uploadGiftImage(file: File): Promise<string> {
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      throw new Error('Solo se permiten imágenes en formato JPG, PNG, WebP o GIF.');
    }

    if (file.size > MAX_RAW_FILE_BYTES) {
      throw new Error('Cada imagen debe pesar menos de 8 MB antes de optimizarse.');
    }

    const idToken = await this.authService.getIdToken();
    if (!idToken) {
      throw new Error('Debes iniciar sesión para subir imágenes de referencia.');
    }

    const { blob, contentType } = await optimizeImageBlob(file);

    const response = await fetch('/api/uploads/gift-image', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': contentType,
      },
      body: blob,
    });

    const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!response.ok || !data.url) {
      throw new Error(data.error || 'No se pudo subir la imagen al servidor.');
    }

    return data.url;
  }
}
