import { VALIDATION_PATTERNS } from '../../domain/constants/ValidationConstraints.ts';
import { type ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { EmailAddress } from '../../domain/value-objects/EmailAddress.ts';

export interface ClaimParticipantProfileCommand {
	readonly sessionId      : string;
	readonly participantId  : string;
	readonly participantUid : string;
	readonly requiresPin    : boolean;
	readonly memberEmail?   : string;
	readonly claimPin?      : string;
}

/**
 * Claims an existing participant profile either by verifying exact normalized email
 * or by verifying the 4-digit PIN assigned when added without email.
 */
export class ClaimParticipantProfileUseCase {
	public constructor( private readonly sessionRepo: ISessionRepository ) {}

	public async execute( command: ClaimParticipantProfileCommand ): Promise<ParticipantMembership> {
		let cleanEmail = '';
		let cleanPin = '';

		if ( command.requiresPin ) {
			cleanPin = ( command.claimPin ?? '' ).trim();
			if ( !VALIDATION_PATTERNS.CLAIM_PIN.test( cleanPin ) ) {
				throw new Error( 'Ingresa el PIN numérico de 4 dígitos asignado a este participante.' );
			}
			const rawOptionalEmail = ( command.memberEmail ?? '' ).trim();
			cleanEmail = rawOptionalEmail ? EmailAddress.create( rawOptionalEmail ).value : '';
		} else {
			cleanEmail = EmailAddress.create( command.memberEmail ?? '' ).value;
		}

		try {
			return await this.sessionRepo.claimParticipantProfile({
				sessionId      : command.sessionId,
				participantId  : command.participantId,
				participantUid : command.participantUid,
				requiresPin    : command.requiresPin,
				memberEmail    : cleanEmail,
				claimPin       : cleanPin,
			});
		} catch ( error ) {
			const message = error instanceof Error ? error.message.toLowerCase() : '';
			if (
				message.includes( 'permission' ) ||
				message.includes( 'insufficient' ) ||
				message.includes( 'denied' )
			) {
				throw new Error(
					command.requiresPin
						? 'El PIN de 4 dígitos no coincide con el asignado a este participante.'
						: 'El correo electrónico no coincide con el registrado para este participante.',
				);
			}
			throw error;
		}
	}
}
