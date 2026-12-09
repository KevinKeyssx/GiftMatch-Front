import { type ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import {
	type DrawPairing,
	SecretSantaDrawService,
} from '../../domain/services/SecretSantaDrawService.ts';

export interface PreviewSecretDrawCommand {
	readonly session      : SecretSantaSession;
	readonly participants : readonly ParticipantMembership[];
	readonly adminUid     : string;
}

/**
 * Generates an in-memory Secret Santa pairing proposal respecting custom exclusions
 * so the administrator can preview or re-shuffle before committing to Firestore.
 */
export class PreviewSecretDrawUseCase {
	public constructor( private readonly drawService: SecretSantaDrawService ) {}

	public execute( command: PreviewSecretDrawCommand ): DrawPairing[] {
		if ( command.session.props.adminUid !== command.adminUid ) {
			throw new Error( 'Solo el administrador de la sesión puede generar el sorteo.' );
		}
		if ( command.session.status !== 'draft' ) {
			throw new Error( 'Esta sesión ya realizó el sorteo secreto.' );
		}

		return this.drawService.generatePrivatePairings(
			command.participants,
			command.session.exclusions,
		);
	}
}
