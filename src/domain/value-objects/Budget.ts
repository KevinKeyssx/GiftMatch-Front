import {
  SUPPORTED_CURRENCIES,
  SupportedCurrency,
  VALIDATION_LIMITS,
} from '../constants/ValidationConstraints.ts';

const CURRENCY_LOCALE_MAP: Record<SupportedCurrency, string> = {
  USD: 'en-US',
  EUR: 'es-ES',
  MXN: 'es-MX',
  COP: 'es-CO',
  ARS: 'es-AR',
  CLP: 'es-CL',
  PEN: 'es-PE',
};

/**
 * Value Object representing a positive maximum gift budget in a supported currency.
 */
export class Budget {
  public readonly amount: number;
  public readonly currency: SupportedCurrency;

  private constructor(amount: number, currency: SupportedCurrency) {
    this.amount = amount;
    this.currency = currency;
  }

  public static create(amount: number, currency: SupportedCurrency): Budget {
    if (!Number.isFinite(amount) || amount < VALIDATION_LIMITS.MAX_BUDGET_MIN || amount > VALIDATION_LIMITS.MAX_BUDGET_MAX) {
      throw new Error(
        `El presupuesto debe estar entre ${VALIDATION_LIMITS.MAX_BUDGET_MIN} y ${VALIDATION_LIMITS.MAX_BUDGET_MAX}.`,
      );
    }
    if (!SUPPORTED_CURRENCIES.includes(currency)) {
      throw new Error('Moneda no soportada.');
    }
    return new Budget(Math.round(amount * 100) / 100, currency);
  }

  public format(): string {
    try {
      return new Intl.NumberFormat(CURRENCY_LOCALE_MAP[this.currency], {
        style: 'currency',
        currency: this.currency,
        maximumFractionDigits: this.amount % 1 === 0 ? 0 : 2,
      }).format(this.amount);
    } catch {
      return `${this.amount} ${this.currency}`;
    }
  }
}
