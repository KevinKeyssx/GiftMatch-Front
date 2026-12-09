import {
	type MemberRole,
	type NotificationStatus,
	type SessionStatus,
	type SupportedCurrency,
} from '../constants/ValidationConstraints.ts';

export interface ParticipantMembershipProps {
	readonly id                 : string;
	readonly sessionId          : string;
	readonly participantId      : string;
	readonly participantUid     : string | null;
	readonly adminUid           : string;
	readonly sessionTitle       : string;
	readonly sessionDescription : string;
	readonly eventDate          : string;
	readonly backgroundImageUrl : string;
	readonly maxBudget          : number;
	readonly currency           : SupportedCurrency;
	readonly sessionStatus      : SessionStatus;
	readonly memberName         : string;
	readonly memberEmail        : string;
	readonly claimPin           : string;
	readonly role               : MemberRole;
	readonly notificationStatus : NotificationStatus;
	readonly notifiedAt         : Date | null;
	readonly createdAt          : Date;
	readonly updatedAt          : Date;
}

/**
 * Domain entity linking a participant to a session with isolated PII.
 */
export class ParticipantMembership {
	public readonly props: ParticipantMembershipProps;

	public constructor( props: ParticipantMembershipProps ) {
		this.props = props;
	}

	public get id(): string {
		return this.props.id;
	}

	public get sessionId(): string {
		return this.props.sessionId;
	}

	public get participantId(): string {
		return this.props.participantId;
	}

	public get isAdmin(): boolean {
		return this.props.role === 'admin';
	}

	public get hasEmail(): boolean {
		return this.props.memberEmail.trim().length > 0;
	}

	public get notificationStatus(): NotificationStatus {
		return this.props.notificationStatus;
	}
}
