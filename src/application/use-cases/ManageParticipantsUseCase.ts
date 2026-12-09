import { VALIDATION_LIMITS } from '../../domain/constants/ValidationConstraints.ts';
import { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { EmailAddress } from '../../domain/value-objects/EmailAddress.ts';
import { generateClaimPin, generateSafeId } from './IdGenerator.ts';

export interface AddParticipantCommand {
  readonly session: SecretSantaSession;
  readonly existingParticipants: readonly ParticipantMembership[];
  readonly memberName: string;
  readonly memberEmail: string;
}

export class ManageParticipantsUseCase {
  public constructor(private readonly sessionRepo: ISessionRepository) {}

  public async addParticipant(command: AddParticipantCommand): Promise<ParticipantMembership> {
    if (!command.session.canAddParticipants) {
      throw new Error('El sorteo ya fue realizado. No es posible agregar más participantes.');
    }

    if (command.existingParticipants.length >= VALIDATION_LIMITS.MAX_PARTICIPANTS) {
      throw new Error(`El límite máximo por sesión es de ${VALIDATION_LIMITS.MAX_PARTICIPANTS} participantes.`);
    }

    const cleanName = command.memberName.trim();
    if (cleanName.length < VALIDATION_LIMITS.NAME_MIN || cleanName.length > VALIDATION_LIMITS.NAME_MAX) {
      throw new Error('Ingresa un nombre válido para el participante.');
    }

    const rawEmail = command.memberEmail.trim();
    let normalizedEmail = '';
    let claimPin = '';

    if (rawEmail.length > 0) {
      const email = EmailAddress.create(rawEmail);
      const duplicateEmail = command.existingParticipants.some(
        (p) => p.props.memberEmail.toLowerCase() === email.value,
      );
      if (duplicateEmail) {
        throw new Error('Este correo electrónico ya está registrado en la sesión.');
      }
      normalizedEmail = email.value;
    } else {
      const normalizedCandidateName = cleanName.toLowerCase();
      const duplicateName = command.existingParticipants.some(
        (p) => p.props.memberName.trim().toLowerCase() === normalizedCandidateName,
      );
      if (duplicateName) {
        throw new Error(
          'Ya existe un participante con ese nombre en la sesión. Usa un nombre distinto o agrega su correo electrónico.',
        );
      }
      claimPin = generateClaimPin();
    }

    const participantId = generateSafeId('prt', 12);

    return this.sessionRepo.addParticipant({
      session: command.session,
      participantId,
      memberName: cleanName,
      memberEmail: normalizedEmail,
      claimPin,
    });
  }

  public async removeParticipant(
    session: SecretSantaSession,
    membership: ParticipantMembership,
  ): Promise<void> {
    if (!session.canAddParticipants) {
      throw new Error('No se pueden eliminar participantes después de realizar el sorteo.');
    }
    await this.sessionRepo.removeParticipant(session, membership);
  }
}
