import { type GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { type ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type IAssignmentRepository } from '../../domain/repositories/IAssignmentRepository.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { type IAuthService } from '../ports/IAuthService.ts';
import {
	type DispatchDrawEmailsResult,
	type IEmailNotifier,
} from '../ports/IEmailNotifier.ts';
import { dispatchAndRecordDrawNotifications } from './DrawNotificationHelper.ts';

export interface ResendDrawNotificationsCommand {
	readonly session      : SecretSantaSession;
	readonly adminUid     : string;
	readonly participants : readonly ParticipantMembership[];
	readonly wishlists    : readonly GiftWishlist[];
	readonly roomUrl      : string;
}

/**
 * Dispatches or resends draw notification emails for participants whose notificationStatus
 * is still 'pending' or 'preview_only' after the draw was committed.
 */
export class ResendDrawNotificationsUseCase {
	public constructor(
		private readonly assignmentRepo: IAssignmentRepository,
		private readonly sessionRepo: ISessionRepository,
		private readonly emailNotifier: IEmailNotifier,
		private readonly authService: IAuthService,
	) {}

	public async execute( command: ResendDrawNotificationsCommand ): Promise<DispatchDrawEmailsResult> {
		if ( command.session.props.adminUid !== command.adminUid ) {
			throw new Error( 'Solo el organizador puede enviar avisos del sorteo.' );
		}
		if ( command.session.status === 'draft' ) {
			throw new Error( 'Primero debes confirmar el sorteo antes de enviar los resultados.' );
		}

		const pendingParticipants = command.participants.filter(
			( p ) => p.notificationStatus !== 'sent' && p.hasEmail,
		);
		if ( pendingParticipants.length === 0 ) {
			const missingEmailCount = command.participants.filter(
				( p ) => p.notificationStatus !== 'sent' && !p.hasEmail,
			).length;
			throw new Error(
				missingEmailCount > 0
					? 'Los participantes pendientes aún no tienen correo registrado. Comparte el código de sala para que entren con su PIN y opcionalmente agreguen su correo.'
					: 'Todos los participantes ya recibieron su correo de notificación.',
			);
		}

		const assignments = await this.assignmentRepo.listSessionAssignmentsForAdmin(
			command.session.id,
			command.adminUid,
		);
		const assignmentByGiver = new Map(
			assignments.map( ( a ) => [ a.props.giverParticipantId, a ] ),
		);
		const wishlistByParticipant = new Map(
			command.wishlists.map( ( w ) => [ w.props.participantId, w ] ),
		);

		const pairs = pendingParticipants
			.map( ( member ) => {
				const assignment = assignmentByGiver.get( member.participantId );
				if ( !assignment ) return null;
				return {
					membershipId     : member.id,
					giverName        : member.props.memberName,
					giverEmail       : member.props.memberEmail,
					receiverName     : assignment.receiverName,
					receiverWishlist : wishlistByParticipant.get( assignment.receiverParticipantId ),
				};
			})
			.filter( ( entry ): entry is NonNullable<typeof entry> => entry !== null );

		if ( pairs.length === 0 ) {
			throw new Error( 'No se encontraron asignaciones para los participantes pendientes.' );
		}

		return dispatchAndRecordDrawNotifications({
			session       : command.session,
			pairs,
			roomUrl       : command.roomUrl,
			emailNotifier : this.emailNotifier,
			authService   : this.authService,
			sessionRepo   : this.sessionRepo,
		});
	}
}
