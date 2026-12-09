import { VALIDATION_LIMITS } from '../../domain/constants/ValidationConstraints.ts';
import { type GiftIdea } from '../../domain/entities/GiftWishlist.ts';
import { type ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { EmailAddress } from '../../domain/value-objects/EmailAddress.ts';
import { type GiftIdeaInput, validateGiftIdeas } from './GiftIdeaValidator.ts';
import { generateSafeId } from './IdGenerator.ts';

export interface SelfRegisterParticipantCommand {
	readonly session        : SecretSantaSession;
	readonly participantUid : string;
	readonly memberName     : string;
	readonly memberEmail    : string;
	readonly initialIdea?   : GiftIdeaInput | null;
}

/**
 * Allows an anonymous or authenticated guest to register themselves
 * into an open ('draft') session with an optional initial gift idea.
 */
export class SelfRegisterParticipantUseCase {
	public constructor( private readonly sessionRepo: ISessionRepository ) {}

	public async execute( command: SelfRegisterParticipantCommand ): Promise<ParticipantMembership> {
		if ( !command.session.canAddParticipants ) {
			throw new Error(
				'El sorteo ya fue realizado. Si estabas registrado, selecciona tu perfil en la lista para ingresar.',
			);
		}

		if ( command.session.props.participantCount >= VALIDATION_LIMITS.MAX_PARTICIPANTS ) {
			throw new Error(
				`La sala alcanzó el límite máximo de ${VALIDATION_LIMITS.MAX_PARTICIPANTS} participantes.`,
			);
		}

		const cleanName = command.memberName.trim();
		if (
			cleanName.length < VALIDATION_LIMITS.NAME_MIN ||
			cleanName.length > VALIDATION_LIMITS.NAME_MAX
		) {
			throw new Error( 'Ingresa tu nombre completo o apodo (1 a 100 caracteres).' );
		}

		const normalizedEmail = EmailAddress.create( command.memberEmail );

		let initialIdeas: GiftIdea[] = [];
		if ( command.initialIdea && command.initialIdea.title.trim().length > 0 ) {
			initialIdeas = validateGiftIdeas([ command.initialIdea ]);
		}

		const participantId = generateSafeId( 'prt', 12 );

		return this.sessionRepo.selfRegisterParticipant({
			session        : command.session,
			participantId,
			participantUid : command.participantUid,
			memberName     : cleanName,
			memberEmail    : normalizedEmail.value,
			initialIdeas,
		});
	}
}
