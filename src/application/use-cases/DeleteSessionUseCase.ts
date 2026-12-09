import { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';

/**
 * Use case for deleting an administrator-owned Secret Santa session
 * along with its memberships, wishlists, assignments, and reminders.
 */
export class DeleteSessionUseCase {
  public constructor(private readonly sessionRepo: ISessionRepository) {}

  public async execute(session: SecretSantaSession, adminUid: string): Promise<void> {
    if (session.props.adminUid !== adminUid) {
      throw new Error('Solo el creador de la sesión puede eliminarla.');
    }
    await this.sessionRepo.deleteSession(session, adminUid);
  }
}
