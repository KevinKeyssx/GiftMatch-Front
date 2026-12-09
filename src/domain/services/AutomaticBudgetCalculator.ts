import { BudgetTier, SupportedCurrency, VALIDATION_LIMITS } from '../constants/ValidationConstraints.ts';
import { Budget } from '../value-objects/Budget.ts';

export interface AutoBudgetEstimate {
  readonly budget: Budget;
  readonly rationale: string;
}

/**
 * Pure domain service that automatically calculates a balanced maximum gift budget
 * per participant from a numeric base amount (stepped in increments of 5) and group size.
 */
export class AutomaticBudgetCalculator {
  public calculateFromBase(
    baseAmount: number,
    currency: SupportedCurrency,
    expectedParticipants: number,
  ): AutoBudgetEstimate {
    const safeBase = Number.isFinite(baseAmount)
      ? Math.max(5, Math.min(VALIDATION_LIMITS.MAX_BUDGET_MAX, baseAmount))
      : 35;

    let factor = 1;
    let sizeNote = 'grupo estándar';
    if (expectedParticipants >= 15) {
      factor = 0.85;
      sizeNote = 'grupo grande (ajuste automático -15%)';
    } else if (expectedParticipants <= 5) {
      factor = 1.1;
      sizeNote = 'grupo íntimo (ajuste automático +10%)';
    }

    const rawAmount = safeBase * factor;
    const roundedToFive = Math.max(5, Math.round(rawAmount / 5) * 5);
    const budget = Budget.create(roundedToFive, currency);

    return {
      budget,
      rationale: `Base ${Budget.create(safeBase, currency).format()} · ${sizeNote}`,
    };
  }

  public calculate(
    currency: SupportedCurrency,
    _tier: BudgetTier,
    expectedParticipants: number,
    baseAmount = 35,
  ): AutoBudgetEstimate {
    return this.calculateFromBase(baseAmount, currency, expectedParticipants);
  }
}
