import {
	collection,
	doc,
	getDoc,
	getDocs,
	limit,
	query,
	serverTimestamp,
	Timestamp,
	updateDoc,
	where,
	writeBatch,
} from 'firebase/firestore/lite';
import { generateJoinCode } from '../../application/use-cases/IdGenerator.ts';
import {
	type BudgetMode,
	type BudgetTier,
	type MemberRole,
	type NotificationStatus,
	type SessionStatus,
	type SupportedCurrency,
	VALIDATION_PATTERNS,
} from '../../domain/constants/ValidationConstraints.ts';
import { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { RoomProfile } from '../../domain/entities/RoomProfile.ts';
import { type DrawExclusion, SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import {
	type AddParticipantRecordInput,
	type ClaimParticipantProfileRecordInput,
	type CreateSessionRecordInput,
	type ISessionRepository,
	type NotificationStatusUpdate,
	type SelfRegisterParticipantRecordInput,
	type UpdateSessionSettingsInput,
} from '../../domain/repositories/ISessionRepository.ts';
import { db } from './firebaseClient.ts';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler.ts';

function toDate( value: unknown ): Date {
	if ( value instanceof Timestamp ) {
		return value.toDate();
	}
	if ( value instanceof Date ) {
		return value;
	}
	return new Date();
}

function toNullableDate( value: unknown ): Date | null {
	if ( value instanceof Timestamp ) {
		return value.toDate();
	}
	if ( value instanceof Date ) {
		return value;
	}
	return null;
}

function mapExclusions( raw: unknown ): DrawExclusion[] {
	if ( !Array.isArray( raw ) ) return [];
	return raw
		.filter( ( item ): item is Record<string, unknown> => Boolean( item && typeof item === 'object' ) )
		.map( ( item ) => ({
			giverParticipantId    : String( item.giverParticipantId ?? '' ).trim(),
			receiverParticipantId : String( item.receiverParticipantId ?? '' ).trim(),
		}) )
		.filter( ( item ) => item.giverParticipantId.length > 0 && item.receiverParticipantId.length > 0 );
}

function mapNotificationStatus( raw: unknown ): NotificationStatus {
	if ( raw === 'sent' || raw === 'preview_only' ) {
		return raw;
	}
	return 'pending';
}

function mapSession( data: Record<string, unknown> ): SecretSantaSession {
	return new SecretSantaSession({
		id                 : String( data.id ?? '' ),
		joinCode           : String( data.joinCode ?? '' ),
		title              : String( data.title ?? '' ),
		description        : String( data.description ?? '' ),
		eventDate          : String( data.eventDate ?? '' ),
		eventTime          : String( data.eventTime ?? '' ),
		eventLocation      : String( data.eventLocation ?? '' ),
		backgroundImageUrl : String( data.backgroundImageUrl ?? '' ),
		exclusions         : mapExclusions( data.exclusions ),
		currency           : ( data.currency as SupportedCurrency ) ?? 'USD',
		maxBudget          : Number( data.maxBudget ?? 0 ),
		budgetMode         : ( data.budgetMode as BudgetMode ) ?? 'auto',
		budgetTier         : ( data.budgetTier as BudgetTier ) ?? 'standard',
		status             : ( data.status as SessionStatus ) ?? 'draft',
		adminUid           : String( data.adminUid ?? '' ),
		adminName          : String( data.adminName ?? '' ),
		participantCount   : Number( data.participantCount ?? 0 ),
		remindersEnabled   : Boolean( data.remindersEnabled ),
		reminderDaysBefore : Number( data.reminderDaysBefore ?? 3 ),
		createdAt          : toDate( data.createdAt ),
		updatedAt          : toDate( data.updatedAt ),
	});
}

function mapMembership( data: Record<string, unknown> ): ParticipantMembership {
	const rawUid = typeof data.participantUid === 'string' ? data.participantUid.trim() : '';
	return new ParticipantMembership({
		id                 : String( data.id ?? '' ),
		sessionId          : String( data.sessionId ?? '' ),
		participantId      : String( data.participantId ?? '' ),
		participantUid     : rawUid || null,
		adminUid           : String( data.adminUid ?? '' ),
		sessionTitle       : String( data.sessionTitle ?? '' ),
		sessionDescription : String( data.sessionDescription ?? '' ),
		eventDate          : String( data.eventDate ?? '' ),
		backgroundImageUrl : String( data.backgroundImageUrl ?? '' ),
		maxBudget          : Number( data.maxBudget ?? 0 ),
		currency           : ( data.currency as SupportedCurrency ) ?? 'USD',
		sessionStatus      : ( data.sessionStatus as SessionStatus ) ?? 'draft',
		memberName         : String( data.memberName ?? '' ),
		memberEmail        : String( data.memberEmail ?? '' ),
		claimPin           : String( data.claimPin ?? '' ),
		role               : ( data.role as MemberRole ) ?? 'participant',
		notificationStatus : mapNotificationStatus( data.notificationStatus ),
		notifiedAt         : toNullableDate( data.notifiedAt ),
		createdAt          : toDate( data.createdAt ),
		updatedAt          : toDate( data.updatedAt ),
	});
}

function mapRoomProfile( data: Record<string, unknown> ): RoomProfile {
	const rawUid = typeof data.claimedByUid === 'string' ? data.claimedByUid.trim() : '';
	return new RoomProfile({
		participantId : String( data.participantId ?? '' ),
		sessionId     : String( data.sessionId ?? '' ),
		adminUid      : String( data.adminUid ?? '' ),
		displayName   : String( data.displayName ?? '' ),
		isClaimed     : Boolean( data.isClaimed ),
		claimedByUid  : rawUid || null,
		requiresPin   : Boolean( data.requiresPin ),
		updatedAt     : toDate( data.updatedAt ),
	});
}

export class FirestoreSessionRepository implements ISessionRepository {
	public async generateUniqueJoinCode(): Promise<string> {
		for ( let attempt = 0; attempt < 12; attempt += 1 ) {
			const candidate = generateJoinCode();
			try {
				const existingSnap = await getDoc( doc( db, 'sessionCodes', candidate ) );
				if ( !existingSnap.exists() ) {
					return candidate;
				}
			} catch ( error ) {
				handleFirestoreError( error, OperationType.GET, `sessionCodes/${candidate}` );
			}
		}
		throw new Error( 'No se pudo generar un código de sala único. Inténtalo de nuevo.' );
	}

	public async listSessionsByAdmin( adminUid: string ): Promise<SecretSantaSession[]> {
		const path = 'sessions';
		try {
			const q = query( collection( db, path ), where( 'adminUid', '==', adminUid ), limit( 50 ) );
			const snap = await getDocs( q );
			return snap.docs
				.map( ( d ) => mapSession( d.data() as Record<string, unknown> ) )
				.sort( ( a, b ) => b.props.createdAt.getTime() - a.props.createdAt.getTime() );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.LIST, path );
		}
	}

	public async listMembershipsByEmail( email: string ): Promise<ParticipantMembership[]> {
		const path = 'sessionMemberships';
		try {
			const q = query(
				collection( db, path ),
				where( 'memberEmail', '==', email.trim().toLowerCase() ),
				limit( 50 ),
			);
			const snap = await getDocs( q );
			return snap.docs
				.map( ( d ) => mapMembership( d.data() as Record<string, unknown> ) )
				.sort( ( a, b ) => b.props.createdAt.getTime() - a.props.createdAt.getTime() );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.LIST, path );
		}
	}

	public async listMembershipsBySession(
		sessionId: string,
		adminUid: string,
	): Promise<ParticipantMembership[]> {
		const path = 'sessionMemberships';
		try {
			const q = query(
				collection( db, path ),
				where( 'sessionId', '==', sessionId ),
				where( 'adminUid', '==', adminUid ),
				limit( 50 ),
			);
			const snap = await getDocs( q );
			return snap.docs
				.map( ( d ) => mapMembership( d.data() as Record<string, unknown> ) )
				.sort( ( a, b ) => a.props.memberName.localeCompare( b.props.memberName, 'es' ) );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.LIST, path );
		}
	}

	public async listRoomProfiles( sessionId: string ): Promise<RoomProfile[]> {
		const path = `sessions/${sessionId}/roomProfiles`;
		try {
			const q = query( collection( db, 'sessions', sessionId, 'roomProfiles' ), limit( 50 ) );
			const snap = await getDocs( q );
			return snap.docs
				.map( ( d ) => mapRoomProfile( d.data() as Record<string, unknown> ) )
				.sort( ( a, b ) => a.props.displayName.localeCompare( b.props.displayName, 'es' ) );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.LIST, path );
		}
	}

	public async getMyMembershipInSession(
		sessionId: string,
		uid: string,
		email: string | null,
	): Promise<ParticipantMembership | null> {
		const path = 'sessionMemberships';
		try {
			const byUidQuery = query(
				collection( db, path ),
				where( 'sessionId', '==', sessionId ),
				where( 'participantUid', '==', uid ),
				limit( 1 ),
			);
			const byUidSnap = await getDocs( byUidQuery );
			if ( !byUidSnap.empty ) {
				return mapMembership( byUidSnap.docs[ 0 ].data() as Record<string, unknown> );
			}

			const cleanEmail = email?.trim().toLowerCase() ?? '';
			if ( cleanEmail ) {
				const byEmailQuery = query(
					collection( db, path ),
					where( 'sessionId', '==', sessionId ),
					where( 'memberEmail', '==', cleanEmail ),
					limit( 1 ),
				);
				const byEmailSnap = await getDocs( byEmailQuery );
				if ( !byEmailSnap.empty ) {
					return mapMembership( byEmailSnap.docs[ 0 ].data() as Record<string, unknown> );
				}
			}

			return null;
		} catch ( error ) {
			handleFirestoreError( error, OperationType.LIST, path );
		}
	}

	public async getSessionById( sessionId: string ): Promise<SecretSantaSession | null> {
		const path = `sessions/${sessionId}`;
		try {
			const snap = await getDoc( doc( db, 'sessions', sessionId ) );
			if ( !snap.exists() ) return null;
			return mapSession( snap.data() as Record<string, unknown> );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.GET, path );
		}
	}

	public async getSessionByJoinCode( joinCode: string ): Promise<SecretSantaSession | null> {
		const cleanCode = joinCode.trim().toUpperCase();
		if ( !VALIDATION_PATTERNS.JOIN_CODE.test( cleanCode ) ) {
			return null;
		}
		const codePath = `sessionCodes/${cleanCode}`;
		try {
			const codeSnap = await getDoc( doc( db, 'sessionCodes', cleanCode ) );
			if ( !codeSnap.exists() ) return null;
			const codeData = codeSnap.data() as Record<string, unknown>;
			const sessionId = String( codeData.sessionId ?? '' );
			if ( !sessionId ) return null;
			return this.getSessionById( sessionId );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.GET, codePath );
		}
	}

	public async createSession( input: CreateSessionRecordInput ): Promise<SecretSantaSession> {
		const sessionPath = `sessions/${input.sessionId}`;
		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();
			const initialCount = input.includeAdminAsParticipant ? 1 : 0;
			const cleanAdminEmail = input.adminEmail.trim().toLowerCase();

			const sessionRef = doc( db, 'sessions', input.sessionId );
			batch.set( sessionRef, {
				id                 : input.sessionId,
				joinCode           : input.joinCode,
				title              : input.title,
				description        : input.description,
				eventDate          : input.eventDate,
				eventTime          : input.eventTime,
				eventLocation      : input.eventLocation,
				backgroundImageUrl : input.backgroundImageUrl,
				exclusions         : [],
				currency           : input.currency,
				maxBudget          : input.maxBudget,
				budgetMode         : input.budgetMode,
				budgetTier         : input.budgetTier,
				status             : 'draft',
				adminUid           : input.adminUid,
				adminName          : input.adminName,
				participantCount   : initialCount,
				remindersEnabled   : input.remindersEnabled,
				reminderDaysBefore : input.reminderDaysBefore,
				createdAt          : now,
				updatedAt          : now,
			});

			batch.set( doc( db, 'sessionCodes', input.joinCode ), {
				joinCode  : input.joinCode,
				sessionId : input.sessionId,
				adminUid  : input.adminUid,
				createdAt : now,
			});

			if ( input.includeAdminAsParticipant ) {
				const membershipId = `${input.sessionId}_${input.adminParticipantId}`;
				const membershipRef = doc( db, 'sessionMemberships', membershipId );
				batch.set( membershipRef, {
					id                 : membershipId,
					sessionId          : input.sessionId,
					participantId      : input.adminParticipantId,
					participantUid     : input.adminUid,
					adminUid           : input.adminUid,
					sessionTitle       : input.title,
					sessionDescription : input.description,
					eventDate          : input.eventDate,
					backgroundImageUrl : input.backgroundImageUrl,
					maxBudget          : input.maxBudget,
					currency           : input.currency,
					sessionStatus      : 'draft',
					memberName         : input.adminName,
					memberEmail        : cleanAdminEmail,
					claimPin           : '',
					role               : 'admin',
					notificationStatus : 'pending',
					notifiedAt         : null,
					createdAt          : now,
					updatedAt          : now,
				});

				batch.set(
					doc( db, 'sessions', input.sessionId, 'roomProfiles', input.adminParticipantId ),
					{
						participantId : input.adminParticipantId,
						sessionId     : input.sessionId,
						adminUid      : input.adminUid,
						displayName   : input.adminName,
						isClaimed     : true,
						claimedByUid  : input.adminUid,
						requiresPin   : false,
						updatedAt     : now,
					},
				);

				const wishlistRef = doc(
					db,
					'sessions',
					input.sessionId,
					'wishlists',
					input.adminParticipantId,
				);
				batch.set( wishlistRef, {
					participantId   : input.adminParticipantId,
					sessionId       : input.sessionId,
					adminUid        : input.adminUid,
					displayName     : input.adminName,
					bio             : '',
					avoidItems      : [],
					giftTitle       : '',
					giftDescription : '',
					purchaseUrl     : '',
					estimatedPrice  : 0,
					sizeOrNotes     : '',
					ideas           : [],
					createdAt       : now,
					updatedAt       : now,
				});
			}

			await batch.commit();

			const nowDate = new Date();
			return new SecretSantaSession({
				id                 : input.sessionId,
				joinCode           : input.joinCode,
				title              : input.title,
				description        : input.description,
				eventDate          : input.eventDate,
				eventTime          : input.eventTime,
				eventLocation      : input.eventLocation,
				backgroundImageUrl : input.backgroundImageUrl,
				exclusions         : [],
				currency           : input.currency,
				maxBudget          : input.maxBudget,
				budgetMode         : input.budgetMode,
				budgetTier         : input.budgetTier,
				status             : 'draft',
				adminUid           : input.adminUid,
				adminName          : input.adminName,
				participantCount   : initialCount,
				remindersEnabled   : input.remindersEnabled,
				reminderDaysBefore : input.reminderDaysBefore,
				createdAt          : nowDate,
				updatedAt          : nowDate,
			});
		} catch ( error ) {
			handleFirestoreError( error, OperationType.CREATE, sessionPath );
		}
	}

	public async updateSessionSettings( input: UpdateSessionSettingsInput ): Promise<void> {
		const path = `sessions/${input.sessionId}`;
		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();

			batch.update( doc( db, 'sessions', input.sessionId ), {
				title              : input.title,
				description        : input.description,
				eventDate          : input.eventDate,
				eventTime          : input.eventTime,
				eventLocation      : input.eventLocation,
				backgroundImageUrl : input.backgroundImageUrl,
				currency           : input.currency,
				maxBudget          : input.maxBudget,
				budgetMode         : input.budgetMode,
				budgetTier         : input.budgetTier,
				remindersEnabled   : input.remindersEnabled,
				reminderDaysBefore : input.reminderDaysBefore,
				updatedAt          : now,
			});

			for ( const m of input.existingMemberships ) {
				batch.update( doc( db, 'sessionMemberships', m.id ), {
					sessionTitle       : input.title,
					sessionDescription : input.description,
					eventDate          : input.eventDate,
					backgroundImageUrl : input.backgroundImageUrl,
					maxBudget          : input.maxBudget,
					currency           : input.currency,
					updatedAt          : now,
				});
			}

			await batch.commit();
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}

	public async updateSessionExclusions(
		sessionId: string,
		exclusions: readonly DrawExclusion[],
	): Promise<void> {
		const path = `sessions/${sessionId}`;
		try {
			await updateDoc( doc( db, 'sessions', sessionId ), {
				exclusions : exclusions.map( ( rule ) => ({
					giverParticipantId    : rule.giverParticipantId,
					receiverParticipantId : rule.receiverParticipantId,
				}) ),
				updatedAt  : serverTimestamp(),
			});
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}

	public async updateSessionStatus(
		sessionId: string,
		status: SessionStatus,
		memberships: readonly ParticipantMembership[],
	): Promise<void> {
		const path = `sessions/${sessionId}`;
		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();

			batch.update( doc( db, 'sessions', sessionId ), {
				status,
				updatedAt : now,
			});

			for ( const m of memberships ) {
				batch.update( doc( db, 'sessionMemberships', m.id ), {
					sessionStatus : status,
					updatedAt     : now,
				});
			}

			await batch.commit();
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}

	public async updateNotificationStatuses(
		updates: readonly NotificationStatusUpdate[],
	): Promise<void> {
		if ( updates.length === 0 ) return;
		const path = `sessionMemberships/${updates[ 0 ].membershipId}`;
		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();
			for ( const item of updates ) {
				batch.update( doc( db, 'sessionMemberships', item.membershipId ), {
					notificationStatus : item.status,
					notifiedAt         : item.status === 'sent' ? now : null,
					updatedAt          : now,
				});
			}
			await batch.commit();
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}

	public async addParticipant( input: AddParticipantRecordInput ): Promise<ParticipantMembership> {
		const membershipId = `${input.session.id}_${input.participantId}`;
		const path = `sessionMemberships/${membershipId}`;
		const cleanEmail = input.memberEmail.trim().toLowerCase();
		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();

			batch.set( doc( db, 'sessionMemberships', membershipId ), {
				id                 : membershipId,
				sessionId          : input.session.id,
				participantId      : input.participantId,
				participantUid     : null,
				adminUid           : input.session.props.adminUid,
				sessionTitle       : input.session.props.title,
				sessionDescription : input.session.props.description,
				eventDate          : input.session.props.eventDate,
				backgroundImageUrl : input.session.props.backgroundImageUrl,
				maxBudget          : input.session.props.maxBudget,
				currency           : input.session.props.currency,
				sessionStatus      : input.session.props.status,
				memberName         : input.memberName,
				memberEmail        : cleanEmail,
				claimPin           : input.claimPin,
				role               : 'participant',
				notificationStatus : 'pending',
				notifiedAt         : null,
				createdAt          : now,
				updatedAt          : now,
			});

			batch.set(
				doc( db, 'sessions', input.session.id, 'roomProfiles', input.participantId ),
				{
					participantId : input.participantId,
					sessionId     : input.session.id,
					adminUid      : input.session.props.adminUid,
					displayName   : input.memberName,
					isClaimed     : false,
					claimedByUid  : null,
					requiresPin   : cleanEmail.length === 0,
					updatedAt     : now,
				},
			);

			batch.set( doc( db, 'sessions', input.session.id, 'wishlists', input.participantId ), {
				participantId   : input.participantId,
				sessionId       : input.session.id,
				adminUid        : input.session.props.adminUid,
				displayName     : input.memberName,
				bio             : '',
				avoidItems      : [],
				giftTitle       : '',
				giftDescription : '',
				purchaseUrl     : '',
				estimatedPrice  : 0,
				sizeOrNotes     : '',
				ideas           : [],
				createdAt       : now,
				updatedAt       : now,
			});

			batch.update( doc( db, 'sessions', input.session.id ), {
				participantCount : input.session.props.participantCount + 1,
				updatedAt        : now,
			});

			await batch.commit();

			const nowDate = new Date();
			return new ParticipantMembership({
				id                 : membershipId,
				sessionId          : input.session.id,
				participantId      : input.participantId,
				participantUid     : null,
				adminUid           : input.session.props.adminUid,
				sessionTitle       : input.session.props.title,
				sessionDescription : input.session.props.description,
				eventDate          : input.session.props.eventDate,
				backgroundImageUrl : input.session.props.backgroundImageUrl,
				maxBudget          : input.session.props.maxBudget,
				currency           : input.session.props.currency,
				sessionStatus      : input.session.props.status,
				memberName         : input.memberName,
				memberEmail        : cleanEmail,
				claimPin           : input.claimPin,
				role               : 'participant',
				notificationStatus : 'pending',
				notifiedAt         : null,
				createdAt          : nowDate,
				updatedAt          : nowDate,
			});
		} catch ( error ) {
			handleFirestoreError( error, OperationType.CREATE, path );
		}
	}

	public async selfRegisterParticipant(
		input: SelfRegisterParticipantRecordInput,
	): Promise<ParticipantMembership> {
		const membershipId = `${input.session.id}_${input.participantId}`;
		const path = `sessionMemberships/${membershipId}`;
		const cleanEmail = input.memberEmail.trim().toLowerCase();
		const primary = input.initialIdeas[ 0 ];

		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();

			batch.set( doc( db, 'sessionMemberships', membershipId ), {
				id                 : membershipId,
				sessionId          : input.session.id,
				participantId      : input.participantId,
				participantUid     : input.participantUid,
				adminUid           : input.session.props.adminUid,
				sessionTitle       : input.session.props.title,
				sessionDescription : input.session.props.description,
				eventDate          : input.session.props.eventDate,
				backgroundImageUrl : input.session.props.backgroundImageUrl,
				maxBudget          : input.session.props.maxBudget,
				currency           : input.session.props.currency,
				sessionStatus      : input.session.props.status,
				memberName         : input.memberName,
				memberEmail        : cleanEmail,
				claimPin           : '',
				role               : 'participant',
				notificationStatus : 'pending',
				notifiedAt         : null,
				createdAt          : now,
				updatedAt          : now,
			});

			batch.set(
				doc( db, 'sessions', input.session.id, 'roomProfiles', input.participantId ),
				{
					participantId : input.participantId,
					sessionId     : input.session.id,
					adminUid      : input.session.props.adminUid,
					displayName   : input.memberName,
					isClaimed     : true,
					claimedByUid  : input.participantUid,
					requiresPin   : false,
					updatedAt     : now,
				},
			);

			batch.set( doc( db, 'sessions', input.session.id, 'wishlists', input.participantId ), {
				participantId   : input.participantId,
				sessionId       : input.session.id,
				adminUid        : input.session.props.adminUid,
				displayName     : input.memberName,
				bio             : '',
				avoidItems      : [],
				giftTitle       : primary?.title ?? '',
				giftDescription : primary?.description ?? '',
				purchaseUrl     : primary?.purchaseUrl ?? '',
				estimatedPrice  : primary?.estimatedPrice ?? 0,
				sizeOrNotes     : primary?.sizeOrNotes ?? '',
				ideas           : input.initialIdeas.map( ( idea ) => ({
					id             : idea.id,
					title          : idea.title,
					description    : idea.description,
					purchaseUrl    : idea.purchaseUrl,
					estimatedPrice : idea.estimatedPrice,
					sizeOrNotes    : idea.sizeOrNotes,
					imageUrls      : [ ...idea.imageUrls ],
				}) ),
				createdAt       : now,
				updatedAt       : now,
			});

			batch.update( doc( db, 'sessions', input.session.id ), {
				participantCount : input.session.props.participantCount + 1,
				updatedAt        : now,
			});

			await batch.commit();

			const nowDate = new Date();
			return new ParticipantMembership({
				id                 : membershipId,
				sessionId          : input.session.id,
				participantId      : input.participantId,
				participantUid     : input.participantUid,
				adminUid           : input.session.props.adminUid,
				sessionTitle       : input.session.props.title,
				sessionDescription : input.session.props.description,
				eventDate          : input.session.props.eventDate,
				backgroundImageUrl : input.session.props.backgroundImageUrl,
				maxBudget          : input.session.props.maxBudget,
				currency           : input.session.props.currency,
				sessionStatus      : input.session.props.status,
				memberName         : input.memberName,
				memberEmail        : cleanEmail,
				claimPin           : '',
				role               : 'participant',
				notificationStatus : 'pending',
				notifiedAt         : null,
				createdAt          : nowDate,
				updatedAt          : nowDate,
			});
		} catch ( error ) {
			handleFirestoreError( error, OperationType.CREATE, path );
		}
	}

	public async claimParticipantProfile(
		input: ClaimParticipantProfileRecordInput,
	): Promise<ParticipantMembership> {
		const membershipId = `${input.sessionId}_${input.participantId}`;
		const path = `sessionMemberships/${membershipId}`;
		const cleanEmail = ( input.memberEmail ?? '' ).trim().toLowerCase();
		const cleanPin = ( input.claimPin ?? '' ).trim();

		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();

			const membershipUpdate: Record<string, unknown> = input.requiresPin
				? {
						participantUid : input.participantUid,
						claimPin       : cleanPin,
						memberEmail    : cleanEmail,
						updatedAt      : now,
					}
				: {
						participantUid : input.participantUid,
						memberEmail    : cleanEmail,
						updatedAt      : now,
					};

			batch.update( doc( db, 'sessionMemberships', membershipId ), membershipUpdate );

			const profileUpdate: Record<string, unknown> = input.requiresPin
				? {
						isClaimed    : true,
						claimedByUid : input.participantUid,
						requiresPin  : cleanEmail.length === 0,
						updatedAt    : now,
					}
				: {
						isClaimed    : true,
						claimedByUid : input.participantUid,
						updatedAt    : now,
					};

			batch.update(
				doc( db, 'sessions', input.sessionId, 'roomProfiles', input.participantId ),
				profileUpdate,
			);

			await batch.commit();

			const claimedSnap = await getDoc( doc( db, 'sessionMemberships', membershipId ) );
			if ( !claimedSnap.exists() ) {
				throw new Error( 'No se encontró el perfil del participante en la sala.' );
			}
			return mapMembership( claimedSnap.data() as Record<string, unknown> );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}

	public async removeParticipant(
		session: SecretSantaSession,
		membership: ParticipantMembership,
	): Promise<void> {
		const path = `sessionMemberships/${membership.id}`;
		try {
			const batch = writeBatch( db );
			const now = serverTimestamp();

			batch.delete( doc( db, 'sessionMemberships', membership.id ) );
			batch.delete( doc( db, 'sessions', session.id, 'wishlists', membership.participantId ) );
			batch.delete( doc( db, 'sessions', session.id, 'roomProfiles', membership.participantId ) );

			const remainingExclusions = session.exclusions.filter(
				( rule ) =>
					rule.giverParticipantId !== membership.participantId &&
					rule.receiverParticipantId !== membership.participantId,
			);
			const exclusionsChanged = remainingExclusions.length !== session.exclusions.length;

			const sessionUpdate: Record<string, unknown> = {
				participantCount : Math.max( 0, session.props.participantCount - 1 ),
				updatedAt        : now,
			};
			if ( exclusionsChanged ) {
				sessionUpdate.exclusions = remainingExclusions.map( ( r ) => ({
					giverParticipantId    : r.giverParticipantId,
					receiverParticipantId : r.receiverParticipantId,
				}) );
			}

			batch.update( doc( db, 'sessions', session.id ), sessionUpdate );

			await batch.commit();
		} catch ( error ) {
			handleFirestoreError( error, OperationType.DELETE, path );
		}
	}

	public async deleteSession( session: SecretSantaSession, adminUid: string ): Promise<void> {
		const path = `sessions/${session.id}`;
		try {
			const [ membershipsSnap, remindersSnap, roomProfilesSnap ] = await Promise.all([
				getDocs(
					query(
						collection( db, 'sessionMemberships' ),
						where( 'sessionId', '==', session.id ),
						where( 'adminUid', '==', adminUid ),
						limit( 50 ),
					),
				),
				getDocs(
					query(
						collection( db, 'sessions', session.id, 'reminders' ),
						where( 'adminUid', '==', adminUid ),
						limit( 50 ),
					),
				),
				getDocs(
					query(
						collection( db, 'sessions', session.id, 'roomProfiles' ),
						where( 'adminUid', '==', adminUid ),
						limit( 50 ),
					),
				),
			]);

			const batch = writeBatch( db );
			const hasDrawDocs = session.status !== 'draft';

			for ( const mDoc of membershipsSnap.docs ) {
				const data = mDoc.data() as Record<string, unknown>;
				const participantId = String( data.participantId ?? '' );
				batch.delete( mDoc.ref );
				if ( participantId ) {
					batch.delete( doc( db, 'sessions', session.id, 'wishlists', participantId ) );
					if ( hasDrawDocs ) {
						batch.delete( doc( db, 'sessions', session.id, 'assignments', participantId ) );
						batch.delete( doc( db, 'sessions', session.id, 'recipientLocks', participantId ) );
					}
				}
			}

			for ( const profileDoc of roomProfilesSnap.docs ) {
				batch.delete( profileDoc.ref );
			}

			for ( const remDoc of remindersSnap.docs ) {
				batch.delete( remDoc.ref );
			}

			if ( session.joinCode ) {
				batch.delete( doc( db, 'sessionCodes', session.joinCode ) );
			}

			batch.delete( doc( db, 'sessions', session.id ) );
			await batch.commit();
		} catch ( error ) {
			handleFirestoreError( error, OperationType.DELETE, path );
		}
	}
}
