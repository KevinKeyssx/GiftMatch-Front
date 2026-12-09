import { type GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { type ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type IAssignmentRepository } from '../../domain/repositories/IAssignmentRepository.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import {
	type DrawPairing,
	SecretSantaDrawService,
} from '../../domain/services/SecretSantaDrawService.ts';
import { type IAuthService } from '../ports/IAuthService.ts';
import {
	type DispatchDrawEmailsResult,
	type IEmailNotifier,
} from '../ports/IEmailNotifier.ts';
import { dispatchAndRecordDrawNotifications } from './DrawNotificationHelper.ts';

export interface ExecuteSecretDrawCommand {
	readonly session             : SecretSantaSession;
	readonly participants        : readonly ParticipantMembership[];
	readonly wishlists?          : readonly GiftWishlist[];
	readonly precomputedPairings?: readonly DrawPairing[];
	readonly adminUid            : string;
	readonly sendResultEmails?   : boolean;
	readonly roomUrl?            : string;
}

export interface ExecuteSecretDrawResult {
	readonly totalPaired : number;
	readonly emailResult : DispatchDrawEmailsResult | null;
}

function verifyProposedPairings(
	pairings: readonly DrawPairing[],
	participants: readonly ParticipantMembership[],
	session: SecretSantaSession,
): void {
	if ( pairings.length !== participants.length ) {
		throw new Error(
			'La lista de participantes cambió desde la vista previa. Vuelve a generar el sorteo.',
		);
	}

	const expectedIds = new Set( participants.map( ( p ) => p.participantId ) );
	const giversSeen = new Set<string>();
	const receiversSeen = new Set<string>();
	const exclusionSet = new Set(
		session.exclusions.map( ( r ) => `${r.giverParticipantId}::${r.receiverParticipantId}` ),
	);
	const pairMap = new Map<string, string>();

	for ( const { giver, receiver } of pairings ) {
		if ( !expectedIds.has( giver.participantId ) || !expectedIds.has( receiver.participantId ) ) {
			throw new Error(
				'La lista de participantes cambió desde la vista previa. Vuelve a generar el sorteo.',
			);
		}
		if ( giver.participantId === receiver.participantId ) {
			throw new Error( 'Error de integridad: ningún participante puede regalarse a sí mismo.' );
		}
		if ( exclusionSet.has( `${giver.participantId}::${receiver.participantId}` ) ) {
			throw new Error(
				'Las exclusiones cambiaron desde la vista previa. Vuelve a generar el sorteo.',
			);
		}
		giversSeen.add( giver.participantId );
		receiversSeen.add( receiver.participantId );
		pairMap.set( giver.participantId, receiver.participantId );
	}

	if ( giversSeen.size !== participants.length || receiversSeen.size !== participants.length ) {
		throw new Error( 'La propuesta de emparejamiento no es válida. Vuelve a generar el sorteo.' );
	}

	if ( participants.length >= 3 ) {
		for ( const [ giverId, receiverId ] of pairMap.entries() ) {
			if ( pairMap.get( receiverId ) === giverId ) {
				throw new Error( 'Se detectó un ciclo mutuo inválido. Vuelve a generar el sorteo.' );
			}
		}
	}
}

/**
 * Commits private Secret Santa pairings atomically to Firestore, optionally dispatches
 * personalized emails, and records each participant's notification status.
 */
export class ExecuteSecretDrawUseCase {
	public constructor(
		private readonly drawService: SecretSantaDrawService,
		private readonly assignmentRepo: IAssignmentRepository,
		private readonly sessionRepo: ISessionRepository,
		private readonly emailNotifier: IEmailNotifier,
		private readonly authService: IAuthService,
	) {}

	public async execute( command: ExecuteSecretDrawCommand ): Promise<ExecuteSecretDrawResult> {
		if ( command.session.props.adminUid !== command.adminUid ) {
			throw new Error( 'Solo el administrador de la sesión puede ejecutar el sorteo.' );
		}

		if ( command.session.status !== 'draft' ) {
			throw new Error( 'Esta sesión ya realizó el sorteo secreto.' );
		}

		let pairings: DrawPairing[];
		if ( command.precomputedPairings && command.precomputedPairings.length > 0 ) {
			verifyProposedPairings( command.precomputedPairings, command.participants, command.session );
			pairings = [ ...command.precomputedPairings ];
		} else {
			pairings = this.drawService.generatePrivatePairings(
				command.participants,
				command.session.exclusions,
			);
		}

		await this.assignmentRepo.commitPrivateDraw({
			sessionId   : command.session.id,
			adminUid    : command.adminUid,
			pairings,
			memberships : command.participants,
		});

		let emailResult: DispatchDrawEmailsResult | null = null;
		if ( command.sendResultEmails ) {
			const wishlistByParticipant = new Map(
				( command.wishlists ?? [] ).map( ( w ) => [ w.props.participantId, w ] ),
			);

			emailResult = await dispatchAndRecordDrawNotifications({
				session       : command.session,
				pairs         : pairings.map( ({ giver, receiver }) => ({
					membershipId     : giver.id,
					giverName        : giver.props.memberName,
					giverEmail       : giver.props.memberEmail,
					receiverName     : receiver.props.memberName,
					receiverWishlist : wishlistByParticipant.get( receiver.participantId ),
				}) ),
				roomUrl       : command.roomUrl ?? '',
				emailNotifier : this.emailNotifier,
				authService   : this.authService,
				sessionRepo   : this.sessionRepo,
			});
		}

		// Never expose the pairings array to the presentation layer.
		return {
			totalPaired : pairings.length,
			emailResult,
		};
	}
}
