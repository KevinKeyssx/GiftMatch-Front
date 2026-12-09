import { VALIDATION_LIMITS, VALIDATION_PATTERNS } from '../constants/ValidationConstraints.ts';

/**
 * Value Object representing a validated, normalized lowercase email address.
 */
export class EmailAddress {
  private readonly normalized: string;

  private constructor(value: string) {
    this.normalized = value;
  }

  public static create(raw: string): EmailAddress {
    const trimmed = raw.trim().toLowerCase();
    if (trimmed.length < VALIDATION_LIMITS.EMAIL_MIN || trimmed.length > VALIDATION_LIMITS.EMAIL_MAX) {
      throw new Error('El correo electrónico debe tener entre 5 y 160 caracteres.');
    }
    if (!VALIDATION_PATTERNS.EMAIL.test(trimmed)) {
      throw new Error('Ingresa un correo electrónico válido.');
    }
    return new EmailAddress(trimmed);
  }

  public get value(): string {
    return this.normalized;
  }

  public equals(other: EmailAddress): boolean {
    return this.normalized === other.normalized;
  }
}
