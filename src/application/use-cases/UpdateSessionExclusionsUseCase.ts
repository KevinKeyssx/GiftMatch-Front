import { VALIDATION_LIMITS } from '../../domain/constants/ValidationConstraints.ts';
import { type ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import {
	type DrawExclusion,
	type SecretSantaSession,
} from '../../domain/entities/SecretSantaSession.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';

export interface UpdateSessionExclusionsCommand {
	readonly session      : SecretSantaSession;
	readonly adminUid     : string;
	readonly participants : readonly ParticipantMembership[];
	readonly exclusions   : readonly DrawExclusion[];
}

/**
 * Validates and persists directed Secret Santa exclusion rules while the session is in draft.
 */
export class UpdateSessionExclusionsUseCase {
	public constructor( private readonly sessionRepo: ISessionRepository ) {}

	public async execute( command: UpdateSessionExclusionsCommand ): Promise<DrawExclusion[]> {
		if ( command.session.props.adminUid !== command.adminUid ) {
			throw new Error( 'Solo el organizador puede configurar reglas de exclusión.' );
		}
		if ( command.session.status !== 'draft' ) {
			throw new Error( 'No es posible modificar exclusiones después del sorteo.' );
		}

		const validIds = new Set( command.participants.map( ( p ) => p.participantId ) );
		const deduped = new Map<string, DrawExclusion>();

		for ( const rule of command.exclusions ) {
			const giverId = rule.giverParticipantId.trim();
			const receiverId = rule.receiverParticipantId.trim();
			if ( !giverId || !receiverId || giverId === receiverId ) continue;
			if ( !validIds.has( giverId ) || !validIds.has( receiverId ) ) continue;
			deduped.set( `${giverId}::${receiverId}`, {
				giverParticipantId    : giverId,
				receiverParticipantId : receiverId,
			});
		}

		const cleanRules = Array.from( deduped.values() );
		if ( cleanRules.length > VALIDATION_LIMITS.MAX_EXCLUSIONS ) {
			throw new Error(
				`Se admite un máximo de ${VALIDATION_LIMITS.MAX_EXCLUSIONS} reglas de exclusión por sesión.`,
			);
		}

		await this.sessionRepo.updateSessionExclusions( command.session.id, cleanRules );
		return cleanRules;
	}
}
