import {
	type BudgetMode,
	type BudgetTier,
	type SessionStatus,
	type SupportedCurrency,
} from '../constants/ValidationConstraints.ts';
import { SafeUrl } from '../value-objects/SafeUrl.ts';

export interface DrawExclusion {
	readonly giverParticipantId    : string;
	readonly receiverParticipantId : string;
}

export interface SecretSantaSessionProps {
	readonly id                 : string;
	readonly joinCode           : string;
	readonly title              : string;
	readonly description        : string;
	readonly eventDate          : string; // YYYY-MM-DD
	readonly eventTime          : string; // HH:mm or ''
	readonly eventLocation      : string; // text or https://...
	readonly backgroundImageUrl : string; // /api/uploads/gift-image/... or ''
	readonly exclusions         : readonly DrawExclusion[];
	readonly currency           : SupportedCurrency;
	readonly maxBudget          : number;
	readonly budgetMode         : BudgetMode;
	readonly budgetTier         : BudgetTier;
	readonly status             : SessionStatus;
	readonly adminUid           : string;
	readonly adminName          : string;
	readonly participantCount   : number;
	readonly remindersEnabled   : boolean;
	readonly reminderDaysBefore : number;
	readonly createdAt          : Date;
	readonly updatedAt          : Date;
}

/**
 * Domain entity representing a Secret Santa session.
 */
export class SecretSantaSession {
	public readonly props: SecretSantaSessionProps;

	public constructor( props: SecretSantaSessionProps ) {
		this.props = props;
	}

	public get id(): string {
		return this.props.id;
	}

	public get joinCode(): string {
		return this.props.joinCode;
	}

	public get title(): string {
		return this.props.title;
	}

	public get status(): SessionStatus {
		return this.props.status;
	}

	public get exclusions(): readonly DrawExclusion[] {
		return this.props.exclusions;
	}

	public get hasLocationUrl(): boolean {
		return SafeUrl.isSafeForRender( this.props.eventLocation );
	}

	public get canAddParticipants(): boolean {
		return this.props.status === 'draft';
	}

	public get canExecuteDraw(): boolean {
		return this.props.status === 'draft' && this.props.participantCount >= 3;
	}

	public get daysUntilEvent(): number {
		const today = new Date();
		const todayUtc = Date.UTC( today.getFullYear(), today.getMonth(), today.getDate() );
		const [ year, month, day ] = this.props.eventDate.split( '-' ).map( Number );
		const eventUtc = Date.UTC( year, ( month || 1 ) - 1, day || 1 );
		return Math.ceil( ( eventUtc - todayUtc ) / ( 1000 * 60 * 60 * 24 ) );
	}
}
