import { VALIDATION_LIMITS } from '../constants/ValidationConstraints.ts';

/**
 * Value Object enforcing safe HTTP/HTTPS URLs and blocking dangerous schemes (javascript:, data:, etc.).
 */
export class SafeUrl {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static createOptional(raw: string): SafeUrl {
    const trimmed = raw.trim();
    if (trimmed === '') {
      return new SafeUrl('');
    }
    if (trimmed.length > VALIDATION_LIMITS.PURCHASE_URL_MAX) {
      throw new Error(`El enlace de compra no puede superar ${VALIDATION_LIMITS.PURCHASE_URL_MAX} caracteres.`);
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new Error('Ingresa una URL válida que comience con https:// o http://.');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Solo se permiten enlaces con protocolo https:// o http://.');
    }

    return new SafeUrl(parsed.toString());
  }

  public static isSafeForRender(url: string): boolean {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  public get value(): string {
    return this.rawValue;
  }

  public get hostname(): string {
    if (!this.rawValue) return '';
    try {
      return new URL(this.rawValue).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }
}
