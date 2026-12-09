import {
	type BudgetMode,
	type BudgetTier,
	type NotificationStatus,
	type SessionStatus,
	type SupportedCurrency,
} from '../constants/ValidationConstraints.ts';
import { type GiftIdea } from '../entities/GiftWishlist.ts';
import { type ParticipantMembership } from '../entities/ParticipantMembership.ts';
import { type RoomProfile } from '../entities/RoomProfile.ts';
import { type DrawExclusion, type SecretSantaSession } from '../entities/SecretSantaSession.ts';

export interface CreateSessionRecordInput {
	readonly sessionId                 : string;
	readonly joinCode                  : string;
	readonly title                     : string;
	readonly description               : string;
	readonly eventDate                 : string;
	readonly eventTime                 : string;
	readonly eventLocation             : string;
	readonly backgroundImageUrl        : string;
	readonly currency                  : SupportedCurrency;
	readonly maxBudget                 : number;
	readonly budgetMode                : BudgetMode;
	readonly budgetTier                : BudgetTier;
	readonly adminUid                  : string;
	readonly adminName                 : string;
	readonly adminEmail                : string;
	readonly includeAdminAsParticipant : boolean;
	readonly adminParticipantId        : string;
	readonly remindersEnabled          : boolean;
	readonly reminderDaysBefore        : number;
}

export interface AddParticipantRecordInput {
	readonly session       : SecretSantaSession;
	readonly participantId : string;
	readonly memberName    : string;
	readonly memberEmail   : string;
	readonly claimPin      : string;
}

export interface SelfRegisterParticipantRecordInput {
	readonly session        : SecretSantaSession;
	readonly participantId  : string;
	readonly participantUid : string;
	readonly memberName     : string;
	readonly memberEmail    : string;
	readonly initialIdeas   : readonly GiftIdea[];
}

export interface ClaimParticipantProfileRecordInput {
	readonly sessionId      : string;
	readonly participantId  : string;
	readonly participantUid : string;
	readonly requiresPin    : boolean;
	readonly memberEmail?   : string;
	readonly claimPin?      : string;
}

export interface UpdateSessionSettingsInput {
	readonly sessionId           : string;
	readonly title               : string;
	readonly description         : string;
	readonly eventDate           : string;
	readonly eventTime           : string;
	readonly eventLocation       : string;
	readonly backgroundImageUrl  : string;
	readonly currency            : SupportedCurrency;
	readonly maxBudget           : number;
	readonly budgetMode          : BudgetMode;
	readonly budgetTier          : BudgetTier;
	readonly remindersEnabled    : boolean;
	readonly reminderDaysBefore  : number;
	readonly existingMemberships : readonly ParticipantMembership[];
}

export interface NotificationStatusUpdate {
	readonly membershipId : string;
	readonly status       : NotificationStatus;
}

export interface ISessionRepository {
	generateUniqueJoinCode(): Promise<string>;
	listSessionsByAdmin( adminUid: string ): Promise<SecretSantaSession[]>;
	listMembershipsByEmail( email: string ): Promise<ParticipantMembership[]>;
	listMembershipsBySession( sessionId: string, adminUid: string ): Promise<ParticipantMembership[]>;
	listRoomProfiles( sessionId: string ): Promise<RoomProfile[]>;
	getMyMembershipInSession(
		sessionId: string,
		uid: string,
		email: string | null,
	): Promise<ParticipantMembership | null>;
	getSessionById( sessionId: string ): Promise<SecretSantaSession | null>;
	getSessionByJoinCode( joinCode: string ): Promise<SecretSantaSession | null>;
	createSession( input: CreateSessionRecordInput ): Promise<SecretSantaSession>;
	updateSessionSettings( input: UpdateSessionSettingsInput ): Promise<void>;
	updateSessionExclusions( sessionId: string, exclusions: readonly DrawExclusion[] ): Promise<void>;
	updateSessionStatus(
		sessionId: string,
		status: SessionStatus,
		memberships: readonly ParticipantMembership[],
	): Promise<void>;
	updateNotificationStatuses( updates: readonly NotificationStatusUpdate[] ): Promise<void>;
	addParticipant( input: AddParticipantRecordInput ): Promise<ParticipantMembership>;
	selfRegisterParticipant( input: SelfRegisterParticipantRecordInput ): Promise<ParticipantMembership>;
	claimParticipantProfile( input: ClaimParticipantProfileRecordInput ): Promise<ParticipantMembership>;
	removeParticipant( session: SecretSantaSession, membership: ParticipantMembership ): Promise<void>;
	deleteSession( session: SecretSantaSession, adminUid: string ): Promise<void>;
}
