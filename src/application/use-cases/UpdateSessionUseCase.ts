import {
	type BudgetMode,
	type SupportedCurrency,
	VALIDATION_LIMITS,
} from '../../domain/constants/ValidationConstraints.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { AutomaticBudgetCalculator } from '../../domain/services/AutomaticBudgetCalculator.ts';
import { Budget } from '../../domain/value-objects/Budget.ts';
import { validateBackgroundImageUrl, validateEventLogistics } from './EventDetailsValidator.ts';

export interface UpdateSessionCommand {
	readonly session              : SecretSantaSession;
	readonly adminUid             : string;
	readonly title                : string;
	readonly description          : string;
	readonly eventDate            : string;
	readonly eventTime?           : string;
	readonly eventLocation?       : string;
	readonly backgroundImageUrl?  : string;
	readonly currency             : SupportedCurrency;
	readonly budgetMode           : BudgetMode;
	readonly baseBudgetAmount     : number;
	readonly customMaxBudget      : number;
	readonly expectedParticipants : number;
	readonly remindersEnabled     : boolean;
	readonly reminderDaysBefore   : number;
}

/**
 * Use case for updating an existing Secret Santa session and synchronizing
 * shared metadata across all participant memberships atomically.
 */
export class UpdateSessionUseCase {
	public constructor(
		private readonly sessionRepo: ISessionRepository,
		private readonly budgetCalculator: AutomaticBudgetCalculator,
	) {}

	public async execute( command: UpdateSessionCommand ): Promise<void> {
		if ( command.session.props.adminUid !== command.adminUid ) {
			throw new Error( 'Solo el creador de la sesión puede editarla.' );
		}

		const cleanTitle = command.title.trim();
		if (
			cleanTitle.length < VALIDATION_LIMITS.SESSION_TITLE_MIN ||
			cleanTitle.length > VALIDATION_LIMITS.SESSION_TITLE_MAX
		) {
			throw new Error(
				`El nombre de la sesión debe tener entre ${VALIDATION_LIMITS.SESSION_TITLE_MIN} y ${VALIDATION_LIMITS.SESSION_TITLE_MAX} caracteres.`,
			);
		}

		const cleanDescription = command.description
			.trim()
			.slice( 0, VALIDATION_LIMITS.SESSION_DESCRIPTION_MAX );

		const logistics = validateEventLogistics(
			command.eventDate,
			command.eventTime,
			command.eventLocation,
		);
		const backgroundImageUrl = validateBackgroundImageUrl( command.backgroundImageUrl );

		const resolvedBudget =
			command.budgetMode === 'auto'
				? this.budgetCalculator.calculateFromBase(
						command.baseBudgetAmount,
						command.currency,
						Math.max( 3, Math.min( 50, command.expectedParticipants ) ),
					).budget
				: Budget.create( command.customMaxBudget, command.currency );

		const reminderDays = Math.max(
			VALIDATION_LIMITS.REMINDER_DAYS_MIN,
			Math.min( VALIDATION_LIMITS.REMINDER_DAYS_MAX, Math.round( command.reminderDaysBefore ) ),
		);

		const existingMemberships = await this.sessionRepo.listMembershipsBySession(
			command.session.id,
			command.adminUid,
		);

		await this.sessionRepo.updateSessionSettings({
			sessionId           : command.session.id,
			title               : cleanTitle,
			description         : cleanDescription,
			eventDate           : logistics.eventDate,
			eventTime           : logistics.eventTime,
			eventLocation       : logistics.eventLocation,
			backgroundImageUrl,
			currency            : resolvedBudget.currency,
			maxBudget           : resolvedBudget.amount,
			budgetMode          : command.budgetMode,
			budgetTier          : 'standard',
			remindersEnabled    : command.remindersEnabled,
			reminderDaysBefore  : reminderDays,
			existingMemberships,
		});
	}
}
