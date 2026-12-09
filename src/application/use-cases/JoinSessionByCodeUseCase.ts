import { VALIDATION_PATTERNS } from '../../domain/constants/ValidationConstraints.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';

/**
 * Resolves an active Secret Santa session from a 6-character room code.
 */
export class JoinSessionByCodeUseCase {
	public constructor( private readonly sessionRepo: ISessionRepository ) {}

	public async execute( rawCode: string ): Promise<SecretSantaSession> {
		const normalized = rawCode.trim().toUpperCase();
		if ( !VALIDATION_PATTERNS.JOIN_CODE.test( normalized ) ) {
			throw new Error(
				'Ingresa un código de sala válido de 6 caracteres alfanuméricos (ej: K8M4P2).',
			);
		}

		const session = await this.sessionRepo.getSessionByJoinCode( normalized );
		if ( !session ) {
			throw new Error(
				'No encontramos ninguna sesión con ese código. Verifica con el organizador.',
			);
		}

		return session;
	}
}
