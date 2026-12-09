import {
	type BudgetMode,
	type SupportedCurrency,
	VALIDATION_LIMITS,
} from '../../domain/constants/ValidationConstraints.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type IReminderRepository } from '../../domain/repositories/IReminderRepository.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { AutomaticBudgetCalculator } from '../../domain/services/AutomaticBudgetCalculator.ts';
import { ReminderScheduleFactory } from '../../domain/services/ReminderScheduleFactory.ts';
import { Budget } from '../../domain/value-objects/Budget.ts';
import { EmailAddress } from '../../domain/value-objects/EmailAddress.ts';
import { validateBackgroundImageUrl, validateEventLogistics } from './EventDetailsValidator.ts';
import { generateSafeId } from './IdGenerator.ts';

export interface CreateSessionCommand {
	readonly title                     : string;
	readonly description               : string;
	readonly eventDate                 : string;
	readonly eventTime?                : string;
	readonly eventLocation?            : string;
	readonly backgroundImageUrl?       : string;
	readonly currency                  : SupportedCurrency;
	readonly budgetMode                : BudgetMode;
	readonly baseBudgetAmount          : number;
	readonly customMaxBudget           : number;
	readonly expectedParticipants      : number;
	readonly includeAdminAsParticipant : boolean;
	readonly remindersEnabled          : boolean;
	readonly reminderDaysBefore        : number;
	readonly adminUid                  : string;
	readonly adminName                 : string;
	readonly adminEmail                : string;
}

export class CreateSessionUseCase {
	public constructor(
		private readonly sessionRepo: ISessionRepository,
		private readonly reminderRepo: IReminderRepository,
		private readonly budgetCalculator: AutomaticBudgetCalculator,
		private readonly reminderFactory: ReminderScheduleFactory,
	) {}

	public async execute( command: CreateSessionCommand ): Promise<SecretSantaSession> {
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

		const validAdminEmail = EmailAddress.create( command.adminEmail );
		const cleanAdminName =
			command.adminName.trim().slice( 0, VALIDATION_LIMITS.NAME_MAX ) ||
			validAdminEmail.value.split( '@' )[ 0 ];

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

		const sessionId = generateSafeId( 'ses', 14 );
		const adminParticipantId = generateSafeId( 'prt', 12 );
		const joinCode = await this.sessionRepo.generateUniqueJoinCode();

		const session = await this.sessionRepo.createSession({
			sessionId,
			joinCode,
			title                     : cleanTitle,
			description               : cleanDescription,
			eventDate                 : logistics.eventDate,
			eventTime                 : logistics.eventTime,
			eventLocation             : logistics.eventLocation,
			backgroundImageUrl,
			currency                  : resolvedBudget.currency,
			maxBudget                 : resolvedBudget.amount,
			budgetMode                : command.budgetMode,
			budgetTier                : 'standard',
			adminUid                  : command.adminUid,
			adminName                 : cleanAdminName,
			adminEmail                : validAdminEmail.value,
			includeAdminAsParticipant : command.includeAdminAsParticipant,
			adminParticipantId,
			remindersEnabled          : command.remindersEnabled,
			reminderDaysBefore        : reminderDays,
		});

		if ( command.remindersEnabled ) {
			const blueprints = this.reminderFactory.buildDefaultSchedule({
				sessionTitle       : cleanTitle,
				eventDate          : logistics.eventDate,
				formattedBudget    : resolvedBudget.format(),
				reminderDaysBefore : reminderDays,
			});

			await this.reminderRepo.createBatch(
				blueprints.map( ( bp ) => ({
					reminderId     : generateSafeId( 'rem', 12 ),
					sessionId,
					adminUid       : command.adminUid,
					type           : bp.type,
					subject        : bp.subject.slice( 0, VALIDATION_LIMITS.REMINDER_SUBJECT_MAX ),
					message        : bp.message.slice( 0, VALIDATION_LIMITS.REMINDER_MESSAGE_MAX ),
					scheduledFor   : bp.scheduledFor,
					recipientScope : bp.recipientScope,
					recipientCount : command.includeAdminAsParticipant ? 1 : 0,
				}) ),
			);
		}

		return session;
	}
}
